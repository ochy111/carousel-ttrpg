/**
 * Archetypes Directory & Vintage Cinema Card Viewer + CRUD.
 */
import {
  STATS,
  escapeHtml,
  slugify,
  computePlotArmor,
  getTicketClass,
  renderTicketOrnament,
  renderCardDivider,
} from '../utils.js';

const filterState = {
  search: '',
  category: 'All',
  status: 'All',
};

function getStatusMeta(status) {
  switch (status) {
    case 'confirmed':
      return { label: 'Confirmed Card', cls: 'badge-confirmed' };
    case 'reference':
      return { label: 'Novel Reference', cls: 'badge-reference' };
    default:
      return { label: 'Draft', cls: 'badge-draft' };
  }
}

function renderParagraphs(text, maxParagraphs = 0) {
  if (!text) return '';
  const parts = String(text)
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const shown = maxParagraphs > 0 ? parts.slice(0, maxParagraphs) : parts;
  return shown.map((p) => `<p>${escapeHtml(p)}</p>`).join('');
}

function renderStatBars(stats = {}) {
  return STATS.map((s) => {
    const val = Number(stats[s.key]) || 0;
    const pct = Math.max(0, Math.min(100, Math.round((val / 6) * 100)));
    return `
      <div class="stat-bar-row" title="${escapeHtml(s.description)}">
        <span class="stat-bar-label">${s.label}</span>
        <div class="stat-bar-track">
          <div class="stat-bar-fill" style="width:${pct}%"></div>
        </div>
        <span class="stat-bar-val">${val}</span>
      </div>
    `;
  }).join('');
}

function getLinkedTropes(store, archetype) {
  const shortNorm = String(archetype.shortName || '').trim().toLowerCase();
  const fullNorm = String(archetype.name || '').trim().toLowerCase();
  return store.list('tropes').filter((t) => {
    const tArch = String(t.archetype || '').trim().toLowerCase();
    return tArch && (tArch === shortNorm || tArch === fullNorm);
  });
}

function clearArchetypeRouteId() {
  if (window.location.hash.startsWith('#/archetypes/')) {
    window.history.replaceState(null, '', '#/archetypes');
  }
}

