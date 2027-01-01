/**
 * Cast Roster & Interactive Fate Core Character Sheet for The Game at Carousel.
 * Routes:
 *   #/characters           -> Cast Roster gallery
 *   #/characters/<id>      -> Live Interactive Character Sheet
 */
import {
  STATS,
  escapeHtml,
  uid,
  computePlotArmor,
  getTicketClass,
  formatSigned,
  downloadJson,
  renderTicketOrnament,
  renderCardDivider,
} from '../utils.js';

function normalizeCharacter(raw) {
  const c = structuredClone(raw || {});
  c.stats = {
    mettle: Number(c.stats?.mettle ?? 1),
    moxie: Number(c.stats?.moxie ?? 1),
    hustle: Number(c.stats?.hustle ?? 1),
    savvy: Number(c.stats?.savvy ?? 1),
    grit: Number(c.stats?.grit ?? 1),
  };
  c.statModifiers = {
    mettle: Number(c.statModifiers?.mettle ?? 0),
    moxie: Number(c.statModifiers?.moxie ?? 0),
    hustle: Number(c.statModifiers?.hustle ?? 0),
    savvy: Number(c.statModifiers?.savvy ?? 0),
    grit: Number(c.statModifiers?.grit ?? 0),
  };
  const defaultStress = () => [1, 2, 3, 4].map((v) => ({ value: v, checked: false, locked: false }));
  c.physicalStress = Array.isArray(c.physicalStress) && c.physicalStress.length === 4 ? c.physicalStress : defaultStress();
  c.mentalStress = Array.isArray(c.mentalStress) && c.mentalStress.length === 4 ? c.mentalStress : defaultStress();
  c.consequences = Array.isArray(c.consequences) && c.consequences.length
    ? c.consequences
    : [
        { severity: 'Mild', shift: 2, text: '', locked: false },
        { severity: 'Moderate', shift: 4, text: '', locked: false },
        { severity: 'Severe', shift: 6, text: '', locked: false },
        { severity: 'Mild', shift: 2, text: '', locked: false },
      ];
  c.otherAspects = Array.isArray(c.otherAspects) ? c.otherAspects : [];
  c.equippedTropes = Array.isArray(c.equippedTropes) ? c.equippedTropes : [];
  c.refresh = Number(c.refresh ?? 1);
  c.currentFate = Number(c.currentFate ?? c.refresh);
  c.narrativeMomentum = Number(c.narrativeMomentum ?? 0);
  c.stuntsAndExtras = c.stuntsAndExtras || '';
  c.notes = c.notes || '';
  return c;
}

function getEffectiveStats(c) {
  const eff = {};
  STATS.forEach((s) => {
    eff[s.key] = (Number(c.stats[s.key]) || 0) + (Number(c.statModifiers?.[s.key]) || 0);
  });
  return eff;
}

function buildShareUrl(ctx, char) {
  const encoded = ctx.store.encodeCharacterShare(char);
  return `${window.location.origin}${window.location.pathname}#/import-character/${encoded}`;
}

async function copyShareLink(ctx, char) {
  const url = buildShareUrl(ctx, char);
  try {
    await navigator.clipboard.writeText(url);
    ctx.toast(`Shareable link copied for ${char.name}!`, 'success');
  } catch {
    ctx.openModal(`
      <div class="modal-header">
        <h3 class="serif">Shareable Character Link</h3>
        <button type="button" class="btn btn-ghost btn-icon btn-sm" data-close-modal>&times;</button>
      </div>
      <div class="modal-body stack">
        <p class="muted">Send this URL to a friend or GM. Opening it imports <strong>${escapeHtml(char.name)}</strong> directly into their Cast Roster:</p>
        <textarea class="textarea mono" rows="4" readonly>${escapeHtml(url)}</textarea>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-primary" data-close-modal>Done</button>
      </div>
    `);
  }
}

