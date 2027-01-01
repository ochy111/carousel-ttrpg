/**
 * Trope Compendium ("The Ticket Booth") — Archetype-first Card & Table Views + CRUD + Print Card.
 */
import {
  STATS,
  TICKET_TYPES,
  escapeHtml,
  slugify,
  getTicketClass,
  renderTicketOrnament,
  renderCardDivider,
} from '../utils.js';

const CANONICAL_TYPES = Object.keys(TICKET_TYPES);
const STAT_OPTIONS = [...STATS.map((s) => s.label), 'Any', 'None'];

const CORE_ARCHETYPES = new Set([
  'Athlete',
  'Bruiser',
  'Comedian',
  'Doctor',
  'Eye Candy',
  'Film Buff',
  'Final Girl',
  'Hysteric',
  'Outsider',
  'Psychic',
  'Scholar',
  'Soldier',
  'Wallflower',
]);

const state = {
  viewMode: 'cards', // 'cards' | 'table'
  scope: 'all', // 'all' | 'player' | 'enemy'
  archetype: 'All',
  type: 'All',
  aspect: 'All',
  statUsed: 'All',
  search: '',
  sortBy: 'archetype',
  sortDir: 'asc',
  pageSize: 48,
  visibleCount: 48,
};

function normalizeArch(arch) {
  const clean = String(arch || '').trim();
  if (!clean || clean === 'Universal' || clean === 'Minor Archetype' || clean === 'Minor') {
    return 'General';
  }
  return clean;
}

function archetypeOrderRank(name) {
  if (CORE_ARCHETYPES.has(name)) return 0;
  if (name === 'General') return 2;
  if (name === 'Enemy') return 3;
  return 1; // Advanced / custom archetypes
}

function compareArchetypes(a, b) {
  const ra = archetypeOrderRank(a);
  const rb = archetypeOrderRank(b);
  if (ra !== rb) return ra - rb;
  return a.localeCompare(b);
}

function archetypeDisplayLabel(name) {
  return name === 'General' ? 'General Tropes' : name;
}

