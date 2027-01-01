/**
 * Save, Share, Export/Import & GitHub Live Sync Hub (#/sync)
 */
import { COLLECTIONS } from '../store.js';
import { escapeHtml, downloadJson } from '../utils.js';

const COLLECTION_META = {
  archetypes: { label: 'Archetypes', file: 'archetypes.json', desc: 'Archetype cards & starting stats' },
  tropes: { label: 'Tropes', file: 'tropes.json', desc: 'Trope tickets, costs & mechanics' },
  rules: { label: 'Rules & Wiki', file: 'rules.json', desc: 'Lore, Fate Core rules & GM guides' },
  characters: { label: 'Cast & Sheets', file: 'characters.json', desc: 'Player characters & Red Wallpapers' },
};

export function render(container, ctx) {
  const { store } = ctx;
  const dirtyCols = store.dirtyCollections();
  const characters = store.list('characters');
  const ghConnected = store.isGitHubConnected();
  const ghCfg = store.getGitHubConfig();

  container.innerHTML = `
    <div class="container stack">
      <div class="page-header">
        <div>
          <div class="mono muted" style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;">ARCHIVE &amp; DISTRIBUTION</div>
          <h1 class="page-title serif">Save, Export &amp; Share</h1>
          <p class="page-subtitle">Keep your group's wiki, tropes, and cast synchronized live across browsers and GitHub Pages.</p>
        </div>
        <div class="page-actions">
          ${
            ghConnected && dirtyCols.length
              ? `<button type="button" id="btn-push-all-github" class="btn btn-primary">Push All Modified to GitHub</button>`
              : ''
          }
          ${
            store.localSaveAvailable && dirtyCols.length
              ? `<button type="button" id="btn-save-all-disk" class="btn btn-secondary">Save All to Disk (./data/*.json)</button>`
              : ''
          }
        </div>
      </div>

      <!-- Mode Banner -->
      <section class="panel row-between wrap" style="gap:1rem;border-left:3px solid ${ghConnected ? 'var(--status-confirmed-fg)' : store.localSaveAvailable ? 'var(--brass)' : 'var(--accent)'};">
        <div>
          <div class="row wrap" style="gap:0.5rem;align-items:center;">
            <strong>
              ${
                ghConnected
                  ? `GitHub Live Sync Connected (${escapeHtml(ghCfg.owner)}/${escapeHtml(ghCfg.repo)} · ${escapeHtml(ghCfg.branch)})`
                  : store.localSaveAvailable
                  ? 'Local Auto-Save Server Connected'
                  : 'Static / Browser Mode (GitHub Pages Ready)'
              }
            </strong>
            <span class="badge ${dirtyCols.length ? 'badge-reference' : 'badge-confirmed'}">
              ${dirtyCols.length ? `${dirtyCols.length} collection${dirtyCols.length > 1 ? 's' : ''} modified locally` : 'In sync with repo JSON'}
            </span>
          </div>
          <p class="muted" style="margin:0.35rem 0 0;font-size:0.88rem;">
            ${
              ghConnected
                ? 'Creating, editing, or deleting a Trope in <strong>The Ticket Booth</strong> automatically commits to GitHub so all players see it live. You can also push any other collection below.'
                : store.localSaveAvailable
                ? 'Running via <code>node server.mjs</code>. Connect GitHub Live Sync below to push directly from the browser, or click <strong>Save to Disk</strong> to write to <code>./data/*.json</code>.'
                : 'Edits save automatically in your browser. Connect <strong>GitHub Live Sync</strong> below (one-time GM setup) so saving new tropes pushes directly to GitHub for all players.'
            }
          </p>
        </div>
        <button type="button" id="btn-download-bundle" class="btn btn-secondary">Download Full Backup (.json)</button>
      </section>

      <!-- GitHub Live Sync (GM Publishing) -->
      <section class="panel stack" style="gap:0.9rem;">
        <div class="row-between wrap" style="gap:0.5rem;">
          <div>
            <h2 class="serif" style="margin:0;">GitHub Live Sync (GM Publishing)</h2>
            <p class="muted" style="margin:0.25rem 0 0;font-size:0.86rem;">
              Connect a fine-grained GitHub token once on the GM's browser. When connected, hitting <strong>Save</strong> on a new Trope immediately pushes it live to <code>data/tropes.json</code> on GitHub.
            </p>
          </div>
          <span class="badge ${ghConnected ? 'badge-confirmed' : 'badge-reference'}">
            ${ghConnected ? `● Connected${ghCfg.connectedUser ? ` (@${escapeHtml(ghCfg.connectedUser)})` : ''}` : 'Not Connected'}
          </span>
        </div>

        <div class="panel stack" style="gap:0.4rem;padding:0.8rem 0.95rem;background:var(--bg-elevated);">
          <div class="field-label" style="margin:0;">How to Create a Scoped GM Token (30 seconds, Repo Owner)</div>
          <ol style="margin:0;padding-left:1.25rem;font-size:0.83rem;line-height:1.55;color:var(--ink);">
            <li>
              Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">GitHub Fine-Grained Personal Access Tokens ↗</a>
              (logged in as <code>${escapeHtml(ghCfg.owner)}</code>).
            </li>
            <li>Under <strong>Repository access</strong>, choose <strong>Only select repositories</strong> → <code>${escapeHtml(ghCfg.owner)}/${escapeHtml(ghCfg.repo)}</code>.</li>
            <li>Under <strong>Repository permissions → Contents</strong>, set <strong>Read and write</strong>, generate the token, and give it to your GM to paste once below.</li>
          </ol>
          <div class="muted" style="font-size:0.78rem;">
            The token is stored only in this browser's <code>localStorage</code> and is never uploaded to the repository.
          </div>
        </div>

        <form id="sync-github-form" class="stack" style="gap:0.85rem;">
          <div class="form-grid">
            <div class="field">
              <label class="field-label" for="sync-gh-owner">Repository Owner</label>
              <input id="sync-gh-owner" class="input mono" type="text" required value="${escapeHtml(ghCfg.owner)}" />
            </div>
            <div class="field">
              <label class="field-label" for="sync-gh-repo">Repository Name</label>
              <input id="sync-gh-repo" class="input mono" type="text" required value="${escapeHtml(ghCfg.repo)}" />
            </div>
            <div class="field">
              <label class="field-label" for="sync-gh-branch">Branch</label>
              <input id="sync-gh-branch" class="input mono" type="text" required value="${escapeHtml(ghCfg.branch)}" />
            </div>
            <div class="field">
              <label class="field-label" for="sync-gh-token">Personal Access Token (Contents: Read &amp; Write)</label>
              <div class="row" style="gap:0.4rem;">
                <input
                  id="sync-gh-token"
                  class="input mono"
                  type="password"
                  autocomplete="off"
                  spellcheck="false"
                  placeholder="github_pat_..."
                  value="${escapeHtml(ghCfg.token || '')}"
                  style="flex:1;"
                />
                <button type="button" class="btn btn-sm btn-ghost" id="btn-sync-toggle-token">Show</button>
              </div>
            </div>
          </div>

          <div id="sync-gh-feedback" class="live-sync-feedback hidden" role="status"></div>

          <div class="row-between wrap" style="gap:0.5rem;">
            <div class="row wrap" style="gap:0.45rem;">
              <button type="submit" class="btn btn-primary" id="btn-sync-gh-connect">
                ${ghConnected ? 'Verify & Update Connection' : 'Verify & Connect GitHub'}
              </button>
              ${
                ghConnected
                  ? `<button type="button" class="btn btn-danger btn-sm" id="btn-sync-gh-disconnect">Disconnect</button>`
                  : ''
              }
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-sync-pull-tropes">
              ↻ Pull Latest Tropes from GitHub
            </button>
          </div>
        </form>
      </section>

      <!-- Per-Collection Table -->
      <section class="panel stack">
        <h2 class="serif" style="margin:0;">Compendium Data Collections</h2>
        <div class="grid-2">
          ${COLLECTIONS.map((col) => {
            const meta = COLLECTION_META[col];
            const count = store.list(col).length;
            const isDirty = store.dirty[col];
            return `
              <div class="panel stack" style="gap:0.65rem;padding:0.95rem 1.1rem;">
                <div class="row-between">
                  <div>
                    <strong>${escapeHtml(meta.label)}</strong>
                    <span class="mono muted" style="font-size:0.78rem;margin-left:0.4rem;">data/${meta.file}</span>
                  </div>
                  <span class="badge ${isDirty ? 'badge-reference' : 'badge-confirmed'}">${isDirty ? 'Local Edits' : 'Synced'}</span>
                </div>
                <div class="muted" style="font-size:0.84rem;">${escapeHtml(meta.desc)} · <strong>${count}</strong> entries</div>
                <div class="row wrap" style="gap:0.4rem;">
                  ${
                    ghConnected
                      ? `<button type="button" class="btn btn-primary btn-sm" data-push-col="${col}" ${isDirty ? '' : 'disabled'}>Push to GitHub</button>`
                      : ''
                  }
                  ${
                    store.localSaveAvailable
                      ? `<button type="button" class="btn btn-secondary btn-sm" data-save-col="${col}" ${isDirty ? '' : 'disabled'}>Save to Disk</button>`
                      : ''
                  }
                  <button type="button" class="btn btn-ghost btn-sm" data-pull-col="${col}">↻ Pull Live</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-export-col="${col}">Download ${meta.file}</button>
                  ${
                    isDirty
                      ? `<button type="button" class="btn btn-ghost btn-sm" data-reset-col="${col}">Revert Local Edits</button>`
                      : ''
                  }
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <!-- Import + Share Characters -->
      <div class="grid-2">
        <section class="panel stack">
          <h2 class="serif" style="margin:0;">Import JSON Data</h2>
          <p class="muted" style="margin:0;font-size:0.88rem;">Load a full backup bundle, a single collection file (<code>tropes.json</code>, etc.), or a friend's exported character file.</p>

          <div class="field">
            <label class="field-label" for="import-target-select">Target (if importing a single collection array)</label>
            <select id="import-target-select" class="select">
              <option value="auto">Auto-detect (Backup Bundle or Character)</option>
              <option value="archetypes">Replace Archetypes (archetypes.json)</option>
              <option value="tropes">Replace Tropes (tropes.json)</option>
              <option value="rules">Replace Rules &amp; Wiki (rules.json)</option>
              <option value="characters">Replace Cast Roster (characters.json)</option>
            </select>
          </div>

          <label class="btn btn-primary" style="align-self:flex-start;cursor:pointer;">
            Choose JSON File to Import
            <input type="file" id="sync-import-input" accept=".json,application/json" style="display:none;" />
          </label>

          <div style="border-top:1px solid var(--border);padding-top:0.85rem;margin-top:0.25rem;">
            <button type="button" id="btn-reset-all" class="btn btn-danger btn-sm">Reset All Local Overrides to Repo Defaults</button>
          </div>
        </section>

        <section class="panel stack">
          <h2 class="serif" style="margin:0;">Share Cast With Friends</h2>
          <p class="muted" style="margin:0;font-size:0.88rem;">Generate a direct URL for any character sheet. Friends can open the link on GitHub Pages to import that survivor—no account or database needed.</p>
          <div class="stack" style="gap:0.45rem;">
            ${
              characters.length
                ? characters
                    .map(
                      (c) => `
                  <div class="row-between" style="padding:0.55rem 0.75rem;border:1px solid var(--border);border-radius:var(--radius-sm);">
                    <div>
                      <strong>${escapeHtml(c.name)}</strong>
                      <span class="muted" style="font-size:0.8rem;margin-left:0.4rem;">${escapeHtml(c.highConcept || '')}</span>
                    </div>
                    <button type="button" class="btn btn-secondary btn-sm" data-copy-share="${escapeHtml(c.id)}">Copy Link</button>
                  </div>
                `
                    )
                    .join('')
                : `<div class="muted">No characters in roster yet.</div>`
            }
          </div>
        </section>
      </div>

      <!-- Quick GitHub Guide -->
      <section class="panel stack">
        <h2 class="serif" style="margin:0;">Publishing Updates to GitHub Pages</h2>
        <ol style="margin:0;padding-left:1.3rem;line-height:1.65;font-size:0.92rem;">
          <li><strong>Direct In-App GM Live Sync (Recommended):</strong> Connect a scoped GitHub token once above. From then on, hitting <strong>Create &amp; Publish Live</strong> on any new Trope commits straight to <code>data/tropes.json</code> on GitHub—other players see it immediately (automatically on page load or via <strong>↻ Sync Live</strong>), and GitHub Pages also redeploys within ~30 seconds.</li>
          <li><strong>Local GM Workflow:</strong> Run <code>node server.mjs</code>, edit wiki/tropes/characters in the browser, click <strong>Save All to Disk</strong>, then run <code>git add data/ &amp;&amp; git commit -m "Update compendium" &amp;&amp; git push</code>.</li>
          <li><strong>Manual JSON Fallback:</strong> Download any modified <code>*.json</code> file above, upload it to your GitHub repo's <code>data/</code> folder, and commit.</li>
        </ol>
      </section>
    </div>
  `;

  // GitHub Live Sync Form Handlers
  const ghForm = container.querySelector('#sync-github-form');
  const ghTokenInput = container.querySelector('#sync-gh-token');
  const ghToggleBtn = container.querySelector('#btn-sync-toggle-token');
  const ghConnectBtn = container.querySelector('#btn-sync-gh-connect');
  const ghFeedback = container.querySelector('#sync-gh-feedback');

  const showGhFeedback = (msg, kind = 'info') => {
    if (!ghFeedback) return;
    ghFeedback.textContent = msg;
    ghFeedback.className = `live-sync-feedback live-sync-feedback-${kind}`;
  };

  ghToggleBtn?.addEventListener('click', () => {
    const isPass = ghTokenInput.type === 'password';
    ghTokenInput.type = isPass ? 'text' : 'password';
    ghToggleBtn.textContent = isPass ? 'Hide' : 'Show';
  });

  ghForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const owner = container.querySelector('#sync-gh-owner').value.trim();
    const repo = container.querySelector('#sync-gh-repo').value.trim();
    const branch = container.querySelector('#sync-gh-branch').value.trim() || 'main';
    const token = ghTokenInput.value.trim();

    ghConnectBtn.disabled = true;
    const prevLabel = ghConnectBtn.textContent;
    ghConnectBtn.textContent = 'Verifying…';
    showGhFeedback('Checking repository access on GitHub…', 'info');

    try {
      const verified = await store.connectGitHub({ owner, repo, branch, token });
      ctx.toast(`Connected GitHub Live Sync to ${verified.repoFullName} (${verified.branch})!`, 'success');
      ctx.rerender();
    } catch (err) {
      showGhFeedback(err.message || 'Verification failed.', 'error');
      ghConnectBtn.disabled = false;
      ghConnectBtn.textContent = prevLabel;
    }
  });

  container.querySelector('#btn-sync-gh-disconnect')?.addEventListener('click', () => {
    store.disconnectGitHub();
    ctx.toast('Disconnected GitHub Live Sync on this browser.', 'info');
    ctx.rerender();
  });

  container.querySelector('#btn-sync-pull-tropes')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = 'Pulling…';
    try {
      const res = await store.syncCollectionFromGitHub('tropes');
      ctx.toast(
        res.preservedLocalEdits
          ? 'Updated repo baseline from GitHub (local edits preserved).'
          : `Synced ${res.count} live tropes from GitHub!`,
        res.changed ? 'success' : 'info'
      );
      ctx.rerender();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = '↻ Pull Latest Tropes from GitHub';
      ctx.toast(`Pull failed: ${err.message}`, 'error');
    }
  });

  // Push to GitHub Handlers
  container.querySelector('#btn-push-all-github')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = 'Pushing to GitHub…';
    try {
      const published = await store.publishAllDirtyToGitHub();
      ctx.toast(`Published to GitHub: ${published.join(', ')}`, 'success');
      ctx.rerender();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Push All Modified to GitHub';
      ctx.toast(`GitHub push failed: ${err.message}`, 'error');
    }
  });

  container.querySelectorAll('[data-push-col]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const col = btn.dataset.pushCol;
      btn.disabled = true;
      btn.textContent = 'Pushing…';
      try {
        await store.publishCollectionToGitHub(col);
        ctx.toast(`Published data/${col}.json live to GitHub!`, 'success');
        ctx.rerender();
      } catch (err) {
        btn.disabled = false;
        btn.textContent = 'Push to GitHub';
        ctx.toast(`GitHub push failed: ${err.message}`, 'error');
      }
    });
  });

  container.querySelectorAll('[data-pull-col]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const col = btn.dataset.pullCol;
      btn.disabled = true;
      btn.textContent = 'Pulling…';
      try {
        const res = await store.syncCollectionFromGitHub(col);
        ctx.toast(
          res.preservedLocalEdits
            ? `Pulled latest ${col}.json baseline (local edits kept).`
            : `Synced ${col}.json (${res.count} entries) from GitHub.`,
          res.changed ? 'success' : 'info'
        );
        ctx.rerender();
      } catch (err) {
        btn.disabled = false;
        btn.textContent = '↻ Pull Live';
        ctx.toast(`Pull failed: ${err.message}`, 'error');
      }
    });
  });

  // Local Save Handlers
  container.querySelector('#btn-save-all-disk')?.addEventListener('click', async () => {
    try {
      const saved = await store.saveAllToDisk();
      ctx.toast(`Saved to disk: ${saved.join(', ')}`, 'success');
      ctx.rerender();
    } catch (err) {
      ctx.toast(err.message, 'error');
    }
  });

  container.querySelectorAll('[data-save-col]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const col = btn.dataset.saveCol;
      try {
        await store.saveToDisk(col);
        ctx.toast(`Saved data/${col}.json to disk!`, 'success');
        ctx.rerender();
      } catch (err) {
        ctx.toast(err.message, 'error');
      }
    });
  });

  // Export Handlers
  container.querySelector('#btn-download-bundle')?.addEventListener('click', () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadJson(`carousel-ttrpg-backup-${stamp}.json`, store.exportBundle());
    ctx.toast('Downloaded full backup bundle!', 'success');
  });

  container.querySelectorAll('[data-export-col]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const col = btn.dataset.exportCol;
      downloadJson(`${col}.json`, store.list(col));
      ctx.toast(`Downloaded ${col}.json`, 'success');
    });
  });

  // Revert Handlers
  container.querySelectorAll('[data-reset-col]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const col = btn.dataset.resetCol;
      if (!window.confirm(`Discard your local browser edits to ${col} and reload repo defaults?`)) return;
      store.resetCollection(col);
      ctx.toast(`Reverted ${col} to repo data`);
      ctx.rerender();
    });
  });

  container.querySelector('#btn-reset-all')?.addEventListener('click', () => {
    if (!window.confirm('Discard ALL local browser edits and reload fresh repo JSON?')) return;
    store.resetAll();
    ctx.toast('All local overrides cleared');
    ctx.rerender();
  });

  // Import Handler
  container.querySelector('#sync-import-input')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const target = container.querySelector('#import-target-select')?.value || 'auto';
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed?.format === 'carousel-ttrpg-bundle') {
        const res = store.importBundle(parsed);
        ctx.toast(`Imported bundle (${res.collections.join(', ')})!`, 'success');
      } else if (Array.isArray(parsed)) {
        if (target === 'auto') {
          throw new Error('Select which collection this array belongs to in the Target dropdown first.');
        }
        store.replaceCollection(target, parsed);
        ctx.toast(`Replaced ${target} with ${parsed.length} items!`, 'success');
      } else if (parsed && typeof parsed === 'object' && parsed.name && parsed.stats) {
        const id = parsed.id || `char-${Date.now().toString(36)}`;
        store.upsert('characters', { ...parsed, id });
        ctx.toast(`Imported character “${parsed.name}”!`, 'success');
      } else {
        throw new Error('Unrecognized JSON structure.');
      }
      ctx.rerender();
    } catch (err) {
      ctx.toast(`Import failed: ${err.message}`, 'error');
    }
  });

  // Share Links
  container.querySelectorAll('[data-copy-share]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const char = store.get('characters', btn.dataset.copyShare);
      if (!char) return;
      const url = `${window.location.origin}${window.location.pathname}#/import-character/${store.encodeCharacterShare(char)}`;
      try {
        await navigator.clipboard.writeText(url);
        ctx.toast(`Copied share link for ${char.name}!`, 'success');
      } catch {
        window.prompt('Copy this shareable character link:', url);
      }
    });
  });
}