function buildPrintSheetHtml(char, tropes) {
  const effStats = getEffectiveStats(char);
  const basePA = computePlotArmor(char.stats);
  const effPA = computePlotArmor(effStats);

  const renderStress = (boxes) =>
    boxes
      .map(
        (b) =>
          `<span class="print-stress-box${b.checked ? ' checked' : ''}${b.locked ? ' locked' : ''}">${b.value}</span>`
      )
      .join('');

  const sheetHtml = `
    <div class="print-sheet">
      <div class="print-sheet-header">
        <div>
          <div class="print-sheet-brand">THE GAME AT CAROUSEL · FATE CORE SYSTEM</div>
          <h1 class="print-sheet-name">${escapeHtml(char.name)}${char.pronouns ? ` <span style="font-size:12pt;font-weight:400;">(${escapeHtml(char.pronouns)})</span>` : ''}</h1>
          <div class="print-sheet-sub">${escapeHtml(char.description || '—')}</div>
        </div>
        <div class="print-fate-medallion">
          <div class="print-fate-circle">
            <small>FATE</small>
            <strong>${char.currentFate}</strong>
            <small>REF ${char.refresh}</small>
          </div>
          <div class="print-fate-circle">
            <small>MOMENTUM</small>
            <strong>${char.narrativeMomentum}</strong>
            <small>PLOT ${effPA}</small>
          </div>
        </div>
      </div>

      <div class="print-sheet-grid">
        <div>
          <div class="print-section">
            <div class="print-section-bar">ASPECTS</div>
            <div class="print-section-body">
              <div class="print-aspect-row">
                <div class="print-aspect-label">HIGH CONCEPT (= ARCHETYPE)</div>
                <div class="print-aspect-val">${escapeHtml(char.highConcept || '—')}</div>
              </div>
              <div class="print-aspect-row">
                <div class="print-aspect-label">TROUBLE</div>
                <div class="print-aspect-val">${escapeHtml(char.trouble || '—')}</div>
              </div>
              ${(char.otherAspects.length ? char.otherAspects : ['', ''])
                .map(
                  (a, i) => `
                <div class="print-aspect-row">
                  <div class="print-aspect-label">OTHER ASPECT ${i + 1}</div>
                  <div class="print-aspect-val">${escapeHtml(a)}</div>
                </div>
              `
                )
                .join('')}
            </div>
          </div>

          <div class="print-section">
            <div class="print-section-bar">STRESS AND CONSEQUENCES</div>
            <div class="print-section-body">
              <div class="print-stress-row">
                <strong>PHYSICAL STRESS</strong>
                <div class="print-stress-boxes">${renderStress(char.physicalStress)}</div>
              </div>
              <div class="print-stress-row" style="border-bottom:0.75pt solid #bbbbbb;padding-bottom:6pt;margin-bottom:4pt;">
                <strong>MENTAL STRESS</strong>
                <div class="print-stress-boxes">${renderStress(char.mentalStress)}</div>
              </div>
              ${char.consequences
                .map(
                  (con) => `
                <div class="print-consequence-row">
                  <strong>[${con.shift}] ${escapeHtml(con.severity.toUpperCase())}</strong>
                  <div>${escapeHtml(con.text || '')}</div>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        </div>

        <div>
          <div class="print-section">
            <div class="print-section-bar">STATS &amp; PLOT ARMOR</div>
            <div class="print-section-body">
              ${STATS.map(
                (s) => `
                <div class="print-stat-row">
                  <div>
                    <div class="print-stat-name">${escapeHtml(s.label.toUpperCase())}</div>
                    <div class="print-stat-desc">${escapeHtml(s.description)}</div>
                  </div>
                  <div class="print-stat-val">${effStats[s.key]}</div>
                </div>
              `
              ).join('')}
              <div class="print-plot-armor">
                <span>PLOT ARMOR — Master of Horror Threshold</span>
                <span class="print-stat-val">${effPA}${effPA !== basePA ? ` / ${basePA}` : ''}</span>
              </div>
            </div>
          </div>

          <div class="print-section">
            <div class="print-section-bar">RED WALLPAPER (EQUIPPED TROPES) &amp; STUNTS</div>
            <div class="print-section-body">
              ${
                tropes.length
                  ? tropes
                      .map(
                        (t) => `
                  <div class="print-trope-list-item">
                    <strong>${escapeHtml(t.name)}</strong>
                    <span style="font-size:7.5pt;"> [${escapeHtml(t.type)} · ${escapeHtml(t.statUsed || '—')}${t.cost ? ` · Cost: ${escapeHtml(t.cost)}` : ''}]</span>
                  </div>
                `
                      )
                      .join('')
                  : '<div style="font-size:8pt;color:#555;">No tropes equipped on Red Wallpaper.</div>'
              }
              ${
                char.stuntsAndExtras
                  ? `<div style="margin-top:6pt;padding-top:6pt;border-top:0.75pt dashed #666;"><strong>Stunts &amp; Extras:</strong><br/>${escapeHtml(char.stuntsAndExtras).replace(/\n/g, '<br/>')}</div>`
                  : ''
              }
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  const cardsHtml = tropes.length
    ? `
    <div class="print-cards-grid">
      ${tropes
        .map(
          (t) => `
        <div class="print-ticket-card">
          <div class="print-ticket-header">❖ ${escapeHtml(t.name)} ❖</div>
          <div class="print-ticket-meta">
            <div class="print-ticket-meta-cell"><small>TYPE</small><strong>${escapeHtml(t.type || '---')}</strong></div>
            <div class="print-ticket-meta-cell"><small>ARCHETYPE</small><strong>${escapeHtml(t.archetype || '---')}</strong></div>
            <div class="print-ticket-meta-cell"><small>ASPECT</small><strong>${escapeHtml(t.aspect || '---')}</strong></div>
            <div class="print-ticket-meta-cell"><small>STAT USED</small><strong>${escapeHtml(t.statUsed || '---')}</strong></div>
          </div>
          <div class="print-ticket-divider">• • ■ • •</div>
          <div class="print-ticket-body">
            ${escapeHtml(t.description || '').replace(/\n/g, '<br/>')}
            ${t.cost ? `<div style="margin-top:4pt;"><strong>Cost:</strong> ${escapeHtml(t.cost)}</div>` : ''}
            ${
              Array.isArray(t.difficultyLevels) && t.difficultyLevels.length
                ? `<div style="margin-top:5pt;"><strong>Difficulty Levels:</strong><br/>${t.difficultyLevels.map((d) => escapeHtml(d)).join('<br/>')}</div>`
                : ''
            }
          </div>
          ${t.flavor ? `<div class="print-ticket-flavor">${escapeHtml(t.flavor)}</div>` : ''}
        </div>
      `
        )
        .join('')}
    </div>
  `
    : '';

  return sheetHtml + cardsHtml;
}

/* ============================================================================
   ROSTER VIEW (#/characters)
   ============================================================================ */