function renderParagraphs(text) {
  if (!text) return '';
  return String(text)
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const formatted = escapeHtml(p).replace(/`([^`]+)`/g, '<code>$1</code>');
      return `<p>${formatted}</p>`;
    })
    .join('');
}

function renderDifficultyLevels(levels) {
  if (!Array.isArray(levels) || !levels.length) return '';
  return `
    <div class="stack-sm" style="margin-top:0.45rem;padding:0.65rem 0.8rem;background:var(--bg-elevated);border:1px solid var(--border);border-radius:var(--radius-xs);">
      <span class="field-label">Difficulty Levels · Omen Dread Ladder</span>
      <ol style="margin:0;padding-left:1.25rem;font-size:0.82rem;line-height:1.45;color:var(--ink);">
        ${levels.map((lvl) => `<li>${escapeHtml(lvl)}</li>`).join('')}
      </ol>
    </div>
  `;
}

function buildPrintableTropeHtml(tropesList) {
  const cards = tropesList
    .map((t) => {
      const diffHtml =
        Array.isArray(t.difficultyLevels) && t.difficultyLevels.length
          ? `
            <div style="margin-top:6pt;padding-top:4pt;border-top:0.5pt solid #888;">
              <div style="font-family:'JetBrains Mono',monospace;font-size:6.5pt;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:2pt;">
                Difficulty Levels
              </div>
              <ol style="margin:0;padding-left:14pt;font-size:7.5pt;line-height:1.3;">
                ${t.difficultyLevels.map((lvl) => `<li>${escapeHtml(lvl)}</li>`).join('')}
              </ol>
            </div>
          `
          : '';

      const costHtml = t.cost
        ? `<div style="margin-top:5pt;font-family:'JetBrains Mono',monospace;font-size:7pt;font-weight:700;">COST: ${escapeHtml(t.cost)}</div>`
        : '';

      return `
        <article class="print-ticket-card">
          <div class="print-ticket-header">
            <span>❖</span>
            <span>${escapeHtml(t.name)}</span>
            <span>❖</span>
          </div>
          <div class="print-ticket-meta">
            <div class="print-ticket-meta-cell">
              <small>Type</small>
              <strong>${escapeHtml(t.type || '—')}</strong>
            </div>
            <div class="print-ticket-meta-cell">
              <small>Archetype</small>
              <strong>${escapeHtml(archetypeDisplayLabel(normalizeArch(t.archetype)))}</strong>
            </div>
            <div class="print-ticket-meta-cell">
              <small>Aspect</small>
              <strong>${escapeHtml(t.aspect || '---')}</strong>
            </div>
            <div class="print-ticket-meta-cell">
              <small>Stat Used</small>
              <strong>${escapeHtml(t.statUsed || '—')}</strong>
            </div>
          </div>
          <div class="print-ticket-divider">• • ■ • •</div>
          <div class="print-ticket-body">
            ${renderParagraphs(t.description)}
            ${costHtml}
            ${diffHtml}
          </div>
          ${t.flavor ? `<div class="print-ticket-flavor">“${escapeHtml(t.flavor)}”</div>` : ''}
        </article>
      `;
    })
    .join('');

  return `<div class="print-cards-grid">${cards}</div>`;
}

function clearTropeRouteId() {
  if (window.location.hash.startsWith('#/tropes/')) {
    window.history.replaceState(null, '', '#/tropes');
  }
}

function openGitHubSyncModal(ctx, { onConnected = null } = {}) {
  const cfg = ctx.store.getGitHubConfig();
  const connected = ctx.store.isGitHubConnected();

  const modalHtml = `
    <div class="modal-header">
      <div class="row wrap" style="gap:0.5rem;">
        <h2 class="serif">GM GitHub Live Sync</h2>
        <span class="badge ${connected ? 'badge-confirmed' : 'badge-reference'}">
          ${connected ? 'Connected' : 'Not Connected'}
        </span>
      </div>
      <button type="button" class="btn btn-icon btn-ghost" data-close-modal aria-label="Close modal">✕</button>
    </div>
    <form id="gh-sync-modal-form" class="modal-body stack">
      <p class="muted" style="font-size:0.88rem;line-height:1.5;">
        Connect once on the GM's device so hitting <strong>Save</strong> on any new or edited Trope immediately pushes
        <code>data/tropes.json</code> to GitHub and goes live for all players. Your token stays strictly in this
        browser's <code>localStorage</code> and is never committed to the repo.
      </p>

      <div class="panel stack" style="gap:0.45rem;padding:0.8rem 0.95rem;background:var(--bg-elevated);">
        <div class="field-label" style="margin:0;">One-Time Token Setup (Repo Owner)</div>
        <ol style="margin:0;padding-left:1.25rem;font-size:0.83rem;line-height:1.55;color:var(--ink);">
          <li>
            Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">GitHub Fine-Grained Personal Access Tokens ↗</a>
            (signed in as <code>${escapeHtml(cfg.owner)}</code>).
          </li>
          <li>Under <strong>Repository access</strong>, pick <strong>Only select repositories</strong> → <code>${escapeHtml(cfg.owner)}/${escapeHtml(cfg.repo)}</code>.</li>
          <li>Under <strong>Repository permissions → Contents</strong>, set <strong>Access: Read and write</strong>, then generate and paste the token below.</li>
        </ol>
      </div>

      <div class="field">
        <label class="field-label" for="gh-modal-token">GitHub Personal Access Token</label>
        <div class="row" style="gap:0.45rem;">
          <input
            id="gh-modal-token"
            class="input mono"
            type="password"
            autocomplete="off"
            spellcheck="false"
            placeholder="github_pat_..."
            value="${escapeHtml(cfg.token || '')}"
            style="flex:1;"
          />
          <button type="button" class="btn btn-sm btn-ghost" id="btn-gh-modal-toggle-token">Show</button>
        </div>
        ${
          connected && cfg.connectedUser
            ? `<div class="muted" style="font-size:0.78rem;margin-top:0.25rem;">Connected as <strong>@${escapeHtml(cfg.connectedUser)}</strong> → <code>${escapeHtml(cfg.owner)}/${escapeHtml(cfg.repo)}</code> (<code>${escapeHtml(cfg.branch)}</code>)</div>`
            : ''
        }
      </div>

      <details ${!cfg.owner || !cfg.repo ? 'open' : ''}>
        <summary class="muted" style="cursor:pointer;font-size:0.82rem;user-select:none;">
          Repository settings (<code>${escapeHtml(cfg.owner)}/${escapeHtml(cfg.repo)}</code> · branch <code>${escapeHtml(cfg.branch)}</code>)
        </summary>
        <div class="form-grid" style="margin-top:0.65rem;">
          <div class="field">
            <label class="field-label" for="gh-modal-owner">Owner</label>
            <input id="gh-modal-owner" class="input mono" type="text" required value="${escapeHtml(cfg.owner)}" />
          </div>
          <div class="field">
            <label class="field-label" for="gh-modal-repo">Repository</label>
            <input id="gh-modal-repo" class="input mono" type="text" required value="${escapeHtml(cfg.repo)}" />
          </div>
          <div class="field span-2">
            <label class="field-label" for="gh-modal-branch">Branch</label>
            <input id="gh-modal-branch" class="input mono" type="text" required value="${escapeHtml(cfg.branch)}" />
          </div>
        </div>
      </details>

      <div id="gh-modal-feedback" class="live-sync-feedback hidden" role="status"></div>
    </form>
    <div class="modal-footer" style="justify-content:space-between;flex-wrap:wrap;">
      <div>
        ${
          connected
            ? `<button type="button" class="btn btn-sm btn-danger" id="btn-gh-modal-disconnect">Disconnect</button>`
            : ''
        }
      </div>
      <div class="row wrap" style="gap:0.45rem;">
        <button type="button" class="btn btn-ghost" data-close-modal>Close</button>
        <button type="submit" form="gh-sync-modal-form" class="btn btn-primary" id="btn-gh-modal-connect">
          ${connected ? 'Verify & Update' : 'Verify & Connect'}
        </button>
      </div>
    </div>
  `;

  ctx.openModal(modalHtml, {
    onMount(modalEl, close) {
      const form = modalEl.querySelector('#gh-sync-modal-form');
      const tokenInput = modalEl.querySelector('#gh-modal-token');
      const toggleBtn = modalEl.querySelector('#btn-gh-modal-toggle-token');
      const submitBtn = modalEl.querySelector('#btn-gh-modal-connect');
      const feedbackEl = modalEl.querySelector('#gh-modal-feedback');

      const showFeedback = (msg, kind = 'info') => {
        feedbackEl.textContent = msg;
        feedbackEl.className = `live-sync-feedback live-sync-feedback-${kind}`;
      };

      toggleBtn?.addEventListener('click', () => {
        const isPass = tokenInput.type === 'password';
        tokenInput.type = isPass ? 'text' : 'password';
        toggleBtn.textContent = isPass ? 'Hide' : 'Show';
      });

      modalEl.querySelector('#btn-gh-modal-disconnect')?.addEventListener('click', () => {
        ctx.store.disconnectGitHub();
        close();
        ctx.toast('Disconnected GitHub Live Sync on this browser.', 'info');
        ctx.rerender();
      });

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const owner = modalEl.querySelector('#gh-modal-owner').value.trim();
        const repo = modalEl.querySelector('#gh-modal-repo').value.trim();
        const branch = modalEl.querySelector('#gh-modal-branch').value.trim() || 'main';
        const token = tokenInput.value.trim();

        submitBtn.disabled = true;
        const prevText = submitBtn.textContent;
        submitBtn.textContent = 'Verifying…';
        showFeedback('Checking repository access on GitHub…', 'info');

        try {
          const verified = await ctx.store.connectGitHub({ owner, repo, branch, token });
          close();
          ctx.toast(
            `GitHub Live Sync connected to ${verified.repoFullName} (${verified.branch})!`,
            'success'
          );
          if (typeof onConnected === 'function') {
            onConnected(verified);
          } else {
            ctx.rerender();
          }
        } catch (err) {
          showFeedback(err.message || 'Could not connect to GitHub.', 'error');
          submitBtn.disabled = false;
          submitBtn.textContent = prevText;
        }
      });
    },
  });
}

function openTropeFormModal(ctx, existing = null, prefill = null) {
  const isEdit = Boolean(existing);
  const seed = existing || prefill || null;
  const archetypes = ctx.store.list('archetypes');
  const allTropes = ctx.store.list('tropes');
  const archetypeChoices = Array.from(
    new Set([
      ...archetypes.map((a) => a.shortName || a.name).filter(Boolean),
      ...allTropes.map((t) => normalizeArch(t.archetype)),
      'General',
      'Enemy',
    ])
  ).sort(compareArchetypes);

  const curMechanic = seed?.mechanicTag || '';
  const hasCustomMechanic = curMechanic && curMechanic !== 'd6-stat-drop';

  const modalHtml = `
    <div class="modal-header">
      <h2 class="serif">${isEdit ? `Edit “${escapeHtml(existing.name)}”` : 'New Trope Ticket'}</h2>
      <button type="button" class="btn btn-icon btn-ghost" data-close-modal aria-label="Close modal">✕</button>
    </div>
    <form id="trope-form" class="modal-body stack">
      <div class="form-grid">
        <div class="field span-2">
          <label class="field-label" for="trope-name">Trope Name</label>
          <input id="trope-name" class="input" type="text" required placeholder="e.g., Right Tool for the Job" value="${escapeHtml(seed?.name || '')}" />
        </div>

        <div class="field">
          <label class="field-label" for="trope-archetype">Archetype</label>
          <input
            id="trope-archetype"
            class="input"
            type="text"
            list="trope-archetype-datalist"
            placeholder="Archetype name or General"
            value="${escapeHtml(normalizeArch(seed?.archetype || 'General'))}"
          />
          <datalist id="trope-archetype-datalist">
            ${archetypeChoices.map((c) => `<option value="${escapeHtml(c)}"></option>`).join('')}
          </datalist>
        </div>

        <div class="field">
          <label class="field-label" for="trope-type">Ticket Type</label>
          <select id="trope-type" class="select">
            ${CANONICAL_TYPES.map((type) => {
              const info = TICKET_TYPES[type];
              return `<option value="${escapeHtml(type)}"${(seed?.type || 'Insight') === type ? ' selected' : ''}>${escapeHtml(type)} (${escapeHtml(info.ticket)})</option>`;
            }).join('')}
          </select>
        </div>

        <div class="field">
          <label class="field-label" for="trope-aspect">Aspect Prerequisite (optional)</label>
          <input id="trope-aspect" class="input" type="text" placeholder="e.g., Researcher, Craven (leave blank for ---)" value="${escapeHtml(seed?.aspect || '')}" />
        </div>

        <div class="field">
          <label class="field-label" for="trope-stat">Stat Used</label>
          <select id="trope-stat" class="select">
            ${STAT_OPTIONS.map(
              (s) => `<option value="${escapeHtml(s)}"${(seed?.statUsed || 'Savvy') === s ? ' selected' : ''}>${escapeHtml(s)}</option>`
            ).join('')}
          </select>
        </div>

        <div class="field span-2">
          <label class="field-label" for="trope-cost">Cost (optional)</label>
          <input id="trope-cost" class="input" type="text" placeholder="e.g., 1 Narrative Momentum (blank = Passive)" value="${escapeHtml(seed?.cost || '')}" />
        </div>

        <div class="field span-2">
          <label class="field-label" for="trope-mechanic">Special Mechanic Tag</label>
          <select id="trope-mechanic" class="select">
            <option value=""${!curMechanic ? ' selected' : ''}>None (Standard Ticket)</option>
            <option value="d6-stat-drop"${curMechanic === 'd6-stat-drop' ? ' selected' : ''}>d6 Stat Drop (shows quick d6 roller)</option>
            ${
              hasCustomMechanic
                ? `<option value="${escapeHtml(curMechanic)}" selected>${escapeHtml(curMechanic)} (Existing)</option>`
                : ''
            }
          </select>
        </div>

        <div class="field span-2">
          <label class="field-label" for="trope-tags">Tags (optional, comma-separated)</label>
          <input id="trope-tags" class="input" type="text" placeholder="e.g., Film Buff, Filmmaker, Rescue, Yellow Ticket" value="${escapeHtml((seed?.tags || []).join(', '))}" />
        </div>

        <div class="field span-2">
          <label class="field-label" for="trope-description">Description</label>
          <textarea id="trope-description" class="textarea" rows="5" required placeholder="Card effect text. Separate paragraphs with a blank line.">${escapeHtml(seed?.description || '')}</textarea>
        </div>

        <div class="field span-2">
          <label class="field-label" for="trope-flavor">Flavor Quote (optional)</label>
          <input id="trope-flavor" class="input" type="text" placeholder="Italicized quote at the bottom of the ticket" value="${escapeHtml(seed?.flavor || '')}" />
        </div>

        <div class="field span-2">
          <label class="field-label" for="trope-levels">Difficulty Levels (optional, one per line)</label>
          <textarea id="trope-levels" class="textarea" rows="4" placeholder="Optional tiered list (e.g., Omen Dread Ladder for I Don't Like It Here...)">${escapeHtml((seed?.difficultyLevels || []).join('\n'))}</textarea>
        </div>
      </div>

      <!-- Live GitHub Publishing Box (updates in-place without losing form input) -->
      <div id="trope-live-publish-host" class="live-publish-box"></div>
      <div id="trope-publish-error" class="live-sync-feedback live-sync-feedback-error hidden" role="alert"></div>
    </form>
    <div class="modal-footer" style="justify-content:space-between;flex-wrap:wrap;">
      <button type="button" class="btn btn-ghost" data-close-modal>Cancel</button>
      <div class="row wrap" style="gap:0.45rem;">
        <button type="submit" form="trope-form" class="btn btn-primary" id="btn-trope-submit">
          ${isEdit ? 'Save Trope' : 'Create Trope'}
        </button>
      </div>
    </div>
  `;

  ctx.openModal(modalHtml, {
    wide: true,
    onMount(modalEl, close) {
      const form = modalEl.querySelector('#trope-form');
      const submitBtn = modalEl.querySelector('#btn-trope-submit');
      const liveHost = modalEl.querySelector('#trope-live-publish-host');
      const errorBox = modalEl.querySelector('#trope-publish-error');
      let publishLive = ctx.store.isGitHubConnected();
      let inlineSetupOpen = false;
      let isSubmitting = false;
      let draftId = existing?.id || null;

      function updateSubmitButtonLabel() {
        if (isSubmitting) return;
        const connected = ctx.store.isGitHubConnected();
        if (connected && publishLive) {
          submitBtn.textContent = isEdit ? 'Save & Publish Live' : 'Create & Publish Live';
        } else {
          submitBtn.textContent = isEdit ? 'Save Locally' : 'Create Locally';
        }
      }

      function renderLivePublishBox() {
        const connected = ctx.store.isGitHubConnected();
        const cfg = ctx.store.getGitHubConfig();

        if (connected) {
          liveHost.innerHTML = `
            <div class="row-between wrap" style="gap:0.5rem;">
              <label class="row" style="gap:0.5rem;cursor:pointer;font-size:0.86rem;">
                <input type="checkbox" id="trope-publish-live-check" ${publishLive ? 'checked' : ''} />
                <span>
                  <strong>Publish live to GitHub</strong>
                  <span class="muted mono" style="font-size:0.78rem;">(${escapeHtml(cfg.owner)}/${escapeHtml(cfg.repo)} · ${escapeHtml(cfg.branch)})</span>
                </span>
              </label>
              <span class="badge badge-confirmed">● Live Sync Ready</span>
            </div>
            <div class="muted" style="font-size:0.78rem;margin-top:0.3rem;">
              ${
                publishLive
                  ? 'Hitting save adds this trope to the deck and pushes it straight to GitHub so all players can see it live.'
                  : 'Unchecked: saves only in this browser until you publish from The Ticket Booth or Save & Share.'
              }
            </div>
          `;
          liveHost.querySelector('#trope-publish-live-check')?.addEventListener('change', (ev) => {
            publishLive = ev.target.checked;
            renderLivePublishBox();
            updateSubmitButtonLabel();
          });
        } else {
          liveHost.innerHTML = `
            <div class="row-between wrap" style="gap:0.5rem;">
              <div>
                <div style="font-size:0.86rem;font-weight:600;">Local browser save only</div>
                <div class="muted" style="font-size:0.78rem;">
                  Connect GitHub once (GM setup) so saving pushes new tropes straight to the live app for all players.
                </div>
              </div>
              <button type="button" class="btn btn-sm btn-secondary" id="btn-inline-gh-toggle">
                ${inlineSetupOpen ? 'Hide Setup' : 'Set Up Live Publish'}
              </button>
            </div>
            ${
              inlineSetupOpen
                ? `
                  <div class="stack" style="margin-top:0.75rem;padding-top:0.75rem;border-top:1px solid var(--border);gap:0.55rem;">
                    <div class="muted" style="font-size:0.79rem;line-height:1.5;">
                      Paste a <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">Fine-Grained GitHub Token ↗</a>
                      with <strong>Contents: Read and write</strong> on <code>${escapeHtml(cfg.owner)}/${escapeHtml(cfg.repo)}</code>. Your trope fields above stay untouched.
                    </div>
                    <div class="row wrap" style="gap:0.45rem;">
                      <input
                        id="inline-gh-token"
                        class="input mono"
                        type="password"
                        autocomplete="off"
                        spellcheck="false"
                        placeholder="github_pat_..."
                        style="flex:1;min-width:220px;"
                      />
                      <button type="button" class="btn btn-sm btn-primary" id="btn-inline-gh-connect">
                        Connect &amp; Enable Live Publish
                      </button>
                    </div>
                    <div id="inline-gh-status" class="muted" style="font-size:0.78rem;"></div>
                  </div>
                `
                : ''
            }
          `;

          liveHost.querySelector('#btn-inline-gh-toggle')?.addEventListener('click', () => {
            inlineSetupOpen = !inlineSetupOpen;
            renderLivePublishBox();
            if (inlineSetupOpen) {
              liveHost.querySelector('#inline-gh-token')?.focus();
            }
          });

          liveHost.querySelector('#btn-inline-gh-connect')?.addEventListener('click', async () => {
            const tokenEl = liveHost.querySelector('#inline-gh-token');
            const connectBtn = liveHost.querySelector('#btn-inline-gh-connect');
            const statusEl = liveHost.querySelector('#inline-gh-status');
            const token = (tokenEl?.value || '').trim();
            if (!token) {
              statusEl.textContent = 'Paste your GitHub token first.';
              statusEl.style.color = 'var(--accent-hover)';
              return;
            }
            connectBtn.disabled = true;
            connectBtn.textContent = 'Verifying…';
            statusEl.textContent = 'Verifying write access on GitHub…';
            statusEl.style.color = '';
            try {
              const verified = await ctx.store.connectGitHub({
                owner: cfg.owner,
                repo: cfg.repo,
                branch: cfg.branch,
                token,
              });
              publishLive = true;
              inlineSetupOpen = false;
              renderLivePublishBox();
              updateSubmitButtonLabel();
              ctx.toast(`Connected to ${verified.repoFullName}! Ready to publish live.`, 'success');
            } catch (err) {
              connectBtn.disabled = false;
              connectBtn.textContent = 'Connect & Enable Live Publish';
              statusEl.textContent = err.message || 'Verification failed.';
              statusEl.style.color = 'var(--accent-hover)';
            }
          });
        }

        updateSubmitButtonLabel();
      }

      renderLivePublishBox();

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (isSubmitting) return;

        const name = modalEl.querySelector('#trope-name').value.trim();
        const description = modalEl.querySelector('#trope-description').value.trim();
        if (!name || !description) {
          ctx.toast('Trope name and description are required.', 'error');
          return;
        }

        const difficultyLevels = modalEl
          .querySelector('#trope-levels')
          .value.split('\n')
          .map((line) => line.trim())
          .filter(Boolean);

        const tags = modalEl
          .querySelector('#trope-tags')
          .value.split(',')
          .map((t) => t.trim())
          .filter(Boolean);

        let id = draftId;
        if (!id) {
          const baseId = slugify(name);
          id = baseId;
          let suffix = 2;
          while (ctx.store.get('tropes', id)) {
            id = `${baseId}-${suffix++}`;
          }
          draftId = id;
        }

        const cleanExisting = existing ? { ...existing } : {};
        delete cleanExisting.status;
        delete cleanExisting.source;

        const payload = {
          ...cleanExisting,
          id,
          name,
          type: modalEl.querySelector('#trope-type').value,
          archetype: normalizeArch(modalEl.querySelector('#trope-archetype').value),
          aspect: modalEl.querySelector('#trope-aspect').value.trim(),
          statUsed: modalEl.querySelector('#trope-stat').value,
          cost: modalEl.querySelector('#trope-cost').value.trim(),
          tags,
          mechanicTag: modalEl.querySelector('#trope-mechanic').value,
          description,
          flavor: modalEl.querySelector('#trope-flavor').value.trim(),
          difficultyLevels,
        };

        errorBox.classList.add('hidden');
        errorBox.textContent = '';

        const shouldPublishLive = ctx.store.isGitHubConnected() && publishLive;
        if (!shouldPublishLive) {
          const saved = ctx.store.upsert('tropes', payload);
          close();
          clearTropeRouteId();
          ctx.toast(
            isEdit ? `Updated “${saved.name}” locally.` : `Created “${saved.name}” locally.`,
            'success'
          );
          ctx.rerender();
          return;
        }

        isSubmitting = true;
        submitBtn.disabled = true;
        submitBtn.textContent = 'Publishing to GitHub…';

        try {
          const res = await ctx.store.publishItemToGitHub('tropes', payload, {
            action: 'upsert',
            message: isEdit ? `Update trope: ${name}` : `Add trope: ${name}`,
          });
          isSubmitting = false;
          close();
          clearTropeRouteId();
          ctx.toast(
            isEdit
              ? `Published update to “${res.item.name}” live on GitHub!`
              : `Published “${res.item.name}” live to GitHub! All players can see it now.`,
            'success'
          );
          ctx.rerender();
        } catch (err) {
          isSubmitting = false;
          submitBtn.disabled = false;
          submitBtn.textContent = 'Retry Publish Live';
          errorBox.textContent = `Saved to your local deck, but GitHub publish failed: ${err.message}`;
          errorBox.classList.remove('hidden');
          ctx.toast('Saved locally, but GitHub publish failed.', 'error');
          ctx.rerender();
        }
      });
    },
  });
}

function openTropeDetailModal(ctx, trope) {
  const ticketMeta = TICKET_TYPES[trope.type];
  const ticketCls = getTicketClass(trope.type);
  const archLabel = archetypeDisplayLabel(normalizeArch(trope.archetype));

  const modalHtml = `
    <div class="modal-header">
      <div class="row wrap" style="gap:0.5rem;">
        <h2 class="serif">${escapeHtml(trope.name)}</h2>
        <span class="ticket-badge ${ticketCls}">
          ${escapeHtml(trope.type)}${ticketMeta ? ` · ${escapeHtml(ticketMeta.ticket)}` : ''}
        </span>
      </div>
      <button type="button" class="btn btn-icon btn-ghost" data-close-modal aria-label="Close modal">✕</button>
    </div>

    <div class="modal-body stack">
      <article class="cinema-card ${ticketCls}">
        <div class="cinema-card-header">
          <h3 class="cinema-card-title">${escapeHtml(trope.name)}</h3>
          <span class="ticket-badge ${ticketCls}">${escapeHtml(trope.type)}</span>
        </div>

        <div class="cinema-meta-grid">
          <div class="cinema-meta-cell">
            <span class="cinema-meta-label">ARCHETYPE</span>
            <span class="cinema-meta-value">${escapeHtml(archLabel)}</span>
          </div>
          <div class="cinema-meta-cell">
            <span class="cinema-meta-label">ASPECT</span>
            <span class="cinema-meta-value">${escapeHtml(trope.aspect || '—')}</span>
          </div>
          <div class="cinema-meta-cell">
            <span class="cinema-meta-label">STAT USED</span>
            <span class="cinema-meta-value">${escapeHtml(trope.statUsed || '—')}</span>
          </div>
          <div class="cinema-meta-cell">
            <span class="cinema-meta-label">COST</span>
            <span class="cinema-meta-value">${escapeHtml(trope.cost || 'Passive')}</span>
          </div>
        </div>

        ${renderCardDivider()}

        ${
          Array.isArray(trope.tags) && trope.tags.length
            ? `<div class="row wrap" style="gap:0.3rem;">
                 ${trope.tags.map((tg) => `<span class="badge ticket-neutral" style="font-size:0.7rem;">#${escapeHtml(tg)}</span>`).join('')}
               </div>`
            : ''
        }

        <div class="cinema-body">
          ${renderParagraphs(trope.description)}
        </div>

        ${renderDifficultyLevels(trope.difficultyLevels)}

        ${trope.flavor ? `<div class="cinema-flavor">“${escapeHtml(trope.flavor)}”</div>` : ''}
      </article>

      ${
        trope.mechanicTag === 'd6-stat-drop'
          ? `
            <div class="panel row-between wrap">
              <div>
                <div class="field-label">Quick Mechanic · d6 Plot Armor Stat Drop</div>
                <div class="muted" style="font-size:0.82rem;">1 Mettle · 2 Moxie · 3 Hustle · 4 Savvy · 5 Grit · 6 Player Choice</div>
              </div>
              <button type="button" class="btn btn-secondary" id="btn-modal-roll-d6">🎲 Roll d6 Stat Drop</button>
            </div>
          `
          : ''
      }
    </div>

    <div class="modal-footer" style="justify-content:space-between;flex-wrap:wrap;">
      <div class="row wrap">
        <button type="button" class="btn btn-sm btn-danger" id="btn-trope-delete">Delete</button>
        <button type="button" class="btn btn-sm" id="btn-trope-duplicate">Duplicate</button>
      </div>
      <div class="row wrap">
        <button type="button" class="btn btn-secondary" id="btn-trope-print">Print Card</button>
        <button type="button" class="btn btn-primary" id="btn-trope-edit">Edit</button>
      </div>
    </div>
  `;

  ctx.openModal(modalHtml, {
    wide: true,
    onMount(modalEl, close) {
      modalEl.querySelectorAll('[data-close-modal]').forEach((b) => {
        b.addEventListener('click', clearTropeRouteId);
      });

      modalEl.querySelector('#btn-modal-roll-d6')?.addEventListener('click', () => {
        ctx.openDiceRoll({ kind: 'd6', label: `${trope.name} — Stat Drop` });
      });

      modalEl.querySelector('#btn-trope-print')?.addEventListener('click', () => {
        ctx.printHtml(buildPrintableTropeHtml([trope]));
      });

      modalEl.querySelector('#btn-trope-edit')?.addEventListener('click', () => {
        openTropeFormModal(ctx, trope);
      });

      modalEl.querySelector('#btn-trope-duplicate')?.addEventListener('click', () => {
        const clone = structuredClone(trope);
        delete clone.id;
        delete clone.status;
        delete clone.source;
        delete clone.updatedAt;
        openTropeFormModal(ctx, null, {
          ...clone,
          name: `${trope.name} (Copy)`,
        });
      });

      modalEl.querySelector('#btn-trope-delete')?.addEventListener('click', async () => {
        const isLive = ctx.store.isGitHubConnected();
        const promptMsg = isLive
          ? `Delete trope “${trope.name}” and publish the removal live to GitHub?`
          : `Delete trope “${trope.name}” from your local browser deck?`;
        if (!window.confirm(promptMsg)) return;

        if (!isLive) {
          ctx.store.remove('tropes', trope.id);
          close();
          clearTropeRouteId();
          ctx.toast(`Deleted “${trope.name}” locally.`, 'info');
          ctx.rerender();
          return;
        }

        const delBtn = modalEl.querySelector('#btn-trope-delete');
        delBtn.disabled = true;
        delBtn.textContent = 'Deleting…';
        try {
          await ctx.store.publishItemToGitHub('tropes', trope, {
            action: 'delete',
            message: `Remove trope: ${trope.name}`,
          });
          close();
          clearTropeRouteId();
          ctx.toast(`Deleted “${trope.name}” live from GitHub.`, 'success');
          ctx.rerender();
        } catch (err) {
          close();
          clearTropeRouteId();
          ctx.toast(`Removed locally, but GitHub sync failed: ${err.message}`, 'error');
          ctx.rerender();
        }
      });
    },
  });
}

