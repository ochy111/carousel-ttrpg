/**
 * Central state & persistence layer for The Game at Carousel Compendium.
 *
 * Strategy:
 * 1. On boot, fetches canonical JSON from ./data/{archetypes,tropes,rules,characters}.json.
 * 2. Overlays any local browser edits stored in localStorage so changes persist immediately
 *    for players and GMs even on static GitHub Pages hosting.
 * 3. Supports live GitHub Sync (Contents API) so the GM can publish new/edited tropes
 *    straight to GitHub on Save, and players can immediately pull the latest deck from
 *    GitHub without waiting for GitHub Pages to finish redeploying.
 * 4. Detects if optional local server.mjs is running (/api/health) so the GM can also save
 *    changes directly back to ./data/*.json on disk with one click.
 * 5. Supports full JSON export/import and URL-based Character Sharing.
 */

import {
  loadGitHubConfig,
  saveGitHubConfig,
  clearGitHubConfig,
  isGitHubConfigured,
  verifyGitHubConnection,
  fetchRemoteCollection,
  commitRemoteCollection,
} from './github.js';

const STORAGE_PREFIX = 'carousel_ttrpg_v1_';
const COLLECTIONS = ['archetypes', 'tropes', 'rules', 'characters'];

class CarouselStore {
  constructor() {
    this.repoData = {
      archetypes: [],
      tropes: [],
      rules: [],
      characters: [],
    };
    this.data = {
      archetypes: [],
      tropes: [],
      rules: [],
      characters: [],
    };
    this.dirty = {
      archetypes: false,
      tropes: false,
      rules: false,
      characters: false,
    };
    this.localSaveAvailable = false;
    this.githubConfig = loadGitHubConfig();
    this.lastLiveSyncAt = null;
    this.liveSyncSource = 'pages';
    this.listeners = new Set();
    this.liveSyncListeners = new Set();
    this.ready = false;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  onLiveSync(fn) {
    this.liveSyncListeners.add(fn);
    return () => this.liveSyncListeners.delete(fn);
  }

  notify() {
    this.listeners.forEach((fn) => {
      try { fn(this); } catch (e) { console.error(e); }
    });
  }

  _notifyLiveSync(detail) {
    this.liveSyncListeners.forEach((fn) => {
      try { fn(detail); } catch (e) { console.error(e); }
    });
  }

  async init() {
    this.githubConfig = loadGitHubConfig();

    // Load canonical JSON files in parallel
    const results = await Promise.all(
      COLLECTIONS.map(async (col) => {
        try {
          const res = await fetch(`./data/${col}.json?t=${Date.now()}`, { cache: 'no-store' });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return [col, await res.json()];
        } catch (err) {
          console.warn(`Could not fetch ./data/${col}.json:`, err);
          return [col, []];
        }
      })
    );

    for (const [col, items] of results) {
      this.repoData[col] = Array.isArray(items) ? items : [];
      const saved = this._loadLocal(col);
      if (saved && Array.isArray(saved)) {
        this.data[col] = saved;
        this.dirty[col] = JSON.stringify(saved) !== JSON.stringify(this.repoData[col]);
      } else {
        this.data[col] = structuredClone(this.repoData[col]);
        this.dirty[col] = false;
      }
    }

    // Probe optional local disk-save server
    try {
      const probe = await fetch('./api/health', { cache: 'no-store' });
      if (probe.ok) {
        const json = await probe.json();
        this.localSaveAvailable = Boolean(json.localSave);
      }
    } catch {
      this.localSaveAvailable = false;
    }

    this.ready = true;
    this.notify();

    // In hosted/static mode, quietly pull the latest live tropes from GitHub so players
    // see newly added tropes immediately even before GitHub Pages finishes rebuilding.
    if (!this.localSaveAvailable) {
      this.syncCollectionFromGitHub('tropes', { silent: true }).catch(() => {
        // Silently ignore offline/rate-limit errors; ./data/tropes.json is already loaded.
      });
    }
  }

  /* ---------- GitHub Live Sync ---------- */

  isGitHubConnected() {
    return isGitHubConfigured(this.githubConfig);
  }

  getGitHubConfig() {
    return { ...this.githubConfig };
  }

  async connectGitHub(cfg) {
    const verified = await verifyGitHubConnection(cfg);
    this.githubConfig = saveGitHubConfig({
      owner: verified.owner,
      repo: verified.repo,
      branch: verified.branch,
      token: verified.token,
      connectedUser: verified.connectedUser,
      connectedAt: new Date().toISOString(),
    });
    this.notify();
    return verified;
  }

  disconnectGitHub() {
    this.githubConfig = clearGitHubConfig();
    this.notify();
  }

  async syncCollectionFromGitHub(col, { force = false, silent = false } = {}) {
    if (!COLLECTIONS.includes(col)) {
      throw new Error(`Unknown collection: ${col}`);
    }
    const remote = await fetchRemoteCollection(col, this.githubConfig);
    const prevRepoJson = JSON.stringify(this.repoData[col]);
    const nextRepoJson = JSON.stringify(remote.items);
    const changed = prevRepoJson !== nextRepoJson;

    this.repoData[col] = structuredClone(remote.items);
    this.lastLiveSyncAt = new Date().toISOString();
    this.liveSyncSource = 'github';

    let preservedLocalEdits = false;
    if (!this.dirty[col] || force) {
      this.data[col] = structuredClone(remote.items);
      localStorage.removeItem(STORAGE_PREFIX + col);
      this.dirty[col] = false;
    } else {
      preservedLocalEdits = true;
      this.dirty[col] = JSON.stringify(this.data[col]) !== nextRepoJson;
      if (!this.dirty[col]) {
        localStorage.removeItem(STORAGE_PREFIX + col);
        preservedLocalEdits = false;
      }
    }

    this.notify();
    if (changed && !preservedLocalEdits) {
      this._notifyLiveSync({
        collection: col,
        count: remote.items.length,
        silent,
      });
    }

    return {
      changed,
      count: remote.items.length,
      sha: remote.sha,
      preservedLocalEdits,
    };
  }

  /**
   * Save a single item change locally and immediately publish it to GitHub using
   * a safe read-modify-write against the latest remote data/<col>.json.
   */
  async publishItemToGitHub(col, item, { action = 'upsert', message } = {}) {
    if (!COLLECTIONS.includes(col)) {
      throw new Error(`Unknown collection: ${col}`);
    }

    const hadLocalEditsBefore = this.dirty[col];
    let savedItem = item;

    if (action === 'delete') {
      this.remove(col, item.id);
    } else {
      savedItem = this.upsert(col, item);
    }

    const commitMessage =
      message ||
      (action === 'delete'
        ? `Remove ${col.replace(/s$/, '')}: ${item.name || item.id}`
        : `Save ${col.replace(/s$/, '')}: ${savedItem.name || savedItem.id}`);

    const result = await commitRemoteCollection(
      col,
      (remoteItems) => {
        if (action === 'delete') {
          return remoteItems.filter((x) => x.id !== item.id);
        }
        const idx = remoteItems.findIndex((x) => x.id === savedItem.id);
        if (idx >= 0) {
          remoteItems[idx] = savedItem;
        } else {
          remoteItems.push(savedItem);
        }
        return remoteItems;
      },
      { message: commitMessage, config: this.githubConfig }
    );

    this.repoData[col] = structuredClone(result.items);
    this.lastLiveSyncAt = new Date().toISOString();
    this.liveSyncSource = 'github';

    if (!hadLocalEditsBefore) {
      this.data[col] = structuredClone(result.items);
      localStorage.removeItem(STORAGE_PREFIX + col);
      this.dirty[col] = false;
    } else {
      this.dirty[col] = JSON.stringify(this.data[col]) !== JSON.stringify(this.repoData[col]);
      if (!this.dirty[col]) {
        localStorage.removeItem(STORAGE_PREFIX + col);
      }
    }

    this.notify();
    return { item: savedItem, ...result };
  }

  /**
   * Publish the entire local collection array directly to data/<col>.json on GitHub.
   */
  async publishCollectionToGitHub(col, { message } = {}) {
    if (!COLLECTIONS.includes(col)) {
      throw new Error(`Unknown collection: ${col}`);
    }
    const itemsSnapshot = structuredClone(this.data[col]);
    const commitMessage = message || `Update data/${col}.json via Carousel Compendium`;
    const result = await commitRemoteCollection(col, itemsSnapshot, {
      message: commitMessage,
      config: this.githubConfig,
    });

    this.repoData[col] = structuredClone(result.items);
    this.data[col] = structuredClone(result.items);
    this.dirty[col] = false;
    this.lastLiveSyncAt = new Date().toISOString();
    this.liveSyncSource = 'github';
    localStorage.removeItem(STORAGE_PREFIX + col);
    this.notify();
    return result;
  }

  async publishAllDirtyToGitHub() {
    const published = [];
    for (const col of COLLECTIONS) {
      if (this.dirty[col]) {
        await this.publishCollectionToGitHub(col);
        published.push(col);
      }
    }
    return published;
  }

  /* ---------- Local Storage & Collection CRUD ---------- */

  _loadLocal(col) {
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + col);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  _saveLocal(col) {
    try {
      localStorage.setItem(STORAGE_PREFIX + col, JSON.stringify(this.data[col]));
    } catch (e) {
      console.error('Failed saving to localStorage:', e);
    }
    this.dirty[col] = JSON.stringify(this.data[col]) !== JSON.stringify(this.repoData[col]);
  }

  list(col) {
    return this.data[col] || [];
  }

  get(col, id) {
    return (this.data[col] || []).find((item) => item.id === id) || null;
  }

  upsert(col, item) {
    const list = this.data[col];
    const idx = list.findIndex((x) => x.id === item.id);
    const updated = { ...item, updatedAt: new Date().toISOString() };
    if (idx >= 0) {
      list[idx] = updated;
    } else {
      list.push(updated);
    }
    this._saveLocal(col);
    this.notify();
    return updated;
  }

  remove(col, id) {
    this.data[col] = (this.data[col] || []).filter((x) => x.id !== id);
    this._saveLocal(col);
    this.notify();
  }

  replaceCollection(col, items) {
    if (!Array.isArray(items)) throw new Error('Expected an array');
    this.data[col] = items;
    this._saveLocal(col);
    this.notify();
  }

  resetCollection(col) {
    localStorage.removeItem(STORAGE_PREFIX + col);
    this.data[col] = structuredClone(this.repoData[col]);
    this.dirty[col] = false;
    this.notify();
  }

  resetAll() {
    COLLECTIONS.forEach((col) => {
      localStorage.removeItem(STORAGE_PREFIX + col);
      this.data[col] = structuredClone(this.repoData[col]);
      this.dirty[col] = false;
    });
    this.notify();
  }

  hasAnyDirty() {
    return COLLECTIONS.some((c) => this.dirty[c]);
  }

  dirtyCollections() {
    return COLLECTIONS.filter((c) => this.dirty[c]);
  }

  async saveToDisk(col) {
    if (!this.localSaveAvailable) {
      throw new Error('Local save server is not running. Start with `node server.mjs` or export JSON.');
    }
    const res = await fetch(`./api/save/${col}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(this.data[col]),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      throw new Error(json.error || 'Failed to save to disk');
    }
    this.repoData[col] = structuredClone(this.data[col]);
    this.dirty[col] = false;
    localStorage.removeItem(STORAGE_PREFIX + col);
    this.notify();
    return json;
  }

  async saveAllToDisk() {
    const saved = [];
    for (const col of COLLECTIONS) {
      if (this.dirty[col]) {
        await this.saveToDisk(col);
        saved.push(col);
      }
    }
    return saved;
  }

  exportBundle() {
    return {
      format: 'carousel-ttrpg-bundle',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        archetypes: this.data.archetypes,
        tropes: this.data.tropes,
        rules: this.data.rules,
        characters: this.data.characters,
      },
    };
  }

  importBundle(payload) {
    if (payload?.format === 'carousel-ttrpg-bundle' && payload.data) {
      for (const col of COLLECTIONS) {
        if (Array.isArray(payload.data[col])) {
          this.replaceCollection(col, payload.data[col]);
        }
      }
      return { type: 'bundle', collections: COLLECTIONS.filter((c) => Array.isArray(payload.data[c])) };
    }
    throw new Error('Invalid bundle JSON format.');
  }

  /**
   * Encode a single character into a URL-safe base64 string for frictionless friend sharing.
   */
  encodeCharacterShare(character) {
    const json = JSON.stringify(character);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  decodeCharacterShare(encoded) {
    const b64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
    const bin = atob(b64 + pad);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || !parsed.name) {
      throw new Error('Invalid shared character payload.');
    }
    return parsed;
  }
}

export const store = new CarouselStore();
export { COLLECTIONS };