function openArchetypeFormModal(ctx, existing = null) {
  const isEdit = Boolean(existing);
  const initStats = {
    mettle: Number(existing?.stats?.mettle ?? 2),
    moxie: Number(existing?.stats?.moxie ?? 2),
    hustle: Number(existing?.stats?.hustle ?? 2),
    savvy: Number(existing?.stats?.savvy ?? 3),
    grit: Number(existing?.stats?.grit ?? 2),
  };
  const initPlotArmor = computePlotArmor(initStats);
  const categories = ['Major', 'Minor', 'Specialist', 'Homebrew'];
  if (existing?.category && !categories.includes(existing.category)) {
    categories.push(existing.category);
  }

  const modalHtml = `
    <div class="modal-header">
      <h2 class="serif">${isEdit ? `Edit ${escapeHtml(existing.name)}` : 'New Archetype'}</h2>
      <button type="button" class="btn btn-icon btn-ghost" data-close-modal aria-label="Close modal">✕</button>
    </div>
    <form id="archetype-form" class="modal-body stack">
      <div class="form-grid">
        <div class="field">
          <label class="field-label" for="arch-name">Archetype Name</label>
          <input id="arch-name" class="input" type="text" required placeholder="e.g., The Scholar" value="${escapeHtml(existing?.name || '')}" />
        </div>

        <div class="field">
          <label class="field-label" for="arch-short">Short Name</label>
          <input id="arch-short" class="input" type="text" required placeholder="e.g., Scholar" value="${escapeHtml(existing?.shortName || '')}" />
        </div>

        <div class="field">
          <label class="field-label" for="arch-category">Category</label>
          <select id="arch-category" class="select">
            ${categories
              .map(
                (cat) =>
                  `<option value="${escapeHtml(cat)}"${(existing?.category || 'Homebrew') === cat ? ' selected' : ''}>${escapeHtml(cat)}</option>`
              )
              .join('')}
          </select>
        </div>

        <div class="field">
          <label class="field-label" for="arch-status">Status</label>
          <select id="arch-status" class="select">
            <option value="confirmed"${existing?.status === 'confirmed' ? ' selected' : ''}>Confirmed Tabletop Card</option>
            <option value="reference"${existing?.status === 'reference' ? ' selected' : ''}>Novel Reference</option>
            <option value="draft"${!existing || existing.status === 'draft' ? ' selected' : ''}>Draft / Homebrew</option>
          </select>
        </div>

        <div class="field span-2">
          <label class="field-label" for="arch-source">Source</label>
          <input id="arch-source" class="input" type="text" placeholder="e.g., Tabletop Card, Novel Reference, Homebrew" value="${escapeHtml(existing?.source || 'Homebrew')}" />
        </div>

        <div class="field span-2">
          <label class="field-label" for="arch-tagline">Tagline / Card Quote</label>
          <input id="arch-tagline" class="input" type="text" placeholder="Italicized hook shown at the bottom of the card" value="${escapeHtml(existing?.tagline || '')}" />
        </div>

        <div class="field span-2">
          <label class="field-label" for="arch-description">Description</label>
          <textarea id="arch-description" class="textarea" rows="5" placeholder="Describe the archetype's role, strengths, and horror movie identity...">${escapeHtml(existing?.description || '')}</textarea>
        </div>
      </div>

      <!-- Starting Stats with Live Plot Armor -->
      <div class="panel stack-sm">
        <div class="row-between wrap">
          <span class="field-label">Starting Stats</span>
          <span class="plot-armor-badge" id="arch-plot-armor-live">Plot Armor: ${initPlotArmor}</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:0.6rem;">
          ${STATS.map(
            (s) => `
              <div class="field">
                <label class="field-label" for="arch-stat-${s.key}" title="${escapeHtml(s.description)}">${s.label}</label>
                <input
                  id="arch-stat-${s.key}"
                  class="input mono"
                  type="number"
                  min="0"
                  max="10"
                  step="1"
                  data-stat-input="${s.key}"
                  value="${initStats[s.key]}"
                />
              </div>
            `
          ).join('')}
        </div>
        <span class="field-hint">Most confirmed starting Archetypes sum to Plot Armor 11.</span>
      </div>

      <div class="form-grid">
        <div class="field span-2">
          <label class="field-label" for="arch-aspects">Canonical Aspects (comma-separated)</label>
          <input id="arch-aspects" class="input" type="text" placeholder="e.g., Researcher, Strategist, Skeptic" value="${escapeHtml((existing?.aspects || []).join(', '))}" />
        </div>

        <div class="field span-2">
          <label class="field-label" for="arch-notes">GM / Homebrew Notes</label>
          <textarea id="arch-notes" class="textarea" rows="3" placeholder="Tuning notes, balance ideas, or novel references...">${escapeHtml(existing?.notes || '')}</textarea>
        </div>
      </div>
    </form>
    <div class="modal-footer">
      <button type="button" class="btn btn-ghost" data-close-modal>Cancel</button>
      <button type="submit" form="archetype-form" class="btn btn-primary">${isEdit ? 'Save Archetype' : 'Create Archetype'}</button>
    </div>
  `;

  ctx.openModal(modalHtml, {
    wide: true,
    onMount(modalEl, close) {
      const form = modalEl.querySelector('#archetype-form');
      const nameInput = modalEl.querySelector('#arch-name');
      const shortInput = modalEl.querySelector('#arch-short');
      const paBadge = modalEl.querySelector('#arch-plot-armor-live');
      const statInputs = modalEl.querySelectorAll('[data-stat-input]');

      let shortManuallyEdited = Boolean(existing?.shortName);
      shortInput.addEventListener('input', () => {
        shortManuallyEdited = true;
      });
      nameInput.addEventListener('input', () => {
        if (!shortManuallyEdited) {
          shortInput.value = nameInput.value.replace(/^the\s+/i, '').trim();
        }
      });

      const readStats = () => {
        const stats = {};
        statInputs.forEach((inp) => {
          stats[inp.dataset.statInput] = Math.max(0, Number(inp.value) || 0);
        });
        return stats;
      };

      statInputs.forEach((inp) => {
        inp.addEventListener('input', () => {
          paBadge.textContent = `Plot Armor: ${computePlotArmor(readStats())}`;
        });
      });

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = nameInput.value.trim();
        if (!name) {
          ctx.toast('Archetype name is required.', 'error');
          return;
        }
        const shortName = shortInput.value.trim() || name.replace(/^the\s+/i, '').trim() || name;
        const stats = readStats();
        const plotArmor = computePlotArmor(stats);
        const aspects = modalEl
          .querySelector('#arch-aspects')
          .value.split(',')
          .map((s) => s.trim())
          .filter(Boolean);

        let id = existing?.id;
        if (!id) {
          const baseId = slugify(shortName || name);
          id = baseId;
          let suffix = 2;
          while (ctx.store.get('archetypes', id)) {
            id = `${baseId}-${suffix++}`;
          }
        }

        const saved = ctx.store.upsert('archetypes', {
          ...(existing || {}),
          id,
          name,
          shortName,
          category: modalEl.querySelector('#arch-category').value,
          status: modalEl.querySelector('#arch-status').value,
          source: modalEl.querySelector('#arch-source').value.trim(),
          tagline: modalEl.querySelector('#arch-tagline').value.trim(),
          description: modalEl.querySelector('#arch-description').value.trim(),
          stats,
          plotArmor,
          aspects,
          notes: modalEl.querySelector('#arch-notes').value.trim(),
        });

        close();
        clearArchetypeRouteId();
        ctx.toast(isEdit ? `Updated ${saved.name}.` : `Created ${saved.name}.`, 'success');
        ctx.rerender();
      });
    },
  });
}