export function render(container, ctx, params) {
  const allTropes = ctx.store.list('tropes');
  const ghConnected = ctx.store.isGitHubConnected();
  const hasLocalTropeEdits = ctx.store.dirty.tropes;

  const aspectNames = Array.from(
    new Set(allTropes.map((t) => (t.aspect || '').trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const playerCount = allTropes.filter((t) => normalizeArch(t.archetype) !== 'Enemy').length;
  const enemyCount = allTropes.filter((t) => normalizeArch(t.archetype) === 'Enemy').length;

  container.innerHTML = `
    <div class="container">
      <header class="page-header">
        <div>
          <h1 class="page-title">The Ticket Booth</h1>
          <p class="page-subtitle">
            Browse, filter, print, and homebrew ${allTropes.length} Carousel Trope tickets organized by Archetype.
          </p>
        </div>
        <div class="page-actions">
          <div class="tabs" style="margin-bottom:0;border-bottom:none;">
            <button type="button" class="tab-btn${state.viewMode === 'cards' ? ' active' : ''}" data-view-mode="cards">
              Card View
            </button>
            <button type="button" class="tab-btn${state.viewMode === 'table' ? ' active' : ''}" data-view-mode="table">
              Table View
            </button>
          </div>
          <button type="button" class="btn btn-sm btn-ghost" id="btn-sync-live-tropes" title="Pull latest live tropes directly from GitHub">
            ↻ Sync Live
          </button>
          <button
            type="button"
            class="btn btn-sm ${ghConnected ? 'btn-live-connected' : 'btn-secondary'}"
            id="btn-gh-sync-setup"
            title="${ghConnected ? 'GitHub Live Sync active — new tropes publish automatically' : 'Connect GitHub so GM trope edits go live for everyone'}"
          >
            ${ghConnected ? '● Live Sync' : 'GM Live Setup'}
          </button>
          <button type="button" class="btn btn-primary" id="btn-new-trope">+ New Trope</button>
        </div>
      </header>

      ${
        hasLocalTropeEdits
          ? `
            <section class="panel row-between wrap" style="margin-bottom:1rem;padding:0.75rem 1rem;gap:0.75rem;border-left:3px solid var(--brass);">
              <div>
                <strong style="font-size:0.9rem;">Unpublished local trope edits</strong>
                <div class="muted" style="font-size:0.82rem;">
                  ${
                    ghConnected
                      ? 'Your local trope changes are saved in this browser. Push them live to GitHub so other players can see them.'
                      : 'Your trope edits are currently saved only in this browser. Connect GitHub (GM Setup) to publish them live for everyone.'
                  }
                </div>
              </div>
              <div class="row wrap" style="gap:0.45rem;">
                ${
                  ghConnected
                    ? `<button type="button" class="btn btn-sm btn-primary" id="btn-publish-local-tropes">Publish Local Edits to GitHub</button>`
                    : `<button type="button" class="btn btn-sm btn-primary" id="btn-banner-connect-gh">Connect GitHub to Publish Live</button>`
                }
              </div>
            </section>
          `
          : ''
      }

      <!-- Scope Tabs + Archetype Quick-Filter Bar -->
      <section class="panel stack" style="margin-bottom:1rem;padding:0.85rem 1rem;gap:0.7rem;" aria-label="Archetype Filters">
        <div class="row-between wrap" style="gap:0.5rem;">
          <div class="tabs" style="margin-bottom:0;border-bottom:none;" id="trope-scope-tabs">
            <button type="button" class="tab-btn${state.scope === 'all' ? ' active' : ''}" data-scope="all">
              All Tropes (${allTropes.length})
            </button>
            <button type="button" class="tab-btn${state.scope === 'player' ? ' active' : ''}" data-scope="player">
              Player Tropes (${playerCount})
            </button>
            <button type="button" class="tab-btn${state.scope === 'enemy' ? ' active' : ''}" data-scope="enemy">
              Enemy / GM Bestiary (${enemyCount})
            </button>
          </div>
          <span class="muted mono" id="trope-match-count" style="font-size:0.8rem;white-space:nowrap;"></span>
        </div>

        <div class="row wrap" style="gap:0.45rem;" id="trope-archetype-pills"></div>
      </section>

      <!-- Secondary Filter Bar -->
      <div class="filter-bar">
        <input
          id="trope-filter-search"
          class="input"
          type="search"
          placeholder="Search tropes, #tags, aspects, mechanics…"
          value="${escapeHtml(state.search)}"
        />
        <select id="trope-filter-type" class="select" aria-label="Filter by ticket type">
          <option value="All"${state.type === 'All' ? ' selected' : ''}>All Ticket Types</option>
          ${CANONICAL_TYPES.map((type) => {
            const meta = TICKET_TYPES[type];
            return `<option value="${escapeHtml(type)}"${state.type === type ? ' selected' : ''}>${escapeHtml(type)} (${escapeHtml(meta.ticket)})</option>`;
          }).join('')}
        </select>
        <select id="trope-filter-aspect" class="select" aria-label="Filter by aspect">
          <option value="All"${state.aspect === 'All' ? ' selected' : ''}>All Aspects (${aspectNames.length})</option>
          ${aspectNames
            .map(
              (asp) =>
                `<option value="${escapeHtml(asp)}"${state.aspect === asp ? ' selected' : ''}>${escapeHtml(asp)}</option>`
            )
            .join('')}
        </select>
        <select id="trope-filter-stat" class="select" aria-label="Filter by stat used">
          <option value="All"${state.statUsed === 'All' ? ' selected' : ''}>All Stats</option>
          ${STAT_OPTIONS.map(
            (st) => `<option value="${escapeHtml(st)}"${state.statUsed === st ? ' selected' : ''}>${escapeHtml(st)}</option>`
          ).join('')}
        </select>
      </div>

      <div id="tropes-content-host"></div>
    </div>
  `;

  const host = container.querySelector('#tropes-content-host');
  const pillsHost = container.querySelector('#trope-archetype-pills');
  const countEl = container.querySelector('#trope-match-count');
  const searchInput = container.querySelector('#trope-filter-search');
  const typeSelect = container.querySelector('#trope-filter-type');
  const aspectSelect = container.querySelector('#trope-filter-aspect');
  const statSelect = container.querySelector('#trope-filter-stat');

  function getScopedTropes() {
    return ctx.store.list('tropes').filter((t) => {
      const arch = normalizeArch(t.archetype);
      if (state.scope === 'player' && arch === 'Enemy') return false;
      if (state.scope === 'enemy' && arch !== 'Enemy') return false;
      return true;
    });
  }

  function renderArchetypePills() {
    const scoped = getScopedTropes();
    const counts = new Map();
    scoped.forEach((t) => {
      const a = normalizeArch(t.archetype);
      counts.set(a, (counts.get(a) || 0) + 1);
    });

    const archList = Array.from(counts.keys()).sort(compareArchetypes);
    if (state.archetype !== 'All' && !counts.has(state.archetype)) {
      state.archetype = 'All';
    }

    pillsHost.innerHTML = `
      <button
        type="button"
        class="ticket-badge ticket-neutral"
        data-arch-pill="All"
        style="cursor:pointer;${state.archetype === 'All' ? 'outline:2px solid var(--brass);outline-offset:1px;opacity:1;' : 'opacity:0.76;'}"
      >
        All (${scoped.length})
      </button>
      ${archList
        .map((arch) => {
          const active = state.archetype === arch;
          const isGeneral = arch === 'General';
          const isEnemy = arch === 'Enemy';
          const badgeCls = isEnemy ? 'ticket-action' : isGeneral ? 'ticket-rule' : 'ticket-neutral';
          return `
            <button
              type="button"
              class="ticket-badge ${badgeCls}"
              data-arch-pill="${escapeHtml(arch)}"
              style="cursor:pointer;${active ? 'outline:2px solid var(--ink-strong);outline-offset:1px;opacity:1;' : 'opacity:0.8;'}"
            >
              ${escapeHtml(archetypeDisplayLabel(arch))} (${counts.get(arch)})
            </button>
          `;
        })
        .join('')}
    `;

    pillsHost.querySelectorAll('[data-arch-pill]').forEach((pill) => {
      pill.addEventListener('click', () => {
        const val = pill.getAttribute('data-arch-pill');
        state.archetype = state.archetype === val && val !== 'All' ? 'All' : val;
        state.visibleCount = state.pageSize;
        renderArchetypePills();
        renderContent();
      });
    });
  }

  function getFilteredTropes() {
    const q = state.search.trim().replace(/^#/, '').toLowerCase();
    const list = getScopedTropes().filter((t) => {
      const arch = normalizeArch(t.archetype);
      if (state.archetype !== 'All' && arch !== state.archetype) return false;
      if (state.type !== 'All' && t.type !== state.type) return false;
      if (state.aspect !== 'All' && (t.aspect || '') !== state.aspect) return false;
      if (state.statUsed !== 'All' && (t.statUsed || 'None') !== state.statUsed) return false;
      if (q) {
        const hay = `${t.name} ${t.type} ${arch} ${t.aspect} ${t.statUsed} ${t.cost} ${t.description} ${t.flavor} ${(t.tags || []).join(' ')} ${(t.difficultyLevels || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const dir = state.sortDir === 'desc' ? -1 : 1;
    list.sort((a, b) => {
      if (state.sortBy === 'archetype') {
        const cmp = compareArchetypes(normalizeArch(a.archetype), normalizeArch(b.archetype));
        if (cmp !== 0) return cmp * dir;
        return String(a.name || '').localeCompare(String(b.name || ''));
      }
      const av = String(a[state.sortBy] || '').toLowerCase();
      const bv = String(b[state.sortBy] || '').toLowerCase();
      const cmp = av.localeCompare(bv) * dir;
      if (cmp !== 0) return cmp;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
    return list;
  }

  function renderContent() {
    const filtered = getFilteredTropes();
    countEl.textContent = `${filtered.length} of ${ctx.store.list('tropes').length}`;

    if (!filtered.length) {
      host.innerHTML = `
        <div class="empty-state">
          <h3>No Trope Tickets Found</h3>
          <p>No tickets match your current filters. Clear filters or punch a new Trope ticket.</p>
          <div class="row" style="justify-content:center;">
            <button type="button" class="btn" id="btn-clear-trope-filters">Clear Filters</button>
            <button type="button" class="btn btn-primary" id="btn-empty-new-trope">+ New Trope</button>
          </div>
        </div>
      `;
      host.querySelector('#btn-clear-trope-filters')?.addEventListener('click', () => {
        state.scope = 'all';
        state.archetype = 'All';
        state.type = 'All';
        state.aspect = 'All';
        state.statUsed = 'All';
        state.search = '';
        state.visibleCount = state.pageSize;
        searchInput.value = '';
        typeSelect.value = 'All';
        aspectSelect.value = 'All';
        statSelect.value = 'All';
        container.querySelectorAll('[data-scope]').forEach((b) => {
          b.classList.toggle('active', b.getAttribute('data-scope') === 'all');
        });
        renderArchetypePills();
        renderContent();
      });
      host.querySelector('#btn-empty-new-trope')?.addEventListener('click', () => openTropeFormModal(ctx));
      return;
    }

    if (state.viewMode === 'table') {
      const sortArrow = (col) => (state.sortBy === col ? (state.sortDir === 'asc' ? ' ▲' : ' ▼') : '');
      host.innerHTML = `
        <div class="table-wrap">
          <table class="trope-table">
            <thead>
              <tr>
                <th data-sort="archetype" style="cursor:pointer;">Archetype${sortArrow('archetype')}</th>
                <th data-sort="name" style="cursor:pointer;">Name${sortArrow('name')}</th>
                <th data-sort="aspect" style="cursor:pointer;">Aspect${sortArrow('aspect')}</th>
                <th data-sort="type" style="cursor:pointer;">Type${sortArrow('type')}</th>
                <th data-sort="statUsed" style="cursor:pointer;">Stat Used${sortArrow('statUsed')}</th>
                <th data-sort="cost" style="cursor:pointer;">Cost${sortArrow('cost')}</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${filtered
                .map((t) => {
                  const archLabel = archetypeDisplayLabel(normalizeArch(t.archetype));
                  return `
                    <tr data-row-trope="${escapeHtml(t.id)}" style="cursor:pointer;">
                      <td><strong>${escapeHtml(archLabel)}</strong></td>
                      <td class="trope-name-cell">${escapeHtml(t.name)}</td>
                      <td class="muted">${escapeHtml(t.aspect || '---')}</td>
                      <td><span class="ticket-badge ${getTicketClass(t.type)}">${escapeHtml(t.type)}</span></td>
                      <td class="mono">${escapeHtml(t.statUsed || '—')}</td>
                      <td class="muted" style="font-size:0.8rem;">${escapeHtml(t.cost || 'Passive')}</td>
                      <td>
                        <div class="row" style="gap:0.35rem;">
                          ${
                            t.mechanicTag === 'd6-stat-drop'
                              ? `<button type="button" class="btn btn-sm btn-secondary" data-trope-d6="${escapeHtml(t.id)}" title="Roll d6 Stat Drop">🎲 d6</button>`
                              : ''
                          }
                          <button type="button" class="btn btn-sm" data-trope-print="${escapeHtml(t.id)}">Print</button>
                          <button type="button" class="btn btn-sm" data-trope-edit="${escapeHtml(t.id)}">Edit</button>
                        </div>
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `;

      host.querySelectorAll('th[data-sort]').forEach((th) => {
        th.addEventListener('click', () => {
          const col = th.getAttribute('data-sort');
          if (state.sortBy === col) {
            state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
          } else {
            state.sortBy = col;
            state.sortDir = 'asc';
          }
          renderContent();
        });
      });

      host.querySelectorAll('tr[data-row-trope]').forEach((tr) => {
        tr.addEventListener('click', (e) => {
          if (e.target.closest('button')) return;
          const trope = ctx.store.get('tropes', tr.getAttribute('data-row-trope'));
          if (trope) openTropeDetailModal(ctx, trope);
        });
      });
    } else {
      const visible = filtered.slice(0, state.visibleCount);
      const remaining = filtered.length - visible.length;
      host.innerHTML = `
        <div class="grid-2">
          ${visible
            .map((t) => {
              const ticketCls = getTicketClass(t.type);
              const normArch = normalizeArch(t.archetype);
              const archLabel = archetypeDisplayLabel(normArch);
              const extraTags = (t.tags || [])
                .filter(
                  (tg) =>
                    tg &&
                    tg !== t.type &&
                    tg !== t.archetype &&
                    tg !== normArch &&
                    tg !== t.aspect &&
                    tg !== 'Player Trope' &&
                    tg !== 'Tabletop Card'
                )
                .slice(0, 4);
              return `
                <article class="cinema-card clickable ${ticketCls}" data-trope-card="${escapeHtml(t.id)}" tabindex="0" role="button" aria-label="Inspect ${escapeHtml(t.name)}">
                  <div class="cinema-card-header">
                    <h3 class="cinema-card-title">${escapeHtml(t.name)}</h3>
                    <span class="ticket-badge ${ticketCls}">${escapeHtml(t.type)}</span>
                  </div>

                  <div class="cinema-meta-grid">
                    <div class="cinema-meta-cell">
                      <span class="cinema-meta-label">ARCHETYPE</span>
                      <span class="cinema-meta-value">${escapeHtml(archLabel)}</span>
                    </div>
                    <div class="cinema-meta-cell">
                      <span class="cinema-meta-label">ASPECT</span>
                      <span class="cinema-meta-value">${escapeHtml(t.aspect || '—')}</span>
                    </div>
                    <div class="cinema-meta-cell">
                      <span class="cinema-meta-label">STAT USED</span>
                      <span class="cinema-meta-value">${escapeHtml(t.statUsed || '—')}</span>
                    </div>
                    <div class="cinema-meta-cell">
                      <span class="cinema-meta-label">COST</span>
                      <span class="cinema-meta-value">${escapeHtml(t.cost || 'Passive')}</span>
                    </div>
                  </div>

                  ${renderCardDivider()}

                  <div class="cinema-body">
                    ${renderParagraphs(t.description)}
                  </div>

                  ${renderDifficultyLevels(t.difficultyLevels)}

                  ${t.flavor ? `<div class="cinema-flavor">“${escapeHtml(t.flavor)}”</div>` : ''}

                  ${
                    extraTags.length
                      ? `<div class="row wrap" style="gap:0.35rem;">
                           ${extraTags.map((tg) => `<button type="button" class="badge ticket-neutral" data-tag-click="${escapeHtml(tg)}" style="cursor:pointer;font-size:0.68rem;">#${escapeHtml(tg)}</button>`).join('')}
                         </div>`
                      : ''
                  }

                  <div class="row-between wrap" style="padding-top:0.65rem;border-top:1px solid var(--border);gap:0.45rem;">
                    <div class="row wrap" style="gap:0.4rem;">
                      <button type="button" class="btn btn-sm" data-trope-print="${escapeHtml(t.id)}">
                        Print Card
                      </button>
                      <button type="button" class="btn btn-sm" data-trope-edit="${escapeHtml(t.id)}">
                        Edit
                      </button>
                    </div>
                    ${
                      t.mechanicTag === 'd6-stat-drop'
                        ? `<button type="button" class="btn btn-sm btn-primary" data-trope-d6="${escapeHtml(t.id)}">🎲 Roll d6 Stat Drop</button>`
                        : ''
                    }
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
        ${
          remaining > 0
            ? `<div class="row" style="justify-content:center;gap:0.65rem;margin-top:1.25rem;">
                 <button type="button" class="btn btn-secondary" id="btn-load-more-tropes">
                   Load ${Math.min(state.pageSize, remaining)} More (${remaining} remaining)
                 </button>
                 <button type="button" class="btn btn-ghost" id="btn-show-all-tropes">
                   Show All ${filtered.length}
                 </button>
               </div>`
            : ''
        }
      `;

      host.querySelector('#btn-load-more-tropes')?.addEventListener('click', () => {
        state.visibleCount += state.pageSize;
        renderContent();
      });
      host.querySelector('#btn-show-all-tropes')?.addEventListener('click', () => {
        state.visibleCount = filtered.length;
        renderContent();
      });
      host.querySelectorAll('[data-tag-click]').forEach((tagBtn) => {
        tagBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const tg = tagBtn.getAttribute('data-tag-click');
          state.search = tg;
          state.visibleCount = state.pageSize;
          searchInput.value = tg;
          renderContent();
        });
      });

      host.querySelectorAll('[data-trope-card]').forEach((card) => {
        const openCard = () => {
          const trope = ctx.store.get('tropes', card.getAttribute('data-trope-card'));
          if (trope) openTropeDetailModal(ctx, trope);
        };
        card.addEventListener('click', (e) => {
          if (e.target.closest('button, a')) return;
          openCard();
        });
        card.addEventListener('keydown', (e) => {
          if (e.target !== card) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openCard();
          }
        });
      });
    }

    host.querySelectorAll('[data-trope-print]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const trope = ctx.store.get('tropes', btn.getAttribute('data-trope-print'));
        if (trope) ctx.printHtml(buildPrintableTropeHtml([trope]));
      });
    });

    host.querySelectorAll('[data-trope-edit]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const trope = ctx.store.get('tropes', btn.getAttribute('data-trope-edit'));
        if (trope) openTropeFormModal(ctx, trope);
      });
    });

    host.querySelectorAll('[data-trope-d6]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const trope = ctx.store.get('tropes', btn.getAttribute('data-trope-d6'));
        if (trope) {
          ctx.openDiceRoll({ kind: 'd6', label: `${trope.name} — Stat Drop` });
        }
      });
    });
  }

  renderArchetypePills();
  renderContent();

  // Wire view toggle tabs
  container.querySelectorAll('[data-view-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-view-mode');
      if (mode && mode !== state.viewMode) {
        state.viewMode = mode;
        container.querySelectorAll('[data-view-mode]').forEach((b) => {
          b.classList.toggle('active', b.getAttribute('data-view-mode') === state.viewMode);
        });
        renderContent();
      }
    });
  });

  // Wire scope tabs (All / Player / Enemy)
  container.querySelectorAll('[data-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.scope = btn.getAttribute('data-scope') || 'all';
      state.visibleCount = state.pageSize;
      container.querySelectorAll('[data-scope]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-scope') === state.scope);
      });
      renderArchetypePills();
      renderContent();
    });
  });

  // Wire filter bar controls
  searchInput.addEventListener('input', () => {
    state.search = searchInput.value;
    state.visibleCount = state.pageSize;
    renderContent();
  });
  typeSelect.addEventListener('change', () => {
    state.type = typeSelect.value;
    state.visibleCount = state.pageSize;
    renderContent();
  });
  aspectSelect.addEventListener('change', () => {
    state.aspect = aspectSelect.value;
    state.visibleCount = state.pageSize;
    renderContent();
  });
  statSelect.addEventListener('change', () => {
    state.statUsed = statSelect.value;
    state.visibleCount = state.pageSize;
    renderContent();
  });

  container.querySelector('#btn-new-trope')?.addEventListener('click', () => openTropeFormModal(ctx));

  container.querySelector('#btn-gh-sync-setup')?.addEventListener('click', () => {
    openGitHubSyncModal(ctx);
  });

  container.querySelector('#btn-banner-connect-gh')?.addEventListener('click', () => {
    openGitHubSyncModal(ctx);
  });

  container.querySelector('#btn-sync-live-tropes')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = 'Syncing…';
    try {
      const res = await ctx.store.syncCollectionFromGitHub('tropes');
      if (res.preservedLocalEdits) {
        ctx.toast(
          'Pulled live baseline from GitHub, keeping your unpublished local edits intact.',
          'info'
        );
      } else if (res.changed) {
        ctx.toast(`Synced live deck (${res.count} tropes) from GitHub!`, 'success');
      } else {
        ctx.toast(`Deck is already up to date (${res.count} tropes).`, 'info');
      }
      ctx.rerender();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = '↻ Sync Live';
      ctx.toast(`Live sync failed: ${err.message}`, 'error');
    }
  });

  container.querySelector('#btn-publish-local-tropes')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = 'Publishing…';
    try {
      await ctx.store.publishCollectionToGitHub('tropes', {
        message: 'Publish trope deck updates via Carousel Compendium',
      });
      ctx.toast('Published local trope edits live to GitHub!', 'success');
      ctx.rerender();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Publish Local Edits to GitHub';
      ctx.toast(`GitHub publish failed: ${err.message}`, 'error');
    }
  });

  // Auto-open Detail Modal if navigated directly to #/tropes/<id>
  if (params?.id) {
    const match = ctx.store.get('tropes', params.id);
    if (match) {
      openTropeDetailModal(ctx, match);
    }
  }
}
