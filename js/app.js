/**
 * Main entry point, router, global search (Ctrl+K / /), dice roller drawer,
 * theme toggle, modal manager, toast notifications, and shared character URL import.
 */
import { store } from './store.js';
import { escapeHtml, rollFateDice, rollD6, formatSigned, getTicketClass } from './utils.js';

import { render as renderHome } from './views/home.js';
import { render as renderWiki } from './views/wiki.js';
import { render as renderArchetypes } from './views/archetypes.js';
import { render as renderTropes } from './views/tropes.js';
import { render as renderCharacters } from './views/characters.js';
import { render as renderBuilder } from './views/builder.js';
import { render as renderSync } from './views/sync.js';

const appRoot = document.getElementById('app-root');
const mainNav = document.getElementById('main-nav');
const dirtyIndicator = document.getElementById('dirty-indicator');
const modalRoot = document.getElementById('modal-root');
const modalContent = document.getElementById('modal-content');
const searchModal = document.getElementById('search-modal');
const searchInput = document.getElementById('global-search-input');
const searchResults = document.getElementById('global-search-results');
const diceDrawer = document.getElementById('dice-drawer');
const diceStatSelect = document.getElementById('dice-stat-select');
const diceBonusInput = document.getElementById('dice-bonus-input');
const diceLatest = document.getElementById('dice-latest-result');
const diceHistoryEl = document.getElementById('dice-history');
const toastContainer = document.getElementById('toast-container');
const printRoot = document.getElementById('print-root');

const rollHistory = [];
let activeSearchIndex = 0;
let currentSearchMatches = [];

