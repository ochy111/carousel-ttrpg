/**
 * Guided 5-Step Character Creator & Editor Wizard (#/builder)
 * Supports:
 *   #/builder                     -> New character
 *   #/builder?archetype=scholar   -> New character pre-seeded with an Archetype
 *   #/builder?edit=elisabeth-love -> Edit existing character
 */
import {
  STATS,
  escapeHtml,
  slugify,
  uid,
  computePlotArmor,
  getTicketClass,
} from '../utils.js';

const STEPS = [
  { num: 1, label: 'Identity' },
  { num: 2, label: 'Archetype & Stats' },
  { num: 3, label: 'Fate Aspects' },
  { num: 4, label: 'Red Wallpaper' },
  { num: 5, label: 'Stress & Review' },
];

function createBlankDraft() {
  return {
    id: '',
    name: '',
    pronouns: '',
    archetypeId: '',
    highConcept: '',
    description: '',
    trouble: '',
    otherAspects: [''],
    refresh: 1,
    currentFate: 1,
    narrativeMomentum: 1,
    stats: { mettle: 1, moxie: 2, hustle: 2, savvy: 3, grit: 1 },
    statModifiers: { mettle: 0, moxie: 0, hustle: 0, savvy: 0, grit: 0 },
    physicalStress: [
      { value: 1, checked: false, locked: false },
      { value: 2, checked: false, locked: false },
      { value: 3, checked: false, locked: true },
      { value: 4, checked: false, locked: true },
    ],
    mentalStress: [
      { value: 1, checked: false, locked: false },
      { value: 2, checked: false, locked: false },
      { value: 3, checked: false, locked: true },
      { value: 4, checked: false, locked: true },
    ],
    consequences: [
      { severity: 'Mild', shift: 2, text: '', locked: false },
      { severity: 'Moderate', shift: 4, text: '', locked: false },
      { severity: 'Severe', shift: 6, text: '', locked: false },
      { severity: 'Mild', shift: 2, text: '', locked: false },
    ],
    equippedTropes: [],
    stuntsAndExtras: '',
    notes: '',
  };
}

