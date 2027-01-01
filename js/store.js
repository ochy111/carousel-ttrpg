/**
 * Central state & persistence layer for The Game at Carousel Compendium.
 *
 * Strategy:
 * 1. On boot, fetches canonical JSON from ./data/{archetypes,tropes,rules,characters}.json.
 * 2. Overlays any local browser edits stored in localStorage so changes persist immediately
 *    for players and GMs even on static GitHub Pages hosting.
 * 3. Detects if optional local server.mjs is running (/api/health) so the GM can save
 *    changes directly back to ./data/*.json on disk with one click.
 * 4. Supports full JSON export/import and URL-based Character Sharing.
 */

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
    this.listeners = new Set();
    this.ready = false;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    this.listeners.forEach((fn) => {
      try { fn(this); } catch (e) { console.error(e); }
    });
  }

  async init() {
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
  }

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
