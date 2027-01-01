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

function openTropeFormModal(ctx, existing = null) {
  const isEdit = Boolean(existing);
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

  const curMechanic = existing?.mechanicTag || '';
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
          <input id="trope-name" class="input" type="text" required placeholder="e.g., Right Tool for the Job" value="${escapeHtml(existing?.name || '')}" />
        </div>

        <div class="field">
          <label class="field-label" for="trope-archetype">Archetype</label>
          <input
            id="trope-archetype"
            class="input"
            type="text"
            list="trope-archetype-datalist"
            placeholder="Archetype name or General"
            value="${escapeHtml(normalizeArch(existing?.archetype || 'General'))}"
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
              return `<option value="${escapeHtml(type)}"${(existing?.type || 'Insight') === type ? ' selected' : ''}>${escapeHtml(type)} (${escapeHtml(info.ticket)})</option>`;
            }).join('')}
          </select>
        </div>

        <div class="field">
          <label class="field-label" for="trope-aspect">Aspect Prerequisite (optional)</label>
          <input id="trope-aspect" class="input" type="text" placeholder="e.g., Researcher, Craven (leave blank for ---)" value="${escapeHtml(existing?.aspect || '')}" />
        </div>

        <div class="field">
          <label class="field-label" for="trope-stat">Stat Used</label>
          <select id="trope-stat" class="select">
            ${STAT_OPTIONS.map(
              (s) => `<option value="${escapeHtml(s)}"${(existing?.statUsed || 'Savvy') === s ? ' selected' : ''}>${escapeHtml(s)}</option>`
            ).join('')}
          </select>
        </div>

        <div class="field">
          <label class="field-label" for="trope-cost">Cost (optional)</label>
          <input id="trope-cost" class="input" type="text" placeholder="e.g., 1 Narrative Momentum (blank = Passive)" value="${escapeHtml(existing?.cost || '')}" />
        </div>

        <div class="field">
          <label class="field-label" for="trope-source">Source</label>
          <input id="trope-source" class="input" type="text" placeholder="e.g., Tabletop Card, Homebrew" value="${escapeHtml(existing?.source || 'Homebrew')}" />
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
          <input id="trope-tags" class="input" type="text" placeholder="e.g., Film Buff, Filmmaker, Rescue, Yellow Ticket" value="${escapeHtml((existing?.tags || []).join(', '))}" />
        </div>

        <div class="field span-2">
          <label class="field-label" for="trope-description">Description</label>
          <textarea id="trope-description" class="textarea" rows="5" required placeholder="Card effect text. Separate paragraphs with a blank line.">${escapeHtml(existing?.description || '')}</textarea>
        </div>

        <div class="field span-2">
          <label class="field-label" for="trope-flavor">Flavor Quote (optional)</label>
          <input id="trope-flavor" class="input" type="text" placeholder="Italicized quote at the bottom of the ticket" value="${escapeHtml(existing?.flavor || '')}" />
        </div>

        <div class="field span-2">
          <label class="field-label" for="trope-levels">Difficulty Levels (optional, one per line)</label>
          <textarea id="trope-levels" class="textarea" rows="4" placeholder="Optional tiered list (e.g., Omen Dread Ladder for I Don't Like It Here...)">${escapeHtml((existing?.difficultyLevels || []).join('\n'))}</textarea>
        </div>
      </div>
    </form>
    <div class="modal-footer">
      <button type="button" class="btn btn-ghost" data-close-modal>Cancel</button>
      <button type="submit" form="trope-form" class="btn btn-primary">${isEdit ? 'Save Trope' : 'Create Trope'}</button>
    </div>
  `;

  ctx.openModal(modalHtml, {
    wide: true,
    onMount(modalEl, close) {
      const form = modalEl.querySelector('#trope-form');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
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

        let id = existing?.id;
        if (!id) {
          const baseId = slugify(name);
          id = baseId;
          let suffix = 2;
          while (ctx.store.get('tropes', id)) {
            id = `${baseId}-${suffix++}`;
          }
        }

        const cleanExisting = existing ? { ...existing } : {};
        delete cleanExisting.status;

        const saved = ctx.store.upsert('tropes', {
          ...cleanExisting,
          id,
          name,
          type: modalEl.querySelector('#trope-type').value,
          archetype: normalizeArch(modalEl.querySelector('#trope-archetype').value),
          aspect: modalEl.querySelector('#trope-aspect').value.trim(),
          statUsed: modalEl.querySelector('#trope-stat').value,
          cost: modalEl.querySelector('#trope-cost').value.trim(),
          source: modalEl.querySelector('#trope-source').value.trim(),
          tags,
          mechanicTag: modalEl.querySelector('#trope-mechanic').value,
          description,
          flavor: modalEl.querySelector('#trope-flavor').value.trim(),
          difficultyLevels,
        });

        close();
        clearTropeRouteId();
        ctx.toast(isEdit ? `Updated “${saved.name}”.` : `Created “${saved.name}”.`, 'success');
        ctx.rerender();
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
          ${renderTicketOrnament()}
          <h3 class="cinema-card-title">${escapeHtml(trope.name)}</h3>
          ${renderTicketOrnament()}
        </div>

        <div class="cinema-meta-grid">
          <div class="cinema-meta-cell">
            <span class="cinema-meta-label">TYPE</span>
            <span class="cinema-meta-value">${escapeHtml(trope.type || '—')}</span>
          </div>
          <div class="cinema-meta-cell">
            <span class="cinema-meta-label">ARCHETYPE</span>
            <span class="cinema-meta-value">${escapeHtml(archLabel)}</span>
          </div>
          <div class="cinema-meta-cell">
            <span class="cinema-meta-label">ASPECT</span>
            <span class="cinema-meta-value">${escapeHtml(trope.aspect || '---')}</span>
          </div>
          <div class="cinema-meta-cell">
            <span class="cinema-meta-label">STAT USED</span>
            <span class="cinema-meta-value">${escapeHtml(trope.statUsed || '—')}</span>
          </div>
        </div>

        ${renderCardDivider()}

        <div class="row wrap" style="gap:0.4rem;">
          <span class="ticket-badge ${ticketCls}">${escapeHtml(trope.type)}</span>
          ${trope.cost ? `<span class="badge ticket-neutral">Cost: ${escapeHtml(trope.cost)}</span>` : `<span class="badge">Passive / No Cost</span>`}
          ${trope.source ? `<span class="badge">${escapeHtml(trope.source)}</span>` : ''}
        </div>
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
        const copyName = `${trope.name} (Copy)`;
        let newId = slugify(copyName);
        let n = 2;
        while (ctx.store.get('tropes', newId)) {
          newId = `${slugify(copyName)}-${n++}`;
        }
        const clone = structuredClone(trope);
        delete clone.status;
        const copy = ctx.store.upsert('tropes', {
          ...clone,
          id: newId,
          name: copyName,
          source: 'Homebrew',
        });
        ctx.toast(`Duplicated as “${copy.name}”.`, 'success');
        openTropeFormModal(ctx, copy);
      });

      modalEl.querySelector('#btn-trope-delete')?.addEventListener('click', () => {
        if (!window.confirm(`Delete trope “${trope.name}”?`)) return;
        ctx.store.remove('tropes', trope.id);
        close();
        clearTropeRouteId();
        ctx.toast(`Deleted “${trope.name}”.`, 'info');
        ctx.rerender();
      });
    },
  });
}

export function render(container, ctx, params) {
  const allTropes = ctx.store.list('tropes');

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
          <button type="button" class="btn btn-primary" id="btn-new-trope">+ New Trope</button>
        </div>
      </header>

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
                <article class="cinema-card ${ticketCls}">
                  <div class="cinema-card-header">
                    ${renderTicketOrnament()}
                    <h3 class="cinema-card-title">${escapeHtml(t.name)}</h3>
                    ${renderTicketOrnament()}
                  </div>

                  <div class="cinema-meta-grid">
                    <div class="cinema-meta-cell">
                      <span class="cinema-meta-label">TYPE</span>
                      <span class="cinema-meta-value">${escapeHtml(t.type || '—')}</span>
                    </div>
                    <div class="cinema-meta-cell">
                      <span class="cinema-meta-label">ARCHETYPE</span>
                      <span class="cinema-meta-value">${escapeHtml(archLabel)}</span>
                    </div>
                    <div class="cinema-meta-cell">
                      <span class="cinema-meta-label">ASPECT</span>
                      <span class="cinema-meta-value">${escapeHtml(t.aspect || '---')}</span>
                    </div>
                    <div class="cinema-meta-cell">
                      <span class="cinema-meta-label">STAT USED</span>
                      <span class="cinema-meta-value">${escapeHtml(t.statUsed || '—')}</span>
                    </div>
                  </div>

                  ${renderCardDivider()}

                  <div class="row wrap" style="gap:0.35rem;">
                    <span class="ticket-badge ${ticketCls}">${escapeHtml(t.type)}</span>
                    ${t.cost ? `<span class="badge ticket-neutral">Cost: ${escapeHtml(t.cost)}</span>` : ''}
                    ${extraTags.map((tg) => `<button type="button" class="badge ticket-neutral" data-tag-click="${escapeHtml(tg)}" style="cursor:pointer;font-size:0.68rem;">#${escapeHtml(tg)}</button>`).join('')}
                  </div>

                  <div class="cinema-body">
                    ${renderParagraphs(t.description)}
                  </div>

                  ${renderDifficultyLevels(t.difficultyLevels)}

                  ${t.flavor ? `<div class="cinema-flavor">“${escapeHtml(t.flavor)}”</div>` : ''}

                  <div class="row-between wrap" style="padding-top:0.65rem;border-top:1px solid var(--border);gap:0.45rem;">
                    <div class="row wrap" style="gap:0.4rem;">
                      <button type="button" class="btn btn-sm btn-secondary" data-trope-inspect="${escapeHtml(t.id)}">
                        Inspect
                      </button>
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
        tagBtn.addEventListener('click', () => {
          const tg = tagBtn.getAttribute('data-tag-click');
          state.search = tg;
          state.visibleCount = state.pageSize;
          searchInput.value = tg;
          renderContent();
        });
      });
    }

    host.querySelectorAll('[data-trope-inspect]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const trope = ctx.store.get('tropes', btn.getAttribute('data-trope-inspect'));
        if (trope) openTropeDetailModal(ctx, trope);
      });
    });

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

  // Auto-open Detail Modal if navigated directly to #/tropes/<id>
  if (params?.id) {
    const match = ctx.store.get('tropes', params.id);
    if (match) {
      openTropeDetailModal(ctx, match);
    }
  }
}