/* ---------- Toasts ---------- */
function toast(message, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${type === 'success' ? 'toast-success' : type === 'error' ? 'toast-error' : ''}`;
  el.textContent = message;
  toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'opacity 180ms ease, transform 180ms ease';
    setTimeout(() => el.remove(), 200);
  }, 3200);
}

/* ---------- Modal ---------- */
function openModal(html, { wide = false, onMount = null } = {}) {
  modalContent.className = `modal-dialog${wide ? ' modal-lg' : ''}`;
  modalContent.innerHTML = html;
  modalRoot.classList.remove('hidden');
  document.body.style.overflow = 'hidden';

  modalContent.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', closeModal);
  });

  if (typeof onMount === 'function') {
    onMount(modalContent, closeModal);
  }
}

function closeModal() {
  modalRoot.classList.add('hidden');
  modalContent.innerHTML = '';
  document.body.style.overflow = '';
}

modalRoot.addEventListener('click', (e) => {
  if (e.target === modalRoot) closeModal();
});

/* ---------- Dice Drawer ---------- */
function openDiceDrawer() {
  diceDrawer.classList.remove('hidden');
  document.getElementById('btn-open-dice')?.setAttribute('aria-expanded', 'true');
}

function closeDiceDrawer() {
  diceDrawer.classList.add('hidden');
  document.getElementById('btn-open-dice')?.setAttribute('aria-expanded', 'false');
}

function renderDiceFace(v) {
  if (v === 1) return `<span class="fate-die fate-plus">+</span>`;
  if (v === -1) return `<span class="fate-die fate-minus">−</span>`;
  return `<span class="fate-die fate-blank">·</span>`;
}

function pushRoll(result) {
  rollHistory.unshift(result);
  if (rollHistory.length > 25) rollHistory.pop();

  if (result.kind === 'fate') {
    const bonusPart = result.bonus ? ` ${formatSigned(result.bonus)} bonus` : '';
    diceLatest.innerHTML = `
      <div class="muted mono" style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em;">${escapeHtml(result.label)}</div>
      <div class="fate-dice-row">${result.dice.map(renderDiceFace).join('')}</div>
      <div class="dice-total-line">
        <span class="mono" style="font-size:1.55rem;font-weight:700;">${formatSigned(result.total)}</span>
        <span class="serif" style="font-size:1.15rem;color:var(--brass);">${escapeHtml(result.ladder)}</span>
      </div>
      <div class="muted mono" style="font-size:0.76rem;margin-top:0.25rem;">
        4dF (${formatSigned(result.diceSum)}) ${formatSigned(result.modifier)} stat${bonusPart}
      </div>
    `;
  } else {
    diceLatest.innerHTML = `
      <div class="muted mono" style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em;">${escapeHtml(result.label)}</div>
      <div class="dice-total-line" style="margin-top:0.4rem;">
        <span class="mono" style="font-size:1.75rem;font-weight:700;">d6 → ${result.value}</span>
      </div>
      <div class="muted" style="font-size:0.84rem;margin-top:0.25rem;">
        Stat Table: <strong>${escapeHtml(result.statAffected)}</strong>
      </div>
    `;
  }

  diceHistoryEl.innerHTML = rollHistory.map((item) => {
    if (item.kind === 'fate') {
      const sym = item.dice.map((d) => (d === 1 ? '+' : d === -1 ? '−' : '0')).join(' ');
      return `
        <div class="roll-history-item">
          <div>
            <div style="font-weight:500;font-size:0.85rem;">${escapeHtml(item.label)}</div>
            <div class="muted mono" style="font-size:0.73rem;">[${sym}] ${formatSigned(item.modifier)}${item.bonus ? ` ${formatSigned(item.bonus)}` : ''} · ${item.timestamp}</div>
          </div>
          <div class="mono" style="text-align:right;">
            <strong>${formatSigned(item.total)}</strong>
            <div class="muted" style="font-size:0.7rem;">${escapeHtml(item.ladder)}</div>
          </div>
        </div>
      `;
    }
    return `
      <div class="roll-history-item">
        <div>
          <div style="font-weight:500;font-size:0.85rem;">${escapeHtml(item.label)}</div>
          <div class="muted mono" style="font-size:0.73rem;">1d6 → ${escapeHtml(item.statAffected)} · ${item.timestamp}</div>
        </div>
        <div class="mono"><strong>${item.value}</strong></div>
      </div>
    `;
  }).join('');
}

function openDiceRoll({ modifier = 0, label = 'Fate Roll', bonus = 0, kind = 'fate' } = {}) {
  openDiceDrawer();
  if (kind === 'd6') {
    pushRoll(rollD6(label));
  } else {
    const modStr = String(modifier);
    if ([...diceStatSelect.options].some((o) => o.value === modStr)) {
      diceStatSelect.value = modStr;
    }
    diceBonusInput.value = String(bonus || 0);
    pushRoll(rollFateDice(modifier, label, bonus));
  }
}

document.getElementById('btn-open-dice')?.addEventListener('click', () => {
  if (diceDrawer.classList.contains('hidden')) openDiceDrawer();
  else closeDiceDrawer();
});
document.getElementById('btn-close-dice')?.addEventListener('click', closeDiceDrawer);
document.getElementById('btn-roll-fate')?.addEventListener('click', () => {
  const mod = Number(diceStatSelect.value) || 0;
  const bonus = Number(diceBonusInput.value) || 0;
  pushRoll(rollFateDice(mod, `Fate Roll (${formatSigned(mod)})`, bonus));
});
document.getElementById('btn-roll-d6')?.addEventListener('click', () => {
  pushRoll(rollD6('1d6 Roll (Stat Drop / Random)'));
});
document.getElementById('btn-clear-dice')?.addEventListener('click', () => {
  rollHistory.length = 0;
  diceHistoryEl.innerHTML = '';
  diceLatest.innerHTML = `<div class="dice-latest-empty muted">Roll 4dF for Fate Core checks or 1d6 for random stat checks.</div>`;
});

/* ---------- Theme Toggle ---------- */
document.getElementById('btn-toggle-theme')?.addEventListener('click', () => {
  const html = document.documentElement;
  const next = html.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  html.setAttribute('data-theme', next);
  try { localStorage.setItem('carousel_theme', next); } catch {}
  toast(next === 'dark' ? 'Matinee Velvet (Dark) theme active' : 'Archival Playbill (Light) theme active');
});

/* ---------- Mobile Navigation ---------- */
const mobileNavBtn = document.getElementById('btn-mobile-nav');
mobileNavBtn?.addEventListener('click', () => {
  const open = mainNav.classList.toggle('open');
  mobileNavBtn.setAttribute('aria-expanded', String(open));
});

/* ---------- Global Search (Ctrl+K / /) ---------- */
function buildSearchIndex() {
  const items = [];
  store.list('archetypes').forEach((a) => {
    items.push({
      group: 'Archetype',
      title: a.name,
      subtitle: `${a.category || 'Archetype'} · Plot Armor ${a.plotArmor ?? ''}`,
      search: `${a.name} ${a.shortName} ${a.description} ${a.tagline} ${(a.aspects || []).join(' ')}`.toLowerCase(),
      route: `/archetypes/${encodeURIComponent(a.id)}`,
      badgeClass: 'badge-reference',
    });
  });
  store.list('tropes').forEach((t) => {
    items.push({
      group: `Trope · ${t.type}`,
      title: t.name,
      subtitle: `${t.archetype || 'General'}${t.aspect ? ` · ${t.aspect}` : ''} · ${t.statUsed || '—'}`,
      search: `${t.name} ${t.type} ${t.archetype} ${t.aspect} ${t.statUsed} ${(t.tags || []).join(' ')} ${t.description} ${t.flavor}`.toLowerCase(),
      route: `/tropes/${encodeURIComponent(t.id)}`,
      badgeClass: getTicketClass(t.type),
    });
  });
  store.list('rules').forEach((r) => {
    items.push({
      group: `Wiki · ${r.category || 'Rules'}`,
      title: r.title,
      subtitle: r.summary || '',
      search: `${r.title} ${r.category} ${r.summary} ${r.content}`.toLowerCase(),
      route: `/wiki/${encodeURIComponent(r.id)}`,
      badgeClass: 'badge-confirmed',
    });
  });
  store.list('characters').forEach((c) => {
    items.push({
      group: 'Character',
      title: c.name,
      subtitle: `${c.highConcept || 'Cast Member'}${c.pronouns ? ` (${c.pronouns})` : ''}`,
      search: `${c.name} ${c.highConcept} ${c.description} ${c.trouble} ${(c.otherAspects || []).join(' ')}`.toLowerCase(),
      route: `/characters/${encodeURIComponent(c.id)}`,
      badgeClass: 'ticket-neutral',
    });
  });
  return items;
}

function renderSearchResults(query) {
  const q = (query || '').trim().toLowerCase();
  const all = buildSearchIndex();
  currentSearchMatches = q
    ? all.filter((item) => item.search.includes(q)).slice(0, 14)
    : all.slice(0, 10);
  activeSearchIndex = 0;

  if (!currentSearchMatches.length) {
    searchResults.innerHTML = `<div class="empty-state" style="padding:1.5rem;">No matches for “${escapeHtml(query)}”.</div>`;
    return;
  }

  searchResults.innerHTML = currentSearchMatches.map((m, idx) => `
    <button type="button" class="search-result-item${idx === 0 ? ' active' : ''}" data-search-idx="${idx}" role="option">
      <div>
        <div style="font-weight:600;">${escapeHtml(m.title)}</div>
        <div class="muted" style="font-size:0.8rem;">${escapeHtml(m.subtitle)}</div>
      </div>
      <span class="badge ${m.badgeClass}">${escapeHtml(m.group)}</span>
    </button>
  `).join('');

  searchResults.querySelectorAll('[data-search-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = currentSearchMatches[Number(btn.dataset.searchIdx)];
      if (item) {
        closeSearch();
        navigate(item.route);
      }
    });
  });
}

function openSearch() {
  searchModal.classList.remove('hidden');
  searchInput.value = '';
  renderSearchResults('');
  setTimeout(() => searchInput.focus(), 10);
}

function closeSearch() {
  searchModal.classList.add('hidden');
}

document.getElementById('btn-open-search')?.addEventListener('click', openSearch);
document.getElementById('btn-close-search')?.addEventListener('click', closeSearch);
searchModal.addEventListener('click', (e) => {
  if (e.target === searchModal) closeSearch();
});

searchInput.addEventListener('input', () => renderSearchResults(searchInput.value));
searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (!currentSearchMatches.length) return;
    activeSearchIndex = (activeSearchIndex + 1) % currentSearchMatches.length;
    updateActiveSearchItem();
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (!currentSearchMatches.length) return;
    activeSearchIndex = (activeSearchIndex - 1 + currentSearchMatches.length) % currentSearchMatches.length;
    updateActiveSearchItem();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const chosen = currentSearchMatches[activeSearchIndex];
    if (chosen) {
      closeSearch();
      navigate(chosen.route);
    }
  }
});

function updateActiveSearchItem() {
  searchResults.querySelectorAll('.search-result-item').forEach((el, i) => {
    el.classList.toggle('active', i === activeSearchIndex);
    if (i === activeSearchIndex) el.scrollIntoView({ block: 'nearest' });
  });
}

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (searchModal.classList.contains('hidden')) openSearch();
    else closeSearch();
  } else if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) && searchModal.classList.contains('hidden') && modalRoot.classList.contains('hidden')) {
    e.preventDefault();
    openSearch();
  } else if (e.key === 'Escape') {
    if (!searchModal.classList.contains('hidden')) closeSearch();
    else if (!modalRoot.classList.contains('hidden')) closeModal();
    else if (!diceDrawer.classList.contains('hidden')) closeDiceDrawer();
  }
});

/* ---------- Print Helper ---------- */
function printHtml(html) {
  printRoot.innerHTML = html;
  printRoot.setAttribute('aria-hidden', 'false');
  setTimeout(() => {
    window.print();
    printRoot.setAttribute('aria-hidden', 'true');
  }, 50);
}

/* ---------- Router ---------- */
function navigate(path) {
  const clean = path.startsWith('/') ? path : '/' + path;
  window.location.hash = '#' + clean;
}

function parseRoute() {
  const rawHash = window.location.hash.replace(/^#/, '') || '/';
  const [pathPart, queryPart] = rawHash.split('?');
  const segments = pathPart.split('/').filter(Boolean).map(decodeURIComponent);
  const query = new URLSearchParams(queryPart || '');
  return {
    base: '/' + (segments[0] || ''),
    segments,
    query,
  };
}

const ctx = {
  store,
  navigate,
  toast,
  openModal,
  closeModal,
  openDiceRoll,
  printHtml,
  rerender: () => route(),
};

function updateNavHighlight(base) {
  document.querySelectorAll('.main-nav .nav-link').forEach((link) => {
    const target = link.getAttribute('data-route');
    link.classList.toggle('active', target === base);
  });
  mainNav.classList.remove('open');
  mobileNavBtn?.setAttribute('aria-expanded', 'false');
}

function updateDirtyIndicator() {
  if (!dirtyIndicator) return;
  dirtyIndicator.classList.toggle('hidden', !store.hasAnyDirty());
}

function handleSharedCharacterImport(encoded) {
  try {
    const imported = store.decodeCharacterShare(encoded);
    const existing = store.get('characters', imported.id);
    if (existing) {
      imported.id = `${imported.id}-shared-${Date.now().toString(36).slice(-3)}`;
    }
    store.upsert('characters', imported);
    toast(`Imported shared character “${imported.name}” into your roster!`, 'success');
    navigate(`/characters/${encodeURIComponent(imported.id)}`);
  } catch (err) {
    toast(`Could not import shared character link: ${err.message}`, 'error');
    navigate('/characters');
  }
}

function route() {
  if (!store.ready) return;
  const { base, segments, query } = parseRoute();

  // Check for shareable character link: #/import-character/<base64>
  if (segments[0] === 'import-character' && segments[1]) {
    handleSharedCharacterImport(segments[1]);
    return;
  }

  updateNavHighlight(base === '/import-character' ? '/characters' : base);
  appRoot.innerHTML = '';

  const params = {
    id: segments[1] || null,
    sub: segments[2] || null,
    query,
  };

  switch (base) {
    case '/':
      renderHome(appRoot, ctx, params);
      break;
    case '/wiki':
      renderWiki(appRoot, ctx, params);
      break;
    case '/archetypes':
      renderArchetypes(appRoot, ctx, params);
      break;
    case '/tropes':
      renderTropes(appRoot, ctx, params);
      break;
    case '/characters':
      renderCharacters(appRoot, ctx, params);
      break;
    case '/builder':
      renderBuilder(appRoot, ctx, params);
      break;
    case '/sync':
      renderSync(appRoot, ctx, params);
      break;
    default:
      renderHome(appRoot, ctx, params);
      break;
  }

  window.scrollTo({ top: 0, behavior: 'instant' });
}

/* ---------- Boot ---------- */
store.subscribe(updateDirtyIndicator);
store.onLiveSync(({ collection, count, silent }) => {
  if (!store.ready) return;
  if (modalRoot.classList.contains('hidden')) {
    const { base } = parseRoute();
    if (base === '/' || base === '/tropes' || base === '/characters' || base === '/sync') {
      route();
    }
  }
  if (silent && collection === 'tropes') {
    toast(`Synced ${count} live tropes from GitHub.`, 'info');
  }
});
window.addEventListener('hashchange', route);

(async function boot() {
  appRoot.innerHTML = `<div class="container"><div class="empty-state">Loading Carousel Compendium…</div></div>`;
  await store.init();
  updateDirtyIndicator();
  route();
})();