function renderRoster(container, ctx) {
  const characters = ctx.store.list('characters').map(normalizeCharacter);
  const allTropes = ctx.store.list('tropes');

  container.innerHTML = `
    <div class="container stack">
      <div class="page-header">
        <div>
          <div class="mono muted" style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;">CAST BILLING</div>
          <h1 class="page-title serif">Cast &amp; Character Sheets</h1>
          <p class="page-subtitle">Interactive Fate Core character sheets wired directly to your Red Wallpaper tropes and 4dF dice tray.</p>
        </div>
        <div class="page-actions">
          <label class="btn btn-secondary" style="cursor:pointer;">
            Import Character JSON
            <input type="file" id="roster-import-file" accept=".json,application/json" style="display:none;" />
          </label>
          <a href="#/builder" class="btn btn-primary">+ Create Character</a>
        </div>
      </div>

      ${
        characters.length === 0
          ? `<div class="empty-state panel">
               <p>No cast members yet.</p>
               <a href="#/builder" class="btn btn-primary" style="margin-top:0.75rem;">Create Your First Character</a>
             </div>`
          : `<div class="grid-2">
              ${characters
                .map((c) => {
                  const pa = computePlotArmor(getEffectiveStats(c));
                  const equipped = c.equippedTropes
                    .map((tid) => allTropes.find((t) => t.id === tid))
                    .filter(Boolean);
                  return `
                    <article class="panel stack clickable" data-char-card="${escapeHtml(c.id)}" tabindex="0" role="button" aria-label="Open ${escapeHtml(c.name)}'s sheet" style="justify-content:space-between;">
                      <div class="stack" style="gap:0.75rem;">
                        <div class="row-between" style="align-items:flex-start;">
                          <div>
                            <div class="row" style="gap:0.5rem;align-items:baseline;">
                              <h2 class="serif" style="font-size:1.6rem;margin:0;">
                                <a href="#/characters/${encodeURIComponent(c.id)}" style="color:inherit;text-decoration:none;">${escapeHtml(c.name)}</a>
                              </h2>
                              ${c.pronouns ? `<span class="muted mono" style="font-size:0.78rem;">${escapeHtml(c.pronouns)}</span>` : ''}
                            </div>
                            <div class="row wrap" style="gap:0.4rem;margin-top:0.35rem;">
                              <span class="badge badge-confirmed">${escapeHtml(c.highConcept || 'Unassigned')}</span>
                              <span class="plot-armor-badge mono">PA ${pa}</span>
                              <span class="badge ticket-neutral mono">Fate ${c.currentFate}/${c.refresh}</span>
                              <span class="badge ticket-neutral mono">Momentum ${c.narrativeMomentum}</span>
                            </div>
                          </div>
                        </div>

                        <p class="muted" style="margin:0;font-size:0.9rem;">${escapeHtml(c.description || 'No description yet.')}</p>

                        ${
                          c.trouble
                            ? `<div style="font-size:0.84rem;border-left:2px solid var(--accent);padding-left:0.65rem;">
                                 <span class="mono muted" style="font-size:0.7rem;text-transform:uppercase;">Trouble:</span>
                                 <div>${escapeHtml(c.trouble)}</div>
                               </div>`
                            : ''
                        }

                        <div class="row wrap" style="gap:0.4rem;">
                          ${STATS.map(
                            (s) => `
                            <span class="stat-pill">
                              <span class="muted">${s.short}</span>
                              <strong>${c.stats[s.key]}</strong>
                            </span>
                          `
                          ).join('')}
                        </div>

                        <div>
                          <div class="mono muted" style="font-size:0.7rem;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:0.35rem;">
                            Red Wallpaper (${equipped.length} Tropes)
                          </div>
                          <div class="row wrap" style="gap:0.35rem;">
                            ${
                              equipped.length
                                ? equipped
                                    .map(
                                      (t) =>
                                        `<span class="ticket-badge ${getTicketClass(t.type)}">${escapeHtml(t.name)}</span>`
                                    )
                                    .join('')
                                : '<span class="muted" style="font-size:0.82rem;">No tropes equipped</span>'
                            }
                          </div>
                        </div>
                      </div>

                      <div class="row wrap" style="gap:0.45rem;padding-top:0.85rem;border-top:1px solid var(--border);">
                        <a href="#/characters/${encodeURIComponent(c.id)}" class="btn btn-primary btn-sm">Open Sheet</a>
                        <a href="#/builder?edit=${encodeURIComponent(c.id)}" class="btn btn-secondary btn-sm">Wizard</a>
                        <button type="button" class="btn btn-ghost btn-sm" data-share-char="${escapeHtml(c.id)}">Share Link</button>
                        <button type="button" class="btn btn-ghost btn-sm" data-dup-char="${escapeHtml(c.id)}">Duplicate</button>
                        <button type="button" class="btn btn-ghost btn-sm" data-export-char="${escapeHtml(c.id)}">Export</button>
                        <button type="button" class="btn btn-danger btn-sm" data-del-char="${escapeHtml(c.id)}" style="margin-left:auto;">Delete</button>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>`
      }
    </div>
  `;

  // Click anywhere on a cast card to open character sheet
  container.querySelectorAll('[data-char-card]').forEach((card) => {
    const openSheet = () => {
      ctx.navigate(`/characters/${encodeURIComponent(card.dataset.charCard)}`);
    };
    card.addEventListener('click', (e) => {
      if (e.target.closest('button, a')) return;
      openSheet();
    });
    card.addEventListener('keydown', (e) => {
      if (e.target !== card) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openSheet();
      }
    });
  });

  // Wire import single character JSON
  container.querySelector('#roster-import-file')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const list = Array.isArray(parsed) ? parsed : [parsed];
      let count = 0;
      for (const raw of list) {
        if (!raw || !raw.name) continue;
        const c = normalizeCharacter(raw);
        if (!c.id || ctx.store.get('characters', c.id)) {
          c.id = uid('char');
        }
        ctx.store.upsert('characters', c);
        count++;
      }
      if (!count) throw new Error('No valid character objects found.');
      ctx.toast(`Imported ${count} character${count > 1 ? 's' : ''}!`, 'success');
      ctx.rerender();
    } catch (err) {
      ctx.toast(`Import failed: ${err.message}`, 'error');
    }
  });

  container.querySelectorAll('[data-share-char]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const c = ctx.store.get('characters', btn.dataset.shareChar);
      if (c) copyShareLink(ctx, normalizeCharacter(c));
    });
  });

  container.querySelectorAll('[data-dup-char]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const orig = ctx.store.get('characters', btn.dataset.dupChar);
      if (!orig) return;
      const copy = normalizeCharacter(orig);
      copy.id = uid('char');
      copy.name = `${copy.name} (Copy)`;
      ctx.store.upsert('characters', copy);
      ctx.toast(`Duplicated ${orig.name}`, 'success');
      ctx.rerender();
    });
  });

  container.querySelectorAll('[data-export-char]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const c = ctx.store.get('characters', btn.dataset.exportChar);
      if (!c) return;
      downloadJson(`${c.id || 'character'}.json`, c);
      ctx.toast(`Downloaded ${c.name}.json`, 'success');
    });
  });

  container.querySelectorAll('[data-del-char]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const c = ctx.store.get('characters', btn.dataset.delChar);
      if (!c) return;
      if (!window.confirm(`Delete character “${c.name}” from your roster?`)) return;
      ctx.store.remove('characters', c.id);
      ctx.toast(`Deleted ${c.name}`);
      ctx.rerender();
    });
  });
}

/* ============================================================================
   INTERACTIVE LIVE-PLAY CHARACTER SHEET (#/characters/<id>)
   ============================================================================ */
function renderSheet(container, ctx, id) {
  const raw = ctx.store.get('characters', id);
  if (!raw) {
    container.innerHTML = `
      <div class="container">
        <div class="empty-state panel">
          <h2 class="serif">Character Not Found</h2>
          <p class="muted">We couldn't find a cast member with ID “${escapeHtml(id)}”.</p>
          <a href="#/characters" class="btn btn-primary" style="margin-top:0.75rem;">Back to Cast Roster</a>
        </div>
      </div>
    `;
    return;
  }

  let char = normalizeCharacter(raw);
  let editLocksMode = false;

  const saveChar = (silent = true) => {
    ctx.store.upsert('characters', char);
    if (!silent) ctx.toast('Sheet saved', 'success');
  };

  const openEquipModal = () => {
    const allTropes = ctx.store.list('tropes');
    const archetypes = ctx.store.list('archetypes');
    const charArch = archetypes.find((a) => a.id === char.archetypeId);
    const archShort = charArch?.shortName || char.highConcept || '';
    let showAll = false;
    let search = '';

    const buildBody = () => {
      const q = search.trim().toLowerCase();
      const filtered = allTropes.filter((t) => {
        const tArch = (t.archetype || '').toLowerCase();
        const matchesArch =
          showAll ||
          !archShort ||
          tArch === archShort.toLowerCase() ||
          tArch === 'general' ||
          tArch === 'universal';
        const matchesQ =
          !q || `${t.name} ${t.type} ${t.archetype} ${t.aspect} ${t.description}`.toLowerCase().includes(q);
        return matchesArch && matchesQ;
      });

      if (!filtered.length) {
        return `<div class="empty-state">No tropes match this filter. Try enabling "Show all archetypes".</div>`;
      }

      return filtered
        .map((t) => {
          const isEquipped = char.equippedTropes.includes(t.id);
          return `
            <div class="panel row-between ${getTicketClass(t.type)}" style="padding:0.75rem 0.9rem;gap:0.75rem;border-left:3px solid var(--ticket-border, var(--border));">
              <div style="flex:1;min-width:0;">
                <div class="row wrap" style="gap:0.4rem;align-items:center;">
                  <strong>${escapeHtml(t.name)}</strong>
                  <span class="ticket-badge ${getTicketClass(t.type)}">${escapeHtml(t.type)}</span>
                  <span class="badge ticket-neutral">${escapeHtml(t.archetype || 'General')}</span>
                  ${t.aspect ? `<span class="badge ticket-neutral">${escapeHtml(t.aspect)}</span>` : ''}
                  ${t.statUsed ? `<span class="mono muted" style="font-size:0.75rem;">${escapeHtml(t.statUsed)}</span>` : ''}
                </div>
                <p class="muted" style="margin:0.35rem 0 0;font-size:0.84rem;">${escapeHtml(t.description || '').slice(0, 175)}${(t.description || '').length > 175 ? '…' : ''}</p>
              </div>
              <button type="button" class="btn btn-sm ${isEquipped ? 'btn-danger' : 'btn-primary'}" data-toggle-trope="${escapeHtml(t.id)}">
                ${isEquipped ? 'Unequip' : 'Equip'}
              </button>
            </div>
          `;
        })
        .join('');
    };

    ctx.openModal(
      `
      <div class="modal-header">
        <div>
          <h3 class="serif" style="margin:0;">The Red Wallpaper — Equip Tropes</h3>
          <div class="muted" style="font-size:0.82rem;">Defaulting to ${escapeHtml(archShort || 'All')} &amp; General tickets</div>
        </div>
        <button type="button" class="btn btn-ghost btn-icon btn-sm" data-close-modal>&times;</button>
      </div>
      <div class="modal-body stack" style="max-height:70vh;overflow:auto;">
        <div class="row wrap" style="gap:0.6rem;">
          <input type="search" id="equip-trope-search" class="input" placeholder="Search tropes..." style="flex:1;min-width:180px;" />
          <label class="row" style="gap:0.4rem;font-size:0.85rem;cursor:pointer;">
            <input type="checkbox" id="equip-show-all" /> Show all archetypes
          </label>
        </div>
        <div id="equip-trope-list" class="stack" style="gap:0.55rem;"></div>
      </div>
      <div class="modal-footer">
        <a href="#/tropes" class="btn btn-ghost btn-sm" data-close-modal>Open Full Compendium</a>
        <button type="button" class="btn btn-primary" data-close-modal>Done</button>
      </div>
    `,
      {
        wide: true,
        onMount(modalEl) {
          const listEl = modalEl.querySelector('#equip-trope-list');
          const searchEl = modalEl.querySelector('#equip-trope-search');
          const showAllEl = modalEl.querySelector('#equip-show-all');

          const repaintList = () => {
            listEl.innerHTML = buildBody();
            listEl.querySelectorAll('[data-toggle-trope]').forEach((btn) => {
              btn.addEventListener('click', () => {
                const tid = btn.dataset.toggleTrope;
                if (char.equippedTropes.includes(tid)) {
                  char.equippedTropes = char.equippedTropes.filter((x) => x !== tid);
                } else {
                  char.equippedTropes.push(tid);
                }
                saveChar();
                repaintList();
                drawSheet();
              });
            });
          };

          searchEl.addEventListener('input', () => {
            search = searchEl.value;
            repaintList();
          });
          showAllEl.addEventListener('change', () => {
            showAll = showAllEl.checked;
            repaintList();
          });
          repaintList();
        },
      }
    );
  };

  const drawSheet = () => {
    const allTropes = ctx.store.list('tropes');
    const archetypes = ctx.store.list('archetypes');
    const matchedArch = archetypes.find((a) => a.id === char.archetypeId);
    const equippedTropes = char.equippedTropes
      .map((tid) => allTropes.find((t) => t.id === tid))
      .filter(Boolean);

    const effStats = getEffectiveStats(char);
    const basePA = computePlotArmor(char.stats);
    const effPA = computePlotArmor(effStats);
    const hasTempMods = STATS.some((s) => (char.statModifiers[s.key] || 0) !== 0);

    container.innerHTML = `
      <div class="container stack">
        <!-- Action Toolbar -->
        <div class="row-between wrap" style="gap:0.65rem;">
          <a href="#/characters" class="btn btn-ghost btn-sm">← Cast Roster</a>
          <div class="row wrap" style="gap:0.45rem;">
            <a href="#/builder?edit=${encodeURIComponent(char.id)}" class="btn btn-secondary btn-sm">Edit in Wizard</a>
            <button type="button" id="btn-reset-scene" class="btn btn-ghost btn-sm" title="Clear checked stress, clear temp stat drops, refresh Fate Points">New Scene / Reset</button>
            <button type="button" id="btn-share-sheet" class="btn btn-ghost btn-sm">Share Link</button>
            <button type="button" id="btn-export-sheet" class="btn btn-ghost btn-sm">Export JSON</button>
            <button type="button" id="btn-print-sheet" class="btn btn-primary btn-sm">Print Sheet &amp; Cards</button>
          </div>
        </div>

        <!-- ID Header Bar (matches Fate Core sheet top) -->
        <section class="sheet-id-bar">
          <div class="stack" style="gap:0.6rem;flex:1;">
            <div class="row wrap" style="gap:0.65rem;align-items:flex-end;">
              <div class="field" style="flex:2;min-width:200px;margin:0;">
                <label class="field-label" for="sheet-name">NAME</label>
                <input id="sheet-name" class="input serif" style="font-size:1.35rem;font-weight:700;" value="${escapeHtml(char.name)}" />
              </div>
              <div class="field" style="flex:1;min-width:120px;margin:0;">
                <label class="field-label" for="sheet-pronouns">PRONOUNS</label>
                <input id="sheet-pronouns" class="input" placeholder="e.g. She/Her" value="${escapeHtml(char.pronouns || '')}" />
              </div>
            </div>
            <div class="field" style="margin:0;">
              <label class="field-label" for="sheet-desc">DESCRIPTION</label>
              <textarea id="sheet-desc" class="textarea" rows="2" placeholder="Character background and why they came to Carousel...">${escapeHtml(char.description || '')}</textarea>
            </div>
          </div>

          <!-- Fate Circle + Narrative Momentum -->
          <div class="row wrap" style="gap:0.85rem;align-items:center;justify-content:center;">
            <div class="fate-circle">
              <span class="fate-circle-label">CURRENT FATE</span>
              <span class="fate-circle-value">${char.currentFate}</span>
              <div class="fate-circle-controls">
                <button type="button" class="btn btn-ghost btn-sm" id="btn-fate-dec" aria-label="Spend Fate Point">−</button>
                <button type="button" class="btn btn-ghost btn-sm" id="btn-fate-inc" aria-label="Gain Fate Point">+</button>
              </div>
              <div class="fate-circle-refresh">
                Refresh:
                <input type="number" id="sheet-refresh" class="mono" value="${char.refresh}" min="1" max="10" style="width:2.4rem;text-align:center;background:transparent;border:none;border-bottom:1px solid var(--border);color:inherit;font-size:0.75rem;" />
              </div>
            </div>

            <div class="momentum-box">
              <div class="mono muted" style="font-size:0.68rem;letter-spacing:0.08em;text-transform:uppercase;">NARRATIVE<br/>MOMENTUM</div>
              <div class="mono" style="font-size:1.75rem;font-weight:700;line-height:1.1;margin:0.2rem 0;">${char.narrativeMomentum}</div>
              <div class="row" style="gap:0.35rem;justify-content:center;">
                <button type="button" class="btn btn-ghost btn-sm" id="btn-mom-dec" aria-label="Spend Narrative Momentum">−</button>
                <button type="button" class="btn btn-ghost btn-sm" id="btn-mom-inc" aria-label="Gain Narrative Momentum">+</button>
              </div>
              <button type="button" class="btn btn-ghost btn-sm" id="btn-fate-refresh" style="margin-top:0.35rem;font-size:0.7rem;">Refresh Fate</button>
            </div>
          </div>
        </section>

        <!-- Main Two-Column Fate Core Sheet Layout -->
        <div class="char-sheet-layout">
          <!-- LEFT COLUMN: ASPECTS + STRESS & CONSEQUENCES -->
          <div class="stack">
            <section class="sheet-section">
              <div class="sheet-section-bar">
                <span>ASPECTS</span>
                ${matchedArch ? `<a href="#/archetypes/${encodeURIComponent(matchedArch.id)}" style="color:var(--brass);font-size:0.72rem;text-decoration:none;">View ${escapeHtml(matchedArch.name)} Card →</a>` : ''}
              </div>
              <div class="sheet-section-body stack" style="gap:0.75rem;">
                <div class="aspect-row">
                  <label class="aspect-label" for="sheet-high-concept">HIGH CONCEPT (= ARCHETYPE)</label>
                  <input id="sheet-high-concept" class="input" value="${escapeHtml(char.highConcept || '')}" placeholder="e.g. Scholar, Hysteric..." />
                </div>
                <div class="aspect-row">
                  <label class="aspect-label" for="sheet-trouble">TROUBLE</label>
                  <textarea id="sheet-trouble" class="textarea" rows="2" placeholder="What complication always gets you into trouble?">${escapeHtml(char.trouble || '')}</textarea>
                </div>
                <div class="aspect-row">
                  <div class="row-between" style="margin-bottom:0.35rem;">
                    <span class="aspect-label" style="margin:0;">OTHER ASPECTS</span>
                    <button type="button" id="btn-add-aspect" class="btn btn-ghost btn-sm">+ Add Aspect</button>
                  </div>
                  <div class="stack" style="gap:0.45rem;" id="other-aspects-list">
                    ${
                      char.otherAspects.length
                        ? char.otherAspects
                            .map(
                              (asp, idx) => `
                          <div class="row" style="gap:0.4rem;">
                            <input class="input" data-aspect-idx="${idx}" value="${escapeHtml(asp)}" placeholder="Character aspect..." style="flex:1;" />
                            <button type="button" class="btn btn-ghost btn-icon btn-sm" data-del-aspect="${idx}" title="Remove aspect">&times;</button>
                          </div>
                        `
                            )
                            .join('')
                        : `<div class="muted" style="font-size:0.84rem;">No additional aspects yet. Click “+ Add Aspect”.</div>`
                    }
                  </div>
                </div>
              </div>
            </section>

            <section class="sheet-section">
              <div class="sheet-section-bar">
                <span>STRESS AND CONSEQUENCES</span>
                <button type="button" id="btn-toggle-locks" class="btn btn-ghost btn-sm" style="color:${editLocksMode ? 'var(--brass)' : 'inherit'};padding:0.1rem 0.45rem;font-size:0.7rem;">
                  ${editLocksMode ? '✓ Done Editing Locks' : 'Customize Box Locks'}
                </button>
              </div>
              <div class="sheet-section-body stack" style="gap:1rem;">
                ${
                  editLocksMode
                    ? `<div class="muted" style="font-size:0.8rem;border-left:2px solid var(--brass);padding-left:0.6rem;">
                         Click any stress box below to toggle whether it is <strong>locked/shaded out</strong> (like boxes 3 &amp; 4 before unlocking).
                       </div>`
                    : ''
                }
                <div class="grid-2" style="gap:0.85rem;">
                  <div class="stress-track">
                    <div class="field-label">PHYSICAL STRESS</div>
                    <div class="stress-boxes">
                      ${char.physicalStress
                        .map(
                          (b, idx) => `
                        <button type="button" class="stress-box${b.checked ? ' checked' : ''}${b.locked ? ' locked' : ''}" data-stress-track="physicalStress" data-stress-idx="${idx}" title="${b.locked ? 'Locked box (click Customize Box Locks to unlock)' : `Toggle ${b.value}-shift Physical Stress`}">
                          ${b.value}
                        </button>
                      `
                        )
                        .join('')}
                    </div>
                  </div>
                  <div class="stress-track">
                    <div class="field-label">MENTAL STRESS</div>
                    <div class="stress-boxes">
                      ${char.mentalStress
                        .map(
                          (b, idx) => `
                        <button type="button" class="stress-box${b.checked ? ' checked' : ''}${b.locked ? ' locked' : ''}" data-stress-track="mentalStress" data-stress-idx="${idx}" title="${b.locked ? 'Locked box (click Customize Box Locks to unlock)' : `Toggle ${b.value}-shift Mental Stress`}">
                          ${b.value}
                        </button>
                      `
                        )
                        .join('')}
                    </div>
                  </div>
                </div>

                <div class="stack" style="gap:0.45rem;">
                  ${char.consequences
                    .map(
                      (con, idx) => `
                    <div class="consequence-row">
                      <div class="consequence-severity">
                        <span class="consequence-num">${con.shift}</span>
                        <span>${escapeHtml(con.severity.toUpperCase())}</span>
                      </div>
                      <input class="input" data-conseq-idx="${idx}" value="${escapeHtml(con.text || '')}" placeholder="Write ${escapeHtml(con.severity.toLowerCase())} consequence..." />
                      ${
                        con.text
                          ? `<button type="button" class="btn btn-ghost btn-icon btn-sm" data-clear-conseq="${idx}" title="Clear consequence">&times;</button>`
                          : ''
                      }
                    </div>
                  `
                    )
                    .join('')}
                </div>
              </div>
            </section>
          </div>

          <!-- RIGHT COLUMN: STATS & PLOT ARMOR + RED WALLPAPER + STUNTS -->
          <div class="stack">
            <section class="sheet-section">
              <div class="sheet-section-bar">
                <span>STATS &amp; PLOT ARMOR</span>
                ${
                  hasTempMods
                    ? `<button type="button" id="btn-clear-temp-mods" class="btn btn-ghost btn-sm" style="color:var(--brass);padding:0.1rem 0.45rem;font-size:0.7rem;">Clear Scene Drops</button>`
                    : `<span class="mono" style="font-size:0.7rem;opacity:0.75;">CLICK ROLL FOR 4dF</span>`
                }
              </div>
              <div class="sheet-section-body stack" style="gap:0.35rem;">
                ${STATS.map((s) => {
                  const base = char.stats[s.key];
                  const mod = char.statModifiers[s.key] || 0;
                  const eff = base + mod;
                  return `
                    <div class="stat-row">
                      <div style="flex:1;min-width:140px;">
                        <div class="row" style="gap:0.45rem;align-items:baseline;">
                          <strong class="serif" style="font-size:1.15rem;letter-spacing:0.04em;">${escapeHtml(s.label.toUpperCase())}</strong>
                          ${mod !== 0 ? `<span class="badge ticket-action mono" style="font-size:0.68rem;">Scene ${formatSigned(mod)}</span>` : ''}
                        </div>
                        <div class="muted" style="font-size:0.78rem;">${escapeHtml(s.description)}</div>
                      </div>
                      <div class="row" style="gap:0.45rem;align-items:center;">
                        <div class="stepper">
                          <button type="button" class="btn btn-ghost btn-sm" data-stat-delta="${s.key}:-1" aria-label="Decrease ${s.label}">−</button>
                          <span class="mono" style="min-width:1.8rem;text-align:center;font-weight:700;font-size:1.05rem;">${eff}</span>
                          <button type="button" class="btn btn-ghost btn-sm" data-stat-delta="${s.key}:1" aria-label="Increase ${s.label}">+</button>
                        </div>
                        <button type="button" class="btn btn-secondary btn-sm mono" data-roll-stat="${s.key}">Roll</button>
                      </div>
                    </div>
                  `;
                }).join('')}

                <div class="plot-armor-summary">
                  <div>
                    <div class="serif" style="font-size:1.2rem;font-weight:700;letter-spacing:0.04em;">PLOT ARMOR</div>
                    <div class="muted" style="font-size:0.78rem;">Conquering all five aspects of Plot Armor will make you a Master of Horror.</div>
                  </div>
                  <div class="plot-armor-badge mono" style="font-size:1.25rem;padding:0.35rem 0.85rem;">
                    ${effPA}${effPA !== basePA ? ` <span style="font-size:0.75rem;opacity:0.75;">(Base ${basePA})</span>` : ''}
                  </div>
                </div>
              </div>
            </section>

            <!-- RED WALLPAPER (EQUIPPED TROPES) -->
            <section class="red-wallpaper">
              <div class="red-wallpaper-header">
                <div>
                  <div class="mono" style="font-size:0.68rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--brass);">EQUIPPED TICKETS</div>
                  <h2 class="red-wallpaper-title serif" style="margin:0;">The Red Wallpaper</h2>
                </div>
                <button type="button" id="btn-manage-tropes" class="btn btn-primary btn-sm">Equip / Manage Tropes</button>
              </div>

              ${
                equippedTropes.length === 0
                  ? `<div class="empty-state" style="padding:1.25rem;">
                       No Trope tickets equipped yet. Click <strong>Equip / Manage Tropes</strong> to pin tickets to your Red Wallpaper.
                     </div>`
                  : `<div class="stack" style="gap:0.75rem;">
                      ${equippedTropes
                        .map(
                          (t) => `
                        <article class="cinema-card ${getTicketClass(t.type)}" style="padding:0.9rem 1rem;">
                          <div class="cinema-card-header" style="margin-bottom:0.35rem;">
                            <a href="#/tropes/${encodeURIComponent(t.id)}" class="cinema-card-title" style="font-size:1.15rem;text-decoration:none;">${escapeHtml(t.name)}</a>
                            <span class="ticket-badge ${getTicketClass(t.type)}">${escapeHtml(t.type)}</span>
                          </div>
                          <div class="row wrap" style="gap:0.35rem;">
                            ${t.aspect ? `<span class="badge ticket-neutral">Aspect: ${escapeHtml(t.aspect)}</span>` : ''}
                            ${t.statUsed ? `<span class="badge ticket-neutral mono">Stat: ${escapeHtml(t.statUsed)}</span>` : ''}
                            ${t.cost ? `<span class="badge ticket-neutral">Cost: ${escapeHtml(t.cost)}</span>` : ''}
                          </div>
                          ${renderCardDivider()}
                          <div class="cinema-body" style="font-size:0.88rem;">
                            ${escapeHtml(t.description || '').replace(/\n\n/g, '</p><p>').replace(/\n/g, '<br/>')}
                          </div>
                          ${
                            Array.isArray(t.difficultyLevels) && t.difficultyLevels.length
                              ? `<details style="margin-top:0.5rem;">
                                   <summary class="mono" style="cursor:pointer;font-size:0.76rem;color:var(--brass);">Omen Difficulty Levels (${t.difficultyLevels.length} tiers)</summary>
                                   <ol style="margin:0.4rem 0 0 1.2rem;font-size:0.82rem;">
                                     ${t.difficultyLevels.map((lvl) => `<li>${escapeHtml(lvl)}</li>`).join('')}
                                   </ol>
                                 </details>`
                              : ''
                          }
                          ${t.flavor ? `<div class="cinema-flavor" style="margin-top:0.5rem;font-size:0.9rem;">${escapeHtml(t.flavor)}</div>` : ''}
                          <div class="row wrap" style="gap:0.4rem;margin-top:0.7rem;padding-top:0.55rem;border-top:1px solid var(--border);">
                            ${
                              t.statUsed && STATS.some((s) => s.label.toLowerCase() === t.statUsed.toLowerCase())
                                ? `<button type="button" class="btn btn-secondary btn-sm mono" data-roll-trope-stat="${escapeHtml(t.statUsed.toLowerCase())}" data-roll-trope-name="${escapeHtml(t.name)}">Roll ${escapeHtml(t.statUsed)}</button>`
                                : ''
                            }
                            ${
                              (t.cost || '').toLowerCase().includes('momentum')
                                ? `<button type="button" class="btn btn-ghost btn-sm" data-spend-momentum="${escapeHtml(t.name)}">Spend 1 Momentum</button>`
                                : ''
                            }
                            ${
                              t.mechanicTag === 'd6-stat-drop'
                                ? `<button type="button" class="btn btn-primary btn-sm" data-d6-stat-drop="${escapeHtml(t.name)}">Trigger Scream (1d6 Drop)</button>`
                                : ''
                            }
                            <button type="button" class="btn btn-ghost btn-sm" data-unequip-trope="${escapeHtml(t.id)}" style="margin-left:auto;">Unequip</button>
                          </div>
                        </article>
                      `
                        )
                        .join('')}
                    </div>`
              }
            </section>

            <!-- STUNTS, EXTRAS & NOTES -->
            <section class="sheet-section">
              <div class="sheet-section-bar"><span>STUNTS, EXTRAS &amp; SESSION NOTES</span></div>
              <div class="sheet-section-body stack" style="gap:0.75rem;">
                <div class="field" style="margin:0;">
                  <label class="field-label" for="sheet-stunts">STUNTS AND EXTRAS</label>
                  <textarea id="sheet-stunts" class="textarea" rows="3" placeholder="Special stunts, gear, or extras...">${escapeHtml(char.stuntsAndExtras || '')}</textarea>
                </div>
                <div class="field" style="margin:0;">
                  <label class="field-label" for="sheet-notes">SESSION &amp; STORYLINE NOTES</label>
                  <textarea id="sheet-notes" class="textarea" rows="3" placeholder="Clues, Omens encountered, Storyline notes...">${escapeHtml(char.notes || '')}</textarea>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    `;

    // Bind Identity & Text Fields
    const bindInput = (sel, field) => {
      container.querySelector(sel)?.addEventListener('change', (e) => {
        char[field] = e.target.value;
        saveChar();
      });
    };
    bindInput('#sheet-name', 'name');
    bindInput('#sheet-pronouns', 'pronouns');
    bindInput('#sheet-desc', 'description');
    bindInput('#sheet-high-concept', 'highConcept');
    bindInput('#sheet-trouble', 'trouble');
    bindInput('#sheet-stunts', 'stuntsAndExtras');
    bindInput('#sheet-notes', 'notes');

    // Fate & Momentum Controls
    container.querySelector('#btn-fate-dec')?.addEventListener('click', () => {
      char.currentFate = Math.max(0, char.currentFate - 1);
      saveChar();
      drawSheet();
    });
    container.querySelector('#btn-fate-inc')?.addEventListener('click', () => {
      char.currentFate += 1;
      saveChar();
      drawSheet();
    });
    container.querySelector('#sheet-refresh')?.addEventListener('change', (e) => {
      char.refresh = Math.max(1, Number(e.target.value) || 1);
      saveChar();
      drawSheet();
    });
    container.querySelector('#btn-fate-refresh')?.addEventListener('click', () => {
      char.currentFate = Math.max(char.currentFate, char.refresh);
      saveChar();
      ctx.toast(`Fate Points refreshed to ${char.currentFate}`);
      drawSheet();
    });
    container.querySelector('#btn-mom-dec')?.addEventListener('click', () => {
      char.narrativeMomentum = Math.max(0, char.narrativeMomentum - 1);
      saveChar();
      drawSheet();
    });
    container.querySelector('#btn-mom-inc')?.addEventListener('click', () => {
      char.narrativeMomentum += 1;
      saveChar();
      drawSheet();
    });

    // Other Aspects
    container.querySelector('#btn-add-aspect')?.addEventListener('click', () => {
      char.otherAspects.push('');
      saveChar();
      drawSheet();
      const inputs = container.querySelectorAll('[data-aspect-idx]');
      inputs[inputs.length - 1]?.focus();
    });
    container.querySelectorAll('[data-aspect-idx]').forEach((inp) => {
      inp.addEventListener('change', () => {
        char.otherAspects[Number(inp.dataset.aspectIdx)] = inp.value;
        saveChar();
      });
    });
    container.querySelectorAll('[data-del-aspect]').forEach((btn) => {
      btn.addEventListener('click', () => {
        char.otherAspects.splice(Number(btn.dataset.delAspect), 1);
        saveChar();
        drawSheet();
      });
    });

    // Stress Boxes & Locks
    container.querySelector('#btn-toggle-locks')?.addEventListener('click', () => {
      editLocksMode = !editLocksMode;
      drawSheet();
    });
    container.querySelectorAll('[data-stress-track]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const track = btn.dataset.stressTrack;
        const idx = Number(btn.dataset.stressIdx);
        const box = char[track][idx];
        if (!box) return;
        if (editLocksMode) {
          box.locked = !box.locked;
          if (box.locked) box.checked = false;
        } else {
          if (box.locked) return;
          box.checked = !box.checked;
        }
        saveChar();
        drawSheet();
      });
    });

    // Consequences
    container.querySelectorAll('[data-conseq-idx]').forEach((inp) => {
      inp.addEventListener('change', () => {
        char.consequences[Number(inp.dataset.conseqIdx)].text = inp.value;
        saveChar();
        drawSheet();
      });
    });
    container.querySelectorAll('[data-clear-conseq]').forEach((btn) => {
      btn.addEventListener('click', () => {
        char.consequences[Number(btn.dataset.clearConseq)].text = '';
        saveChar();
        drawSheet();
      });
    });

    // Stat Steppers & Rolls
    container.querySelectorAll('[data-stat-delta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [key, deltaStr] = btn.dataset.statDelta.split(':');
        char.stats[key] = Math.max(0, (Number(char.stats[key]) || 0) + Number(deltaStr));
        saveChar();
        drawSheet();
      });
    });
    container.querySelectorAll('[data-roll-stat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.rollStat;
        const statMeta = STATS.find((s) => s.key === key);
        const eff = getEffectiveStats(char)[key];
        ctx.openDiceRoll({
          modifier: eff,
          label: `${char.name} — ${statMeta?.label || key}`,
          kind: 'fate',
        });
      });
    });
    container.querySelector('#btn-clear-temp-mods')?.addEventListener('click', () => {
      STATS.forEach((s) => { char.statModifiers[s.key] = 0; });
      saveChar();
      ctx.toast('Cleared temporary scene stat modifiers', 'success');
      drawSheet();
    });

    // Red Wallpaper Trope Actions
    container.querySelector('#btn-manage-tropes')?.addEventListener('click', openEquipModal);
    container.querySelectorAll('[data-unequip-trope]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tid = btn.dataset.unequipTrope;
        char.equippedTropes = char.equippedTropes.filter((x) => x !== tid);
        saveChar();
        drawSheet();
      });
    });
    container.querySelectorAll('[data-roll-trope-stat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.rollTropeStat;
        const tName = btn.dataset.rollTropeName;
        const eff = getEffectiveStats(char)[key] ?? 0;
        ctx.openDiceRoll({ modifier: eff, label: `${char.name} — ${tName} (${key.toUpperCase()})`, kind: 'fate' });
      });
    });
    container.querySelectorAll('[data-spend-momentum]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tName = btn.dataset.spendMomentum;
        if (char.narrativeMomentum <= 0) {
          ctx.toast('No Narrative Momentum left to spend!', 'error');
          return;
        }
        char.narrativeMomentum -= 1;
        saveChar();
        ctx.toast(`Spent 1 Narrative Momentum for “${tName}”`, 'success');
        drawSheet();
      });
    });
    container.querySelectorAll('[data-d6-stat-drop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tName = btn.dataset.d6StatDrop;
        const roll = Math.floor(Math.random() * 6) + 1;
        ctx.openDiceRoll({ kind: 'd6', label: `${char.name} — ${tName}` });
        const keys = ['mettle', 'moxie', 'hustle', 'savvy', 'grit'];
        if (roll <= 5) {
          const hitKey = keys[roll - 1];
          const label = STATS[roll - 1].label;
          ctx.openModal(`
            <div class="modal-header">
              <h3 class="serif">${escapeHtml(tName)} — Plot Armor Drop</h3>
              <button type="button" class="btn btn-ghost btn-icon btn-sm" data-close-modal>&times;</button>
            </div>
            <div class="modal-body stack">
              <p>Rolled a <strong class="mono">${roll}</strong> on 1d6 → <strong>${escapeHtml(label)}</strong> takes a temporary <strong>−1</strong> drop (lowering Plot Armor by 1).</p>
              <p class="muted" style="font-size:0.85rem;">Apply this temporary scene drop to ${escapeHtml(char.name)}'s sheet now?</p>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-ghost" data-close-modal>Cancel</button>
              <button type="button" class="btn btn-primary" id="btn-apply-stat-drop">Apply −1 to ${escapeHtml(label)}</button>
            </div>
          `, {
            onMount(modalEl, close) {
              modalEl.querySelector('#btn-apply-stat-drop')?.addEventListener('click', () => {
                char.statModifiers[hitKey] = (char.statModifiers[hitKey] || 0) - 1;
                saveChar();
                close();
                ctx.toast(`${label} lowered by 1 for this scene`, 'info');
                drawSheet();
              });
            },
          });
        } else {
          ctx.openModal(`
            <div class="modal-header">
              <h3 class="serif">${escapeHtml(tName)} — Choose Stat Drop (Rolled 6!)</h3>
              <button type="button" class="btn btn-ghost btn-icon btn-sm" data-close-modal>&times;</button>
            </div>
            <div class="modal-body stack">
              <p>Rolled a <strong class="mono">6</strong> on 1d6! Choose which stat takes a temporary <strong>−1</strong> drop:</p>
              <div class="row wrap" style="gap:0.5rem;">
                ${STATS.map((s) => `<button type="button" class="btn btn-secondary" data-pick-drop="${s.key}">−1 ${escapeHtml(s.label)}</button>`).join('')}
              </div>
            </div>
          `, {
            onMount(modalEl, close) {
              modalEl.querySelectorAll('[data-pick-drop]').forEach((b) => {
                b.addEventListener('click', () => {
                  const k = b.dataset.pickDrop;
                  char.statModifiers[k] = (char.statModifiers[k] || 0) - 1;
                  saveChar();
                  close();
                  ctx.toast(`${k.toUpperCase()} lowered by 1 for this scene`, 'info');
                  drawSheet();
                });
              });
            },
          });
        }
      });
    });

    // Top Bar Actions
    container.querySelector('#btn-reset-scene')?.addEventListener('click', () => {
      char.physicalStress.forEach((b) => { b.checked = false; });
      char.mentalStress.forEach((b) => { b.checked = false; });
      STATS.forEach((s) => { char.statModifiers[s.key] = 0; });
      char.currentFate = Math.max(char.currentFate, char.refresh);
      saveChar();
      ctx.toast('Scene reset: stress cleared, stat drops cleared, Fate refreshed!', 'success');
      drawSheet();
    });
    container.querySelector('#btn-share-sheet')?.addEventListener('click', () => copyShareLink(ctx, char));
    container.querySelector('#btn-export-sheet')?.addEventListener('click', () => {
      downloadJson(`${char.id || 'character'}.json`, char);
      ctx.toast(`Exported ${char.name}.json`, 'success');
    });
    container.querySelector('#btn-print-sheet')?.addEventListener('click', () => {
      ctx.printHtml(buildPrintSheetHtml(char, equippedTropes));
    });
  };

  drawSheet();
}

export function render(container, ctx, params) {
  if (params?.id) {
    renderSheet(container, ctx, params.id);
  } else {
    renderRoster(container, ctx);
  }
}
