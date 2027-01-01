/**
 * Direct browser-to-GitHub live sync client for The Game at Carousel Compendium.
 *
 * Uses the GitHub REST Contents API (with Git Blob fallback for >1 MB files) so the GM
 * can publish new/edited tropes (and other collections) straight to `data/*.json` on
 * GitHub from any browser—no terminal or backend required—and players can immediately
 * pull the latest deck even before GitHub Pages finishes redeploying.
 *
 * Security: The GM's fine-grained Personal Access Token (scoped to Contents: Read & Write
 * on this repository only) is stored strictly in this browser's localStorage and never
 * committed to the repository.
 */

const GITHUB_CONFIG_KEY = 'carousel_ttrpg_github_v1';
const DEFAULT_OWNER = 'ochy111';
const DEFAULT_REPO = 'carousel-ttrpg';
const DEFAULT_BRANCH = 'main';
const API_BASE = 'https://api.github.com';

export function detectDefaultRepo() {
  let owner = DEFAULT_OWNER;
  let repo = DEFAULT_REPO;

  try {
    const host = window.location.hostname || '';
    const pathname = window.location.pathname || '';
    if (host.endsWith('.github.io')) {
      const detectedOwner = host.slice(0, -'.github.io'.length).trim();
      const firstSegment = pathname.split('/').filter(Boolean)[0] || '';
      if (detectedOwner) owner = detectedOwner;
      if (firstSegment) repo = firstSegment;
    }
  } catch {
    // Fallback to defaults
  }

  return { owner, repo, branch: DEFAULT_BRANCH };
}

export function loadGitHubConfig() {
  const defaults = detectDefaultRepo();
  try {
    const raw = localStorage.getItem(GITHUB_CONFIG_KEY);
    if (!raw) {
      return { ...defaults, token: '', connectedUser: '', connectedAt: '' };
    }
    const parsed = JSON.parse(raw);
    return {
      owner: (parsed.owner || defaults.owner).trim(),
      repo: (parsed.repo || defaults.repo).trim(),
      branch: (parsed.branch || defaults.branch).trim(),
      token: String(parsed.token || '').trim(),
      connectedUser: String(parsed.connectedUser || '').trim(),
      connectedAt: String(parsed.connectedAt || '').trim(),
    };
  } catch {
    return { ...defaults, token: '', connectedUser: '', connectedAt: '' };
  }
}

export function saveGitHubConfig(cfg) {
  const defaults = detectDefaultRepo();
  const normalized = {
    owner: String(cfg.owner || defaults.owner).trim(),
    repo: String(cfg.repo || defaults.repo).trim(),
    branch: String(cfg.branch || defaults.branch).trim(),
    token: String(cfg.token || '').trim(),
    connectedUser: String(cfg.connectedUser || '').trim(),
    connectedAt: cfg.connectedAt || new Date().toISOString(),
  };
  localStorage.setItem(GITHUB_CONFIG_KEY, JSON.stringify(normalized));
  return normalized;
}

export function clearGitHubConfig() {
  const existing = loadGitHubConfig();
  const cleared = {
    owner: existing.owner,
    repo: existing.repo,
    branch: existing.branch,
    token: '',
    connectedUser: '',
    connectedAt: '',
  };
  localStorage.setItem(GITHUB_CONFIG_KEY, JSON.stringify(cleared));
  return cleared;
}

export function isGitHubConfigured(cfg = loadGitHubConfig()) {
  return Boolean(cfg && cfg.token && cfg.owner && cfg.repo && cfg.branch);
}

/**
 * UTF-8 safe base64 encoding that works reliably on large files (>100 KB)
 * without exceeding JavaScript call-stack limits.
 */
export function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, chunk);
  }
  return btoa(binary);
}

/**
 * UTF-8 safe base64 decoding (handles newlines inserted by GitHub's API).
 */