export function render(container, ctx, params) {
  const archetypes = ctx.store.list('archetypes');
  const tropes = ctx.store.list('tropes');

  const editId = params?.query?.get('edit') || null;
  const presetArchId = params?.query?.get('archetype') || null;
  const existing = editId ? ctx.store.get('characters', editId) : null;

  const isEditing = Boolean(existing);
  const draft = existing ? structuredClone(existing) : createBlankDraft();
  if (!Array.isArray(draft.otherAspects) || !draft.otherAspects.length) draft.otherAspects = [''];
  if (!Array.isArray(draft.equippedTropes)) draft.equippedTropes = [];
  if (!draft.statModifiers) draft.statModifiers = { mettle: 0, moxie: 0, hustle: 0, savvy: 0, grit: 0 };

  if (!isEditing && presetArchId) {
    const found = archetypes.find((a) => a.id === presetArchId);
    if (found) {
      draft.archetypeId = found.id;
      draft.highConcept = found.shortName || found.name;
      draft.stats = { ...found.stats };
    }
  }

  let step = 1;
  let archFilter = 'all'; // 'all' | 'confirmed'
  let showAllTropes = false;
  let tropeSearch = '';

  const applyArchetype = (archId) => {
    const arch = archetypes.find((a) => a.id === archId);
    if (!arch) return;
    draft.archetypeId = arch.id;
    draft.highConcept = arch.shortName || arch.name;
    draft.stats = {
      mettle: Number(arch.stats?.mettle ?? 1),
      moxie: Number(arch.stats?.moxie ?? 1),
      hustle: Number(arch.stats?.hustle ?? 1),
      savvy: Number(arch.stats?.savvy ?? 1),
      grit: Number(arch.stats?.grit ?? 1),
    };
  };

  const renderStepContent = () => {
    if (step === 1) {
      return `
        <div class="panel stack">
          <h2 class="serif" style="margin:0;">Step 1 — Cast Identity</h2>
          <p class="muted" style="margin:0;">Who is arriving in Carousel, and what brought them to town?</p>
          <div class="form-grid">
            <div class="field">
              <label class="field-label" for="wiz-name">Character Name *</label>
              <input id="wiz-name" class="input" value="${escapeHtml(draft.name)}" placeholder="e.g. Marcus Vance" required />
            </div>
            <div class="field">
              <label class="field-label" for="wiz-pronouns">Pronouns</label>
              <input id="wiz-pronouns" class="input" value="${escapeHtml(draft.pronouns || '')}" placeholder="e.g. They/Them, She/Her, He/Him" />
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="wiz-desc">Description &amp; Hook</label>
            <textarea id="wiz-desc" class="textarea" rows="3" placeholder="Day job, personality, and why they traveled to the Ozark town of Carousel...">${escapeHtml(draft.description || '')}</textarea>
          </div>
          <div class="form-grid">
            <div class="field">
              <label class="field-label" for="wiz-refresh">Starting Fate Refresh</label>
              <input type="number" id="wiz-refresh" class="input mono" value="${draft.refresh}" min="1" max="10" />
            </div>
            <div class="field">
              <label class="field-label" for="wiz-momentum">Starting Narrative Momentum</label>
              <input type="number" id="wiz-momentum" class="input mono" value="${draft.narrativeMomentum}" min="0" max="10" />
            </div>
          </div>
        </div>
      `;
    }

    if (step === 2) {
      const visibleArchs = archetypes.filter((a) => archFilter === 'all' || a.status === 'confirmed');
      const totalPA = computePlotArmor(draft.stats);
      return `
        <div class="stack">
          <div class="panel stack">
            <div class="row-between wrap" style="gap:0.6rem;">
              <div>
                <h2 class="serif" style="margin:0;">Step 2 — Choose Archetype</h2>
                <p class="muted" style="margin:0.2rem 0 0;font-size:0.88rem;">Selecting an Archetype loads its starting stats and High Concept (you can customize stats below).</p>
              </div>
              <div class="tabs">
                <button type="button" class="tab-btn${archFilter === 'all' ? ' active' : ''}" data-arch-filter="all">All (${archetypes.length})</button>
                <button type="button" class="tab-btn${archFilter === 'confirmed' ? ' active' : ''}" data-arch-filter="confirmed">Confirmed Cards</button>
              </div>
            </div>

            <div class="grid-3">
              ${visibleArchs
                .map((a) => {
                  const selected = draft.archetypeId === a.id;
                  const badgeCls =
                    a.status === 'confirmed' ? 'badge-confirmed' : a.status === 'reference' ? 'badge-reference' : 'badge-draft';
                  return `
                    <button type="button" class="archetype-pick-card${selected ? ' selected' : ''}" data-pick-arch="${escapeHtml(a.id)}" style="text-align:left;">
                      <div class="row-between" style="width:100%;">
                        <strong class="serif" style="font-size:1.2rem;">${escapeHtml(a.name)}</strong>
                        <span class="plot-armor-badge mono">PA ${computePlotArmor(a.stats)}</span>
                      </div>
                      <div class="row wrap" style="gap:0.35rem;margin:0.35rem 0;">
                        <span class="badge ${badgeCls}">${escapeHtml(a.status)}</span>
                        <span class="badge ticket-neutral">${escapeHtml(a.category || 'Archetype')}</span>
                      </div>
                      <p class="muted" style="margin:0.25rem 0 0.5rem;font-size:0.8rem;line-height:1.4;">${escapeHtml(a.tagline || a.description || '').slice(0, 95)}${(a.tagline || a.description || '').length > 95 ? '…' : ''}</p>
                      <div class="row wrap" style="gap:0.3rem;">
                        ${STATS.map((s) => `<span class="stat-pill" style="font-size:0.72rem;"><span>${s.short}</span><strong>${a.stats?.[s.key] ?? 0}</strong></span>`).join('')}
                      </div>
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>

          <div class="panel stack">
            <div class="row-between wrap">
              <div>
                <h3 class="serif" style="margin:0;">Fine-Tune Five Stats &amp; Plot Armor</h3>
                <p class="muted" style="margin:0.15rem 0 0;font-size:0.84rem;">Plot Armor automatically equals the sum of all five stats.</p>
              </div>
              <span class="plot-armor-badge mono" style="font-size:1.1rem;padding:0.3rem 0.8rem;">PLOT ARMOR: ${totalPA}</span>
            </div>
            <div class="stack" style="gap:0.45rem;">
              ${STATS.map(
                (s) => `
                <div class="stat-row">
                  <div>
                    <strong class="serif" style="font-size:1.05rem;">${escapeHtml(s.label.toUpperCase())}</strong>
                    <div class="muted" style="font-size:0.78rem;">${escapeHtml(s.description)}</div>
                  </div>
                  <div class="stepper">
                    <button type="button" class="btn btn-ghost btn-sm" data-wiz-stat="${s.key}:-1">−</button>
                    <span class="mono" style="min-width:1.8rem;text-align:center;font-weight:700;">${draft.stats[s.key]}</span>
                    <button type="button" class="btn btn-ghost btn-sm" data-wiz-stat="${s.key}:1">+</button>
                  </div>
                </div>
              `
              ).join('')}
            </div>
          </div>
        </div>
      `;
    }

    if (step === 3) {
      return `
        <div class="panel stack">
          <h2 class="serif" style="margin:0;">Step 3 — Fate Aspects</h2>
          <p class="muted" style="margin:0;">Aspects define who your character is on screen—invoke them for +2 or let the GM compel them for Fate Points.</p>

          <div class="field">
            <label class="field-label" for="wiz-hc">High Concept (= Archetype)</label>
            <input id="wiz-hc" class="input" value="${escapeHtml(draft.highConcept)}" placeholder="e.g. Scholar, Hysteric, Reluctant Final Girl" />
          </div>

          <div class="field">
            <label class="field-label" for="wiz-trouble">Trouble</label>
            <textarea id="wiz-trouble" class="textarea" rows="2" placeholder="e.g. Majoring in tangential research / Anxiety Attacks → Hyperventilate">${escapeHtml(draft.trouble)}</textarea>
          </div>

          <div class="stack" style="gap:0.5rem;">
            <div class="row-between">
              <label class="field-label" style="margin:0;">Other Aspects</label>
              <button type="button" id="wiz-add-aspect" class="btn btn-ghost btn-sm">+ Add Aspect</button>
            </div>
            ${draft.otherAspects
              .map(
                (asp, idx) => `
              <div class="row" style="gap:0.4rem;">
                <input class="input" data-wiz-aspect="${idx}" value="${escapeHtml(asp)}" placeholder="e.g. &quot;I want to believe, but I'll need some evidence first.&quot;" style="flex:1;" />
                <button type="button" class="btn btn-ghost btn-icon btn-sm" data-wiz-del-aspect="${idx}">&times;</button>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `;
    }

    if (step === 4) {
      const selectedArch = archetypes.find((a) => a.id === draft.archetypeId);
      const archShort = selectedArch?.shortName || draft.highConcept || '';
      const q = tropeSearch.trim().toLowerCase();
      const filteredTropes = tropes.filter((t) => {
        const tArch = (t.archetype || '').toLowerCase();
        const matchArch =
          showAllTropes ||
          !archShort ||
          tArch === archShort.toLowerCase() ||
          tArch === 'general' ||
          tArch === 'universal';
        const matchQ = !q || `${t.name} ${t.type} ${t.archetype} ${t.aspect} ${t.description}`.toLowerCase().includes(q);
        return matchArch && matchQ;
      });

      return `
        <div class="panel stack">
          <div class="row-between wrap" style="gap:0.65rem;">
            <div>
              <h2 class="serif" style="margin:0;">Step 4 — Red Wallpaper (Starting Tropes)</h2>
              <p class="muted" style="margin:0.2rem 0 0;font-size:0.88rem;">Equipped: <strong>${draft.equippedTropes.length}</strong> ticket(s). Showing ${showAllTropes ? 'all archetypes' : `${escapeHtml(archShort || 'all')} & General`}.</p>
            </div>
            <label class="row" style="gap:0.4rem;font-size:0.85rem;cursor:pointer;">
              <input type="checkbox" id="wiz-show-all-tropes" ${showAllTropes ? 'checked' : ''} /> Show all archetypes
            </label>
          </div>

          <input type="search" id="wiz-trope-search" class="input" value="${escapeHtml(tropeSearch)}" placeholder="Filter tropes by name, type, stat, or text..." />

          <div class="grid-2">
            ${
              filteredTropes.length
                ? filteredTropes
                    .map((t) => {
                      const picked = draft.equippedTropes.includes(t.id);
                      return `
                        <button type="button" class="archetype-pick-card ${getTicketClass(t.type)}${picked ? ' selected' : ''}" data-wiz-trope="${escapeHtml(t.id)}" style="text-align:left;">
                          <div class="row-between" style="width:100%;">
                            <strong class="serif" style="font-size:1.15rem;">${escapeHtml(t.name)}</strong>
                            <span class="ticket-badge ${getTicketClass(t.type)}">${escapeHtml(t.type)}</span>
                          </div>
                          <div class="row wrap" style="gap:0.35rem;margin:0.35rem 0;">
                            <span class="badge ticket-neutral">${escapeHtml(t.archetype || 'General')}</span>
                            ${t.aspect ? `<span class="badge ticket-neutral">${escapeHtml(t.aspect)}</span>` : ''}
                            ${t.statUsed ? `<span class="mono muted" style="font-size:0.74rem;">Stat: ${escapeHtml(t.statUsed)}</span>` : ''}
                          </div>
                          <p class="muted" style="margin:0.25rem 0 0;font-size:0.82rem;line-height:1.4;">${escapeHtml(t.description || '').slice(0, 140)}${(t.description || '').length > 140 ? '…' : ''}</p>
                        </button>
                      `;
                    })
                    .join('')
                : `<div class="empty-state" style="grid-column:1/-1;">No matching tropes. Toggle “Show all archetypes” to browse the full Ticket Booth.</div>`
            }
          </div>
        </div>
      `;
    }

    // Step 5: Stress Tracks, Stunts & Final Review
    const pa = computePlotArmor(draft.stats);
    const chosenTropes = draft.equippedTropes
      .map((tid) => tropes.find((t) => t.id === tid))
      .filter(Boolean);

    return `
      <div class="grid-2">
        <div class="panel stack">
          <h2 class="serif" style="margin:0;">Step 5 — Stress Tracks &amp; Extras</h2>

          <div class="row wrap" style="gap:0.5rem;">
            <button type="button" class="btn btn-secondary btn-sm" id="wiz-stress-2">2 Boxes Unlocked (Classic Fate / Caleb)</button>
            <button type="button" class="btn btn-secondary btn-sm" id="wiz-stress-4">All 4 Boxes Unlocked (Elisabeth)</button>
          </div>

          <div class="grid-2">
            <div>
              <div class="field-label">Physical Stress (click to lock/unlock)</div>
              <div class="stress-boxes">
                ${draft.physicalStress
                  .map(
                    (b, idx) =>
                      `<button type="button" class="stress-box${b.locked ? ' locked' : ''}" data-wiz-lock="physicalStress:${idx}">${b.value}</button>`
                  )
                  .join('')}
              </div>
            </div>
            <div>
              <div class="field-label">Mental Stress (click to lock/unlock)</div>
              <div class="stress-boxes">
                ${draft.mentalStress
                  .map(
                    (b, idx) =>
                      `<button type="button" class="stress-box${b.locked ? ' locked' : ''}" data-wiz-lock="mentalStress:${idx}">${b.value}</button>`
                  )
                  .join('')}
              </div>
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="wiz-stunts">Stunts &amp; Extras</label>
            <textarea id="wiz-stunts" class="textarea" rows="3" placeholder="Optional custom stunts, keepsakes, or extras...">${escapeHtml(draft.stuntsAndExtras || '')}</textarea>
          </div>
          <div class="field">
            <label class="field-label" for="wiz-notes">Notes</label>
            <textarea id="wiz-notes" class="textarea" rows="2" placeholder="Session or background notes...">${escapeHtml(draft.notes || '')}</textarea>
          </div>
        </div>

        <div class="panel stack">
          <div class="mono muted" style="font-size:0.72rem;letter-spacing:0.1em;text-transform:uppercase;">CAST REVIEW</div>
          <h2 class="serif" style="margin:0;">${escapeHtml(draft.name || 'Unnamed Character')}</h2>
          <div class="row wrap" style="gap:0.4rem;">
            ${draft.pronouns ? `<span class="badge ticket-neutral">${escapeHtml(draft.pronouns)}</span>` : ''}
            <span class="badge badge-confirmed">${escapeHtml(draft.highConcept || 'No High Concept')}</span>
            <span class="plot-armor-badge mono">Plot Armor ${pa}</span>
            <span class="badge ticket-neutral mono">Refresh ${draft.refresh}</span>
          </div>
          <p class="muted" style="margin:0;font-size:0.88rem;">${escapeHtml(draft.description || 'No description provided.')}</p>
          <div class="row wrap" style="gap:0.35rem;">
            ${STATS.map((s) => `<span class="stat-pill"><span>${s.short}</span><strong>${draft.stats[s.key]}</strong></span>`).join('')}
          </div>
          <div>
            <div class="field-label">Trouble</div>
            <div style="font-size:0.88rem;">${escapeHtml(draft.trouble || '—')}</div>
          </div>
          <div>
            <div class="field-label">Equipped Tropes (${chosenTropes.length})</div>
            <div class="row wrap" style="gap:0.35rem;">
              ${
                chosenTropes.length
                  ? chosenTropes.map((t) => `<span class="ticket-badge ${getTicketClass(t.type)}">${escapeHtml(t.name)}</span>`).join('')
                  : '<span class="muted" style="font-size:0.84rem;">None selected yet</span>'
              }
            </div>
          </div>
        </div>
      </div>
    `;
  };

  const draw = () => {
    container.innerHTML = `
      <div class="container stack">
        <div class="page-header">
          <div>
            <div class="mono muted" style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;">CASTING STUDIO</div>
            <h1 class="page-title serif">${isEditing ? `Edit ${escapeHtml(draft.name)}` : 'Create Character'}</h1>
            <p class="page-subtitle">Build a Fate Core survivor for The Game at Carousel—choose an Archetype, tune stats, and pin starting Trope tickets.</p>
          </div>
          <div class="page-actions">
            <a href="#/characters" class="btn btn-ghost">Cancel</a>
          </div>
        </div>

        <nav class="wizard-steps" aria-label="Character creation steps">
          ${STEPS.map(
            (s) => `
            <button type="button" class="wizard-step${step === s.num ? ' active' : ''}${step > s.num ? ' done' : ''}" data-wiz-step="${s.num}">
              <span class="wizard-step-num">${s.num}</span>
              <span>${escapeHtml(s.label)}</span>
            </button>
          `
          ).join('')}
        </nav>

        <div id="wizard-stage">${renderStepContent()}</div>

        <div class="row-between" style="padding-top:0.5rem;">
          <button type="button" id="wiz-prev" class="btn btn-secondary" ${step === 1 ? 'disabled' : ''}>← Back</button>
          <div class="row" style="gap:0.5rem;">
            ${
              step < 5
                ? `<button type="button" id="wiz-next" class="btn btn-primary">Next Step →</button>`
                : `<button type="button" id="wiz-save" class="btn btn-primary">${isEditing ? 'Save Changes & Open Sheet' : 'Create Character & Open Sheet'}</button>`
            }
          </div>
        </div>
      </div>
    `;

    // Stepper navigation
    container.querySelectorAll('[data-wiz-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        step = Number(btn.dataset.wizStep);
        draw();
      });
    });

    container.querySelector('#wiz-prev')?.addEventListener('click', () => {
      if (step > 1) { step--; draw(); }
    });
    container.querySelector('#wiz-next')?.addEventListener('click', () => {
      if (step === 1 && !draft.name.trim()) {
        ctx.toast('Give your character a name first!', 'error');
        container.querySelector('#wiz-name')?.focus();
        return;
      }
      if (step < 5) { step++; draw(); }
    });

    // Step 1 bindings
    container.querySelector('#wiz-name')?.addEventListener('input', (e) => { draft.name = e.target.value; });
    container.querySelector('#wiz-pronouns')?.addEventListener('input', (e) => { draft.pronouns = e.target.value; });
    container.querySelector('#wiz-desc')?.addEventListener('input', (e) => { draft.description = e.target.value; });
    container.querySelector('#wiz-refresh')?.addEventListener('input', (e) => {
      draft.refresh = Math.max(1, Number(e.target.value) || 1);
      if (!isEditing) draft.currentFate = draft.refresh;
    });
    container.querySelector('#wiz-momentum')?.addEventListener('input', (e) => {
      draft.narrativeMomentum = Math.max(0, Number(e.target.value) || 0);
    });

    // Step 2 bindings
    container.querySelectorAll('[data-arch-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        archFilter = btn.dataset.archFilter;
        draw();
      });
    });
    container.querySelectorAll('[data-pick-arch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyArchetype(btn.dataset.pickArch);
        draw();
      });
    });
    container.querySelectorAll('[data-wiz-stat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [k, d] = btn.dataset.wizStat.split(':');
        draft.stats[k] = Math.max(0, (Number(draft.stats[k]) || 0) + Number(d));
        draw();
      });
    });

    // Step 3 bindings
    container.querySelector('#wiz-hc')?.addEventListener('input', (e) => { draft.highConcept = e.target.value; });
    container.querySelector('#wiz-trouble')?.addEventListener('input', (e) => { draft.trouble = e.target.value; });
    container.querySelector('#wiz-add-aspect')?.addEventListener('click', () => {
      draft.otherAspects.push('');
      draw();
    });
    container.querySelectorAll('[data-wiz-aspect]').forEach((inp) => {
      inp.addEventListener('input', () => {
        draft.otherAspects[Number(inp.dataset.wizAspect)] = inp.value;
      });
    });
    container.querySelectorAll('[data-wiz-del-aspect]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.otherAspects.splice(Number(btn.dataset.wizDelAspect), 1);
        if (!draft.otherAspects.length) draft.otherAspects.push('');
        draw();
      });
    });

    // Step 4 bindings
    container.querySelector('#wiz-show-all-tropes')?.addEventListener('change', (e) => {
      showAllTropes = e.target.checked;
      draw();
    });
    container.querySelector('#wiz-trope-search')?.addEventListener('input', (e) => {
      tropeSearch = e.target.value;
      const pos = e.target.selectionStart;
      draw();
      const inp = container.querySelector('#wiz-trope-search');
      if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
    });
    container.querySelectorAll('[data-wiz-trope]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tid = btn.dataset.wizTrope;
        if (draft.equippedTropes.includes(tid)) {
          draft.equippedTropes = draft.equippedTropes.filter((x) => x !== tid);
        } else {
          draft.equippedTropes.push(tid);
        }
        draw();
      });
    });

    // Step 5 bindings
    container.querySelector('#wiz-stress-2')?.addEventListener('click', () => {
      draft.physicalStress.forEach((b, i) => { b.locked = i >= 2; if (b.locked) b.checked = false; });
      draft.mentalStress.forEach((b, i) => { b.locked = i >= 2; if (b.locked) b.checked = false; });
      draw();
    });
    container.querySelector('#wiz-stress-4')?.addEventListener('click', () => {
      draft.physicalStress.forEach((b) => { b.locked = false; });
      draft.mentalStress.forEach((b) => { b.locked = false; });
      draw();
    });
    container.querySelectorAll('[data-wiz-lock]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [track, idxStr] = btn.dataset.wizLock.split(':');
        const box = draft[track][Number(idxStr)];
        if (box) {
          box.locked = !box.locked;
          if (box.locked) box.checked = false;
          draw();
        }
      });
    });
    container.querySelector('#wiz-stunts')?.addEventListener('input', (e) => { draft.stuntsAndExtras = e.target.value; });
    container.querySelector('#wiz-notes')?.addEventListener('input', (e) => { draft.notes = e.target.value; });

    // Final Save
    container.querySelector('#wiz-save')?.addEventListener('click', () => {
      if (!draft.name.trim()) {
        ctx.toast('Please enter a character name on Step 1.', 'error');
        step = 1;
        draw();
        return;
      }
      draft.otherAspects = draft.otherAspects.map((x) => x.trim()).filter(Boolean);
      if (!isEditing) {
        let baseId = slugify(draft.name);
        if (ctx.store.get('characters', baseId)) {
          baseId = `${baseId}-${uid('').slice(-4)}`;
        }
        draft.id = baseId;
        draft.currentFate = draft.refresh;
      }
      ctx.store.upsert('characters', draft);
      ctx.toast(isEditing ? `Updated ${draft.name}!` : `Welcome to Carousel, ${draft.name}!`, 'success');
      ctx.navigate(`/characters/${encodeURIComponent(draft.id)}`);
    });
  };

  draw();
}