function openArchetypeDetailModal(ctx, archetype) {
  const plotArmor = computePlotArmor(archetype.stats);
  const statusMeta = getStatusMeta(archetype.status);
  const linkedTropes = getLinkedTropes(ctx.store, archetype);

  const modalHtml = `
    <div class="modal-header">
      <div class="row wrap" style="gap:0.5rem;">
        <h2 class="serif">${escapeHtml(archetype.name)}</h2>
        <span class="badge ${statusMeta.cls}">${statusMeta.label}</span>
        <span class="badge">${escapeHtml(archetype.category || 'Archetype')}</span>
      </div>
      <button type="button" class="btn btn-icon btn-ghost" data-close-modal aria-label="Close modal">✕</button>
    </div>

    <div class="modal-body stack">
      <div class="cinema-card">
        <div class="cinema-card-header">
          ${renderTicketOrnament()}
          <h3 class="cinema-card-title">${escapeHtml(archetype.name)}</h3>
          ${renderTicketOrnament()}
        </div>

        <div class="cinema-meta-grid">
          <div class="cinema-meta-cell">
            <span class="cinema-meta-label">TYPE</span>
            <span class="cinema-meta-value">—</span>
          </div>
          <div class="cinema-meta-cell">
            <span class="cinema-meta-label">ARCHETYPE</span>
            <span class="cinema-meta-value">${escapeHtml(archetype.shortName || archetype.name)}</span>
          </div>
          <div class="cinema-meta-cell">
            <span class="cinema-meta-label">ASPECT</span>
            <span class="cinema-meta-value">—</span>
          </div>
          <div class="cinema-meta-cell">
            <span class="cinema-meta-label">PLOT ARMOR</span>
            <span class="cinema-meta-value">${plotArmor}</span>
          </div>
        </div>

        ${renderCardDivider()}

        <div class="cinema-body">
          ${renderParagraphs(archetype.description)}
        </div>

        <div class="stack-sm" style="margin-top:0.35rem;">
          ${renderStatBars(archetype.stats)}
        </div>

        ${
          archetype.aspects?.length
            ? `
              <div class="row wrap" style="gap:0.4rem;margin-top:0.3rem;">
                <span class="field-label" style="margin-right:0.25rem;">Aspects:</span>
                ${archetype.aspects.map((asp) => `<span class="badge badge-reference">${escapeHtml(asp)}</span>`).join('')}
              </div>
            `
            : ''
        }

        ${archetype.tagline ? `<div class="cinema-flavor">“${escapeHtml(archetype.tagline)}”</div>` : ''}
      </div>

      ${
        archetype.source || archetype.notes
          ? `
            <div class="panel stack-sm">
              <div class="row-between wrap">
                <span class="field-label">GM &amp; Homebrew Notes</span>
                ${archetype.source ? `<span class="badge">${escapeHtml(archetype.source)}</span>` : ''}
              </div>
              <p style="font-size:0.87rem;color:var(--muted);">
                ${escapeHtml(archetype.notes || 'No extra notes recorded yet.')}
              </p>
            </div>
          `
          : ''
      }

      <div class="panel stack-sm">
        <div class="row-between wrap">
          <span class="field-label">Linked Tropes (${linkedTropes.length})</span>
          <span class="muted" style="font-size:0.78rem;">Click any ticket to inspect in The Ticket Booth</span>
        </div>
        ${
          linkedTropes.length
            ? `
              <div class="stack-sm">
                ${linkedTropes
                  .map(
                    (t) => `
                      <button
                        type="button"
                        class="search-result-item"
                        data-open-trope="${escapeHtml(t.id)}"
                        style="border:1px solid var(--border);background:var(--bg-elevated);"
                      >
                        <div>
                          <div class="serif" style="font-size:1.05rem;font-weight:700;color:var(--ink-strong);">${escapeHtml(t.name)}</div>
                          <div class="muted" style="font-size:0.78rem;">
                            ${t.aspect ? `Aspect: ${escapeHtml(t.aspect)} · ` : ''}Stat: ${escapeHtml(t.statUsed || '—')}${t.cost ? ` · Cost: ${escapeHtml(t.cost)}` : ''}
                          </div>
                        </div>
                        <span class="ticket-badge ${getTicketClass(t.type)}">${escapeHtml(t.type)}</span>
                      </button>
                    `
                  )
                  .join('')}
              </div>
            `
            : `<p class="muted" style="font-size:0.84rem;">No archetype-specific tropes linked yet. You can create one in the Tropes view!</p>`
        }
      </div>
    </div>

    <div class="modal-footer" style="justify-content:space-between;flex-wrap:wrap;">
      <div class="row wrap">
        <button type="button" class="btn btn-sm btn-danger" id="btn-arch-delete">Delete</button>
        <button type="button" class="btn btn-sm" id="btn-arch-duplicate">Duplicate</button>
      </div>
      <div class="row wrap">
        <button type="button" class="btn btn-secondary" id="btn-arch-edit">Edit</button>
        <button type="button" class="btn btn-primary" id="btn-arch-create-char">Create Character with this Archetype</button>
      </div>
    </div>
  `;

  ctx.openModal(modalHtml, {
    wide: true,
    onMount(modalEl, close) {
      modalEl.querySelectorAll('[data-close-modal]').forEach((b) => {
        b.addEventListener('click', clearArchetypeRouteId);
      });

      modalEl.querySelectorAll('[data-open-trope]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tropeId = btn.getAttribute('data-open-trope');
          close();
          ctx.navigate(`/tropes/${encodeURIComponent(tropeId)}`);
        });
      });

      modalEl.querySelector('#btn-arch-create-char')?.addEventListener('click', () => {
        close();
        ctx.navigate(`/builder?archetype=${encodeURIComponent(archetype.id)}`);
      });

      modalEl.querySelector('#btn-arch-edit')?.addEventListener('click', () => {
        openArchetypeFormModal(ctx, archetype);
      });

      modalEl.querySelector('#btn-arch-duplicate')?.addEventListener('click', () => {
        const copyName = `${archetype.name} (Copy)`;
        const copyShort = `${archetype.shortName || archetype.name} Copy`;
        let newId = slugify(copyShort);
        let n = 2;
        while (ctx.store.get('archetypes', newId)) {
          newId = `${slugify(copyShort)}-${n++}`;
        }
        const copy = ctx.store.upsert('archetypes', {
          ...structuredClone(archetype),
          id: newId,
          name: copyName,
          shortName: copyShort,
          status: 'draft',
          source: 'Duplicated Draft',
        });
        ctx.toast(`Duplicated as “${copy.name}”.`, 'success');
        openArchetypeFormModal(ctx, copy);
      });

      modalEl.querySelector('#btn-arch-delete')?.addEventListener('click', () => {
        if (!window.confirm(`Delete archetype “${archetype.name}”?`)) return;
        ctx.store.remove('archetypes', archetype.id);
        close();
        clearArchetypeRouteId();
        ctx.toast(`Deleted ${archetype.name}.`, 'info');
        ctx.rerender();
      });
    },
  });
}

