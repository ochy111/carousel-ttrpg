/**
 * Save, Share, Export/Import & GitHub Workflow Hub (#/sync)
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

  container.innerHTML = `
    <div class="container stack">
      <div class="page-header">
        <div>
          <div class="mono muted" style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;">ARCHIVE &amp; DISTRIBUTION</div>
          <h1 class="page-title serif">Save, Export &amp; Share</h1>
          <p class="page-subtitle">Keep your group's wiki and cast synchronized across browsers and GitHub Pages.</p>
        </div>
        ${
          store.localSaveAvailable && dirtyCols.length
            ? `<div class="page-actions">
                 <button type="button" id="btn-save-all-disk" class="btn btn-primary">Save All to Disk (./data/*.json)</button>
               </div>`
            : ''
        }
      </div>

      <!-- Mode Banner -->
      <section class="panel row-between wrap" style="gap:1rem;border-left:3px solid ${store.localSaveAvailable ? 'var(--brass)' : 'var(--accent)'};">
        <div>
          <div class="row" style="gap:0.5rem;align-items:center;">
            <strong>${store.localSaveAvailable ? 'Local Auto-Save Server Connected' : 'Static / Browser Mode (GitHub Pages Ready)'}</strong>
            <span class="badge ${dirtyCols.length ? 'badge-reference' : 'badge-confirmed'}">
              ${dirtyCols.length ? `${dirtyCols.length} collection${dirtyCols.length > 1 ? 's' : ''} modified locally` : 'In sync with repo JSON'}
            </span>
          </div>
          <p class="muted" style="margin:0.35rem 0 0;font-size:0.88rem;">
            ${
              store.localSaveAvailable
                ? 'Running via <code>node server.mjs</code>. Clicking <strong>Save to Disk</strong> writes directly to <code>./data/*.json</code> so you can commit and push to GitHub.'
                : 'Edits save automatically in your browser. To publish updates for all friends, download the updated JSON file(s) below and commit them into <code>data/</code> on GitHub—or run <code>node server.mjs</code> locally.'
            }
          </p>
        </div>
        <button type="button" id="btn-download-bundle" class="btn btn-secondary">Download Full Backup (.json)</button>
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
                    store.localSaveAvailable
                      ? `<button type="button" class="btn btn-primary btn-sm" data-save-col="${col}" ${isDirty ? '' : 'disabled'}>Save to Disk</button>`
                      : ''
                  }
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
          <li><strong>Local GM Workflow:</strong> Run <code>node server.mjs</code>, edit wiki/tropes/characters in the browser, click <strong>Save All to Disk</strong>, then run <code>git add data/ &amp;&amp; git commit -m "Update compendium" &amp;&amp; git push</code>.</li>
          <li><strong>Web-Only Workflow:</strong> Download any modified <code>*.json</code> file above, open your GitHub repo's <code>data/</code> folder, upload or paste the JSON, and commit.</li>
          <li><strong>Auto-Deploy:</strong> Every push to GitHub triggers <code>.github/workflows/pages.yml</code> and updates your friends' live link automatically.</li>
        </ol>
      </section>
    </div>
  `;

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