export function base64ToUtf8(b64) {
  const clean = String(b64 || '').replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

function buildHeaders(token, hasBody = false) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (hasBody) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

async function parseErrorResponse(res, fallback) {
  let detail = '';
  try {
    const json = await res.json();
    detail = json?.message || '';
  } catch {
    // Ignore parse error
  }

  if (res.status === 401) {
    return new GitHubSyncError(
      'GitHub token is invalid or expired. Please reconnect your token in GM GitHub Sync.',
      401,
      detail
    );
  }
  if (res.status === 403) {
    if (/rate limit/i.test(detail)) {
      return new GitHubSyncError(
        'GitHub API rate limit reached. Wait a minute or connect a GitHub token for higher limits.',
        403,
        detail
      );
    }
    return new GitHubSyncError(
      'GitHub token does not have write permission. Make sure the token has Contents: Read and write for this repository.',
      403,
      detail
    );
  }
  if (res.status === 404) {
    return new GitHubSyncError(
      'Repository, branch, or data file was not found on GitHub. Check Owner, Repo, and Branch settings.',
      404,
      detail
    );
  }
  if (res.status === 409) {
    return new GitHubSyncError(
      'Someone else updated this file at the same time. Please retry.',
      409,
      detail
    );
  }

  return new GitHubSyncError(detail ? `${fallback}: ${detail}` : `${fallback} (HTTP ${res.status})`, res.status, detail);
}

export class GitHubSyncError extends Error {
  constructor(message, status = 0, detail = '') {
    super(message);
    this.name = 'GitHubSyncError';
    this.status = status;
    this.detail = detail;
  }
}

function encodePath(path) {
  return path.split('/').map(encodeURIComponent).join('/');
}

/**
 * Verify a GM's GitHub token & repository settings before saving them.
 */
export async function verifyGitHubConnection({ owner, repo, branch, token }) {
  const cleanOwner = String(owner || '').trim();
  const cleanRepo = String(repo || '').trim();
  const cleanBranch = String(branch || DEFAULT_BRANCH).trim();
  const cleanToken = String(token || '').trim();

  if (!cleanOwner || !cleanRepo || !cleanBranch) {
    throw new GitHubSyncError('Repository owner, name, and branch are required.');
  }
  if (!cleanToken) {
    throw new GitHubSyncError('Paste a GitHub Personal Access Token to connect.');
  }

  const repoUrl = `${API_BASE}/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}?_t=${Date.now()}`;
  const repoRes = await fetch(repoUrl, {
    method: 'GET',
    headers: buildHeaders(cleanToken),
  });
  if (!repoRes.ok) {
    throw await parseErrorResponse(repoRes, 'Could not access repository');
  }
  const repoJson = await repoRes.json();

  if (repoJson.permissions && repoJson.permissions.push === false) {
    throw new GitHubSyncError(
      'This token only has read access. Create a Fine-Grained Token with Contents: Read and write for this repo.',
      403
    );
  }

  // Confirm branch & data/tropes.json exist and are readable
  const fileUrl = `${API_BASE}/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/contents/${encodePath('data/tropes.json')}?ref=${encodeURIComponent(cleanBranch)}&_t=${Date.now()}`;
  const fileRes = await fetch(fileUrl, {
    method: 'GET',
    headers: buildHeaders(cleanToken),
  });
  if (!fileRes.ok) {
    throw await parseErrorResponse(fileRes, `Could not read data/tropes.json on branch "${cleanBranch}"`);
  }

  // Best-effort lookup of token owner login (fine-grained repo-only tokens may return 403 here)
  let connectedUser = '';
  try {
    const userRes = await fetch(`${API_BASE}/user`, {
      method: 'GET',
      headers: buildHeaders(cleanToken),
    });
    if (userRes.ok) {
      const userJson = await userRes.json();
      connectedUser = userJson.login || '';
    }
  } catch {
    // Optional
  }

  return {
    owner: cleanOwner,
    repo: cleanRepo,
    branch: cleanBranch,
    token: cleanToken,
    connectedUser,
    canPush: repoJson.permissions ? Boolean(repoJson.permissions.push) : true,
    repoFullName: repoJson.full_name || `${cleanOwner}/${cleanRepo}`,
  };
}

/**
 * Fetch the latest JSON array for a collection directly from GitHub.
 * Works both authenticated (GM) and unauthenticated on public repos (players).
 */
export async function fetchRemoteCollection(collection, cfgOverride = null) {
  const cfg = cfgOverride || loadGitHubConfig();
  const { owner, repo, branch, token } = cfg;
  const path = `data/${collection}.json`;
  const url = `${API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodePath(path)}?ref=${encodeURIComponent(branch)}&_t=${Date.now()}`;

  const res = await fetch(url, {
    method: 'GET',
    headers: buildHeaders(token),
  });
  if (!res.ok) {
    throw await parseErrorResponse(res, `Failed to load ${path} from GitHub`);
  }

  const meta = await res.json();
  let rawBase64 = meta.content || '';

  // Files larger than 1 MB omit `content` in Contents API; fall back to Git Blobs API.
  if (!rawBase64 && meta.sha) {
    const blobUrl = `${API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${encodeURIComponent(meta.sha)}?_t=${Date.now()}`;
    const blobRes = await fetch(blobUrl, {
      method: 'GET',
      headers: buildHeaders(token),
    });
    if (!blobRes.ok) {
      throw await parseErrorResponse(blobRes, `Failed to download blob for ${path}`);
    }
    const blobJson = await blobRes.json();
    rawBase64 = blobJson.content || '';
  }

  if (!rawBase64) {
    throw new GitHubSyncError(`GitHub returned empty content for ${path}.`);
  }

  const text = base64ToUtf8(rawBase64);
  const items = JSON.parse(text);
  if (!Array.isArray(items)) {
    throw new GitHubSyncError(`${path} on GitHub is not a JSON array.`);
  }

  return {
    items,
    sha: meta.sha,
    htmlUrl: meta.html_url || '',
  };
}

/**
 * Commit an updated collection to `data/<collection>.json` on GitHub.
 *
 * Accepts either:
 *   - `mutateOrItems`: a function `(latestRemoteItems) => nextItems` (recommended for single-item
 *     create/edit/delete so concurrent edits are never overwritten), OR
 *   - `mutateOrItems`: a full array of items to replace the file.
 *
 * Automatically retries once if GitHub returns HTTP 409 (SHA conflict).
 */
export async function commitRemoteCollection(collection, mutateOrItems, { message, config } = {}) {
  const cfg = config || loadGitHubConfig();
  if (!isGitHubConfigured(cfg)) {
    throw new GitHubSyncError('GitHub Live Sync is not connected yet.');
  }

  const path = `data/${collection}.json`;
  const putUrl = `${API_BASE}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodePath(path)}`;
  const commitMessage = message || `Update ${collection} via Carousel Compendium`;

  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const remote = await fetchRemoteCollection(collection, cfg);
    const baseCopy = structuredClone(remote.items);
    const nextItems = typeof mutateOrItems === 'function' ? mutateOrItems(baseCopy) : mutateOrItems;

    if (!Array.isArray(nextItems)) {
      throw new GitHubSyncError(`Cannot commit ${path}: expected an array.`);
    }

    const encodedContent = utf8ToBase64(JSON.stringify(nextItems, null, 2) + '\n');

    const res = await fetch(putUrl, {
      method: 'PUT',
      headers: buildHeaders(cfg.token, true),
      body: JSON.stringify({
        message: commitMessage,
        content: encodedContent,
        sha: remote.sha,
        branch: cfg.branch,
      }),
    });

    if (res.ok) {
      const json = await res.json();
      return {
        items: nextItems,
        sha: json.content?.sha || '',
        commitSha: json.commit?.sha || '',
        commitUrl: json.commit?.html_url || '',
        fileUrl: json.content?.html_url || '',
      };
    }

    lastErr = await parseErrorResponse(res, `Failed to publish ${path} to GitHub`);
    // Retry once on SHA mismatch conflict (409)
    if (res.status === 409 && attempt === 0) {
      continue;
    }
    throw lastErr;
  }

  throw lastErr;
}