export function render(container, ctx, params) {
  const allArchetypes = ctx.store.list('archetypes');
  const dynamicCategories = Array.from(
    new Set(['Major', 'Minor', 'Specialist', 'Homebrew', ...allArchetypes.map((a) => a.category).filter(Boolean)])
  );

  container.innerHTML = `
    <div class="container">
      <header class="page-header">
        <div>
          <h1 class="page-title">Archetypes</h1>
          <p class="page-subtitle">
            Every player cast in Carousel inherits an Archetype—defining starting stats, Plot Armor, and signature Aspects.
          </p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" id="btn-new-archetype">+ New Archetype</button>
        </div>
      </header>

      <div class="filter-bar">
        <input
          id="arch-filter-search"
          class="input"
          type="search"
          placeholder="Search archetypes, aspects, taglines…"
          value="${escapeHtml(filterState.search)}"
        />
        <select id="arch-filter-category" class="select" aria-label="Filter by category">
          <option value="All"${filterState.category === 'All' ? ' selected' : ''}>All Categories</option>
          ${dynamicCategories
            .map(
              (cat) =>
                `<option value="${escapeHtml(cat)}"${filterState.category === cat ? ' selected' : ''}>${escapeHtml(cat)}</option>`
            )
            .join('')}
        </select>
        <select id="arch-filter-status" class="select" aria-label="Filter by status">
          <option value="All"${filterState.status === 'All' ? ' selected' : ''}>All Statuses</option>
          <option value="confirmed"${filterState.status === 'confirmed' ? ' selected' : ''}>Confirmed Tabletop</option>
          <option value="reference"${filterState.status === 'reference' ? ' selected' : ''}>Novel Reference</option>
          <option value="draft"${filterState.status === 'draft' ? ' selected' : ''}>Draft</option>
        </select>
        <span class="muted mono" id="arch-match-count" style="font-size:0.78rem;white-space:nowrap;"></span>
      </div>

      <div id="archetypes-grid-host"></div>
    </div>
  `;

  const gridHost = container.querySelector('#archetypes-grid-host');
  const countEl = container.querySelector('#arch-match-count');
  const searchInput = container.querySelector('#arch-filter-search');
  const catSelect = container.querySelector('#arch-filter-category');
  const statusSelect = container.querySelector('#arch-filter-status');

  function renderCards() {
    const q = filterState.search.trim().toLowerCase();
    const filtered = ctx.store.list('archetypes').filter((a) => {
      if (filterState.category !== 'All' && a.category !== filterState.category) return false;
      if (filterState.status !== 'All' && a.status !== filterState.status) return false;
      if (q) {
        const hay = `${a.name} ${a.shortName} ${a.category} ${a.source} ${a.tagline} ${a.description} ${(a.aspects || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    countEl.textContent = `${filtered.length} of ${allArchetypes.length}`;

    if (!filtered.length) {
      gridHost.innerHTML = `
        <div class="empty-state">
          <h3>No Archetypes Match Your Filters</h3>
          <p>Try widening your search or create a custom homebrew Archetype for your table.</p>
          <div class="row" style="justify-content:center;">
            <button type="button" class="btn" id="btn-clear-arch-filters">Clear Filters</button>
            <button type="button" class="btn btn-primary" id="btn-empty-new-arch">+ New Archetype</button>
          </div>
        </div>
      `;
      gridHost.querySelector('#btn-clear-arch-filters')?.addEventListener('click', () => {
        filterState.search = '';
        filterState.category = 'All';
        filterState.status = 'All';
        searchInput.value = '';
        catSelect.value = 'All';
        statusSelect.value = 'All';
        renderCards();
      });
      gridHost.querySelector('#btn-empty-new-arch')?.addEventListener('click', () => openArchetypeFormModal(ctx));
      return;
    }

    gridHost.innerHTML = `
      <div class="grid-2">
        ${filtered
          .map((a) => {
            const plotArmor = computePlotArmor(a.stats);
            const statusMeta = getStatusMeta(a.status);
            const linkedCount = getLinkedTropes(ctx.store, a).length;
            return `
              <article class="cinema-card" data-arch-card="${escapeHtml(a.id)}">
                <div class="cinema-card-header">
                  ${renderTicketOrnament()}
                  <h3 class="cinema-card-title">${escapeHtml(a.name)}</h3>
                  ${renderTicketOrnament()}
                </div>

                <div class="cinema-meta-grid">
                  <div class="cinema-meta-cell">
                    <span class="cinema-meta-label">TYPE</span>
                    <span class="cinema-meta-value">—</span>
                  </div>
                  <div class="cinema-meta-cell">
                    <span class="cinema-meta-label">ARCHETYPE</span>
                    <span class="cinema-meta-value">${escapeHtml(a.shortName || a.name)}</span>
                  </div>
                  <div class="cinema-meta-cell">
                    <span class="cinema-meta-label">ASPECT</span>
                    <span class="cinema-meta-value">—</span>
                  </div>
                  <div class="cinema-meta-cell">
                    <span class="cinema-meta-label">PLOT ARMOR</span>
                    <span class="cinema-meta-value">${plotArmor}</span>
                  </div>
                </div>

                ${renderCardDivider()}

                <div class="row wrap" style="gap:0.4rem;">
                  <span class="badge ${statusMeta.cls}">${statusMeta.label}</span>
                  <span class="badge">${escapeHtml(a.category || 'Archetype')}</span>
                  ${linkedCount ? `<span class="badge">${linkedCount} Trope${linkedCount === 1 ? '' : 's'}</span>` : ''}
                </div>

                <div class="cinema-body">
                  ${renderParagraphs(a.description, 1)}
                </div>

                <div class="stack-sm">
                  ${renderStatBars(a.stats)}
                </div>

                ${a.tagline ? `<div class="cinema-flavor">“${escapeHtml(a.tagline)}”</div>` : ''}

                <div class="row-between wrap" style="padding-top:0.65rem;border-top:1px solid var(--border);gap:0.5rem;">
                  <button type="button" class="btn btn-sm btn-secondary" data-arch-inspect="${escapeHtml(a.id)}">
                    Inspect &amp; Tropes
                  </button>
                  <div class="row wrap" style="gap:0.4rem;">
                    <button type="button" class="btn btn-sm btn-primary" data-arch-build="${escapeHtml(a.id)}">
                      Create Character
                    </button>
                    <button type="button" class="btn btn-sm" data-arch-edit="${escapeHtml(a.id)}">
                      Edit
                    </button>
                  </div>
                </div>
              </article>
            `;
          })
          .join('')}
      </div>
    `;

    gridHost.querySelectorAll('[data-arch-inspect]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const arch = ctx.store.get('archetypes', btn.getAttribute('data-arch-inspect'));
        if (arch) openArchetypeDetailModal(ctx, arch);
      });
    });

    gridHost.querySelectorAll('[data-arch-build]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-arch-build');
        ctx.navigate(`/builder?archetype=${encodeURIComponent(id)}`);
      });
    });

    gridHost.querySelectorAll('[data-arch-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const arch = ctx.store.get('archetypes', btn.getAttribute('data-arch-edit'));
        if (arch) openArchetypeFormModal(ctx, arch);
      });
    });
  }

  renderCards();

  searchInput.addEventListener('input', () => {
    filterState.search = searchInput.value;
    renderCards();
  });
  catSelect.addEventListener('change', () => {
    filterState.category = catSelect.value;
    renderCards();
  });
  statusSelect.addEventListener('change', () => {
    filterState.status = statusSelect.value;
    renderCards();
  });

  container.querySelector('#btn-new-archetype')?.addEventListener('click', () => openArchetypeFormModal(ctx));

  // Auto-open Detail Modal if navigated directly to #/archetypes/<id>
  if (params?.id) {
    const match = ctx.store.get('archetypes', params.id);
    if (match) {
      openArchetypeDetailModal(ctx, match);
    }
  }
}
