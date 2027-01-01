/**
 * "Now Showing" Marquee Dashboard — Home view for The Game at Carousel Compendium.
 */
import {
  STATS,
  TICKET_TYPES,
  escapeHtml,
  computePlotArmor,
  getTicketClass,
  renderTicketOrnament,
  renderCardDivider,
} from '../utils.js';

function getLiveStats(char) {
  const base = char.stats || {};
  const mods = char.statModifiers || {};
  const live = {};
  for (const s of STATS) {
    live[s.key] = (Number(base[s.key]) || 0) + (Number(mods[s.key]) || 0);
  }
  return live;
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

export function render(container, ctx) {
  const archetypes = ctx.store.list('archetypes');
  const tropes = ctx.store.list('tropes');
  const rules = ctx.store.list('rules');
  const characters = ctx.store.list('characters');

  const confirmedArchetypes = archetypes.filter((a) => a.status === 'confirmed');
  const otherArchetypesCount = archetypes.length - confirmedArchetypes.length;
  const featuredTropes = tropes.filter((t) => t.source === 'Tabletop Card').slice(0, 4);
  const confirmedTropes = featuredTropes.length ? featuredTropes : tropes.slice(0, 4);
  const totalTicketTypes = Object.keys(TICKET_TYPES).length;
  const tropeArchetypeCount = new Set(tropes.map((t) => t.archetype || 'General')).size;
  const ruleCategories = new Set(rules.map((r) => r.category || 'General'));

  const tropeById = new Map(tropes.map((t) => [t.id, t]));
  const archetypeById = new Map(archetypes.map((a) => [a.id, a]));

  container.innerHTML = `
    <div class="container stack-lg">
      <!-- Marquee Hero -->
      <section class="marquee-hero" aria-label="Now Showing">
        <div class="marquee-eyebrow">
          <span>${renderTicketOrnament()}</span>
          <span>NOW SHOWING · FATE CORE HOMEBREW COMPENDIUM</span>
        </div>
        <h1>The Game at Carousel</h1>
        <p>
          Step into the uncanny Ozark town from Rob Lastrel's horror-movie LitRPG—adapted for the
          tabletop on the Fate Core engine. Claim your Archetype, slot cinema-ticket Tropes onto
          your Red Wallpaper, and survive the Storyline long enough to roll credits.
        </p>
        <div class="marquee-actions">
          <button type="button" class="btn btn-primary" data-nav="/builder">Create Character</button>
          <button type="button" class="btn btn-secondary" data-nav="/tropes">Browse Tropes</button>
          <button type="button" class="btn" data-nav="/wiki">Read Core Rules</button>
        </div>
      </section>

      <!-- Compendium Summary Strip -->
      <section aria-label="Compendium Summary">
        <div class="grid-4">
          <button type="button" class="panel stack-sm" data-nav="/archetypes" style="text-align:left;cursor:pointer;">
            <div class="row-between">
              <span class="field-label">Archetypes</span>
              <span class="badge badge-confirmed">${confirmedArchetypes.length} Confirmed</span>
            </div>
            <div class="serif" style="font-size:2.1rem;font-weight:700;line-height:1.05;color:var(--ink-strong);">
              ${archetypes.length}
            </div>
            <div class="muted" style="font-size:0.8rem;">
              ${confirmedArchetypes.length} tabletop card${confirmedArchetypes.length === 1 ? '' : 's'} · ${otherArchetypesCount} novel ref / draft
            </div>
          </button>

          <button type="button" class="panel stack-sm" data-nav="/tropes" style="text-align:left;cursor:pointer;">
            <div class="row-between">
              <span class="field-label">Tropes</span>
              <span class="badge badge-reference">${totalTicketTypes} Ticket Types</span>
            </div>
            <div class="serif" style="font-size:2.1rem;font-weight:700;line-height:1.05;color:var(--ink-strong);">
              ${tropes.length}
            </div>
            <div class="muted" style="font-size:0.8rem;">
              Across ${tropeArchetypeCount} archetypes &amp; ${totalTicketTypes} ticket types
            </div>
          </button>

          <button type="button" class="panel stack-sm" data-nav="/wiki" style="text-align:left;cursor:pointer;">
            <div class="row-between">
              <span class="field-label">Rules &amp; Lore</span>
              <span class="badge">${ruleCategories.size} Sections</span>
            </div>
            <div class="serif" style="font-size:2.1rem;font-weight:700;line-height:1.05;color:var(--ink-strong);">
              ${rules.length}
            </div>
            <div class="muted" style="font-size:0.8rem;">
              Editable Fate Core adaptation &amp; table rulings
            </div>
          </button>

          <button type="button" class="panel stack-sm" data-nav="/characters" style="text-align:left;cursor:pointer;">
            <div class="row-between">
              <span class="field-label">Active Cast</span>
              <span class="badge badge-draft">Playable</span>
            </div>
            <div class="serif" style="font-size:2.1rem;font-weight:700;line-height:1.05;color:var(--ink-strong);">
              ${characters.length}
            </div>
            <div class="muted" style="font-size:0.8rem;">
              Interactive sheets with live stress &amp; dice rolls
            </div>
          </button>
        </div>
      </section>

      <!-- Current Cast Spotlight -->
      <section class="stack" aria-label="Current Cast Spotlight">
        <div class="row-between wrap">
          <div>
            <h2 class="serif" style="font-size:1.65rem;color:var(--ink-strong);">Current Cast Spotlight</h2>
            <p class="muted" style="font-size:0.86rem;">Players currently trapped in Carousel and ready for the next Storyline.</p>
          </div>
          <div class="row wrap">
            <button type="button" class="btn btn-sm" data-nav="/characters">View All Cast</button>
            <button type="button" class="btn btn-sm btn-primary" data-nav="/builder">+ Cast New Player</button>
          </div>
        </div>

        ${
          characters.length
            ? `
            <div class="grid-2">
              ${characters
                .map((char) => {
                  const liveStats = getLiveStats(char);
                  const plotArmor = computePlotArmor(liveStats);
                  const arch = archetypeById.get(char.archetypeId);
                  const archLabel = arch ? arch.name : char.highConcept || 'Unassigned Archetype';
                  const equipped = (char.equippedTropes || [])
                    .map((id) => tropeById.get(id))
                    .filter(Boolean);

                  return `
                    <article class="panel stack">
                      <div class="row-between wrap" style="align-items:flex-start;">
                        <div>
                          <div class="row wrap" style="gap:0.45rem;">
                            <h3 class="serif" style="font-size:1.45rem;color:var(--ink-strong);">${escapeHtml(char.name)}</h3>
                            ${char.pronouns ? `<span class="badge">${escapeHtml(char.pronouns)}</span>` : ''}
                          </div>
                          <div class="muted" style="font-size:0.84rem;margin-top:0.15rem;">
                            Archetype: <strong style="color:var(--brass);">${escapeHtml(archLabel)}</strong>
                          </div>
                        </div>
                        <div class="row wrap" style="gap:0.4rem;">
                          <span class="plot-armor-badge">Plot Armor ${plotArmor}</span>
                          <span class="stat-pill">Fate <strong>${Number(char.currentFate ?? 0)}/${Number(char.refresh ?? 1)}</strong></span>
                        </div>
                      </div>

                      ${
                        char.description
                          ? `<p style="font-size:0.87rem;color:var(--ink);">${escapeHtml(char.description)}</p>`
                          : ''
                      }

                      <div class="row wrap" style="gap:0.38rem;">
                        ${STATS.map(
                          (s) => `
                            <span class="stat-pill" title="${escapeHtml(s.description)}">
                              ${s.short} <strong>${liveStats[s.key]}</strong>
                            </span>
                          `
                        ).join('')}
                      </div>

                      <div class="stack-sm">
                        <span class="field-label">Red Wallpaper · Equipped Tropes</span>
                        <div class="row wrap" style="gap:0.4rem;">
                          ${
                            equipped.length
                              ? equipped
                                  .map(
                                    (t) => `
                                      <button
                                        type="button"
                                        class="ticket-badge ${getTicketClass(t.type)}"
                                        data-nav="/tropes/${encodeURIComponent(t.id)}"
                                        style="cursor:pointer;"
                                        title="${escapeHtml(t.type)} · ${escapeHtml(t.statUsed || '—')}"
                                      >
                                        ${escapeHtml(t.name)}
                                      </button>
                                    `
                                  )
                                  .join('')
                              : `<span class="muted" style="font-size:0.82rem;">No tropes slotted yet.</span>`
                          }
                        </div>
                      </div>

                      <div class="row-between" style="padding-top:0.65rem;border-top:1px solid var(--border);margin-top:auto;">
                        <span class="muted mono" style="font-size:0.74rem;">
                          Momentum: ${Number(char.narrativeMomentum ?? 0)}
                        </span>
                        <button type="button" class="btn btn-sm btn-primary" data-nav="/characters/${encodeURIComponent(char.id)}">
                          Open Sheet →
                        </button>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>
          `
            : `
            <div class="empty-state">
              <h3>No Cast Members Yet</h3>
              <p>Build your first Carousel survivor using the guided Character Creator.</p>
              <button type="button" class="btn btn-primary" data-nav="/builder">Create Character</button>
            </div>
          `
        }
      </section>

      <!-- Featured Tabletop Cards -->
      <section class="stack" aria-label="Featured Tabletop Cards">
        <div class="row-between wrap">
          <div>
            <h2 class="serif" style="font-size:1.65rem;color:var(--ink-strong);">Featured Tabletop Cards</h2>
            <p class="muted" style="font-size:0.86rem;">
              Confirmed prototype Archetype and Trope cards from the physical Carousel deck.
            </p>
          </div>
          <div class="row wrap">
            <button type="button" class="btn btn-sm" data-nav="/archetypes">All Archetypes</button>
            <button type="button" class="btn btn-sm" data-nav="/tropes">All Tropes</button>
          </div>
        </div>

        ${
          confirmedArchetypes.length || confirmedTropes.length
            ? `
            <div class="grid-2">
              ${confirmedArchetypes
                .map((a) => {
                  const plotArmor = computePlotArmor(a.stats);
                  return `
                    <article class="cinema-card clickable" data-nav="/archetypes/${encodeURIComponent(a.id)}">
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
                        <span class="badge badge-confirmed">Confirmed Card</span>
                        <span class="badge">${escapeHtml(a.category || 'Archetype')}</span>
                      </div>
                      <div class="cinema-body">
                        ${renderParagraphs(a.description, 1)}
                      </div>
                      <div class="row wrap" style="gap:0.35rem;">
                        ${STATS.map(
                          (s) => `<span class="stat-pill">${s.short} <strong>${Number(a.stats?.[s.key]) || 0}</strong></span>`
                        ).join('')}
                      </div>
                      ${a.tagline ? `<div class="cinema-flavor">“${escapeHtml(a.tagline)}”</div>` : ''}
                    </article>
                  `;
                })
                .join('')}

              ${confirmedTropes
                .map(
                  (t) => `
                    <article class="cinema-card clickable ${getTicketClass(t.type)}" data-nav="/tropes/${encodeURIComponent(t.id)}">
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
                          <span class="cinema-meta-value">${escapeHtml(t.archetype || 'General')}</span>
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
                      <div class="row wrap" style="gap:0.4rem;">
                        <span class="ticket-badge ${getTicketClass(t.type)}">${escapeHtml(t.type)}</span>
                        ${t.cost ? `<span class="badge">Cost: ${escapeHtml(t.cost)}</span>` : ''}
                      </div>
                      <div class="cinema-body">
                        ${renderParagraphs(t.description, 2)}
                      </div>
                      ${t.flavor ? `<div class="cinema-flavor">“${escapeHtml(t.flavor)}”</div>` : ''}
                    </article>
                  `
                )
                .join('')}
            </div>
          `
            : `
            <div class="empty-state">
              <h3>No Confirmed Cards Featured Yet</h3>
              <p>Mark Archetypes or Tropes as Confirmed to feature them on the Marquee.</p>
            </div>
          `
        }
      </section>
    </div>
  `;

  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const target = el.getAttribute('data-nav');
      if (target) ctx.navigate(target);
    });
  });
}
