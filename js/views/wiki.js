/**
 * Rules & Lore Wiki — Editable Markdown Compendium view.
 */
import { escapeHtml, slugify, renderMarkdown } from '../utils.js';

const DEFAULT_CATEGORIES = [
  'Core Setting',
  'Core Mechanics',
  'Fate Core Adaptation',
  'GM Guide',
  'House Rules',
  'Storylines & Omens',
  'Lore',
];

let sidebarFilter = '';

function sortArticles(list) {
  return [...list].sort((a, b) => {
    const orderDiff = (Number(a.order) || 999) - (Number(b.order) || 999);
    if (orderDiff !== 0) return orderDiff;
    return String(a.title || '').localeCompare(String(b.title || ''));
  });
}

function groupByCategory(sortedArticles) {
  const groups = new Map();
  for (const article of sortedArticles) {
    const cat = article.category || 'General';
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(article);
  }
  return Array.from(groups.entries());
}

function openArticleModal(ctx, existing = null) {
  const allRules = ctx.store.list('rules');
  const existingCategories = Array.from(
    new Set([...DEFAULT_CATEGORIES, ...allRules.map((r) => r.category).filter(Boolean)])
  );
  const nextOrder = allRules.reduce((max, r) => Math.max(max, Number(r.order) || 0), 0) + 1;

  const isEdit = Boolean(existing);
  const currentCat = existing?.category || existingCategories[0] || 'Core Setting';
  const isCustomCat = !existingCategories.includes(currentCat);

  const modalHtml = `
    <div class="modal-header">
      <h2 class="serif">${isEdit ? 'Edit Wiki Article' : 'New Wiki Article'}</h2>
      <button type="button" class="btn btn-icon btn-ghost" data-close-modal aria-label="Close modal">✕</button>
    </div>
    <form id="wiki-article-form" class="modal-body stack">
      <div class="form-grid">
        <div class="field span-2">
          <label class="field-label" for="wiki-title">Article Title</label>
          <input id="wiki-title" class="input" type="text" required placeholder="e.g., Narrative Momentum Rules" value="${escapeHtml(existing?.title || '')}" />
        </div>

        <div class="field">
          <label class="field-label" for="wiki-category">Category</label>
          <select id="wiki-category" class="select">
            ${existingCategories
              .map(
                (cat) =>
                  `<option value="${escapeHtml(cat)}"${cat === currentCat ? ' selected' : ''}>${escapeHtml(cat)}</option>`
              )
              .join('')}
            <option value="__custom__"${isCustomCat ? ' selected' : ''}>+ Custom category…</option>
          </select>
        </div>

        <div class="field">
          <label class="field-label" for="wiki-order">Sort Order</label>
          <input id="wiki-order" class="input" type="number" min="1" step="1" value="${escapeHtml(existing?.order ?? nextOrder)}" />
        </div>

        <div class="field span-2${isCustomCat ? '' : ' hidden'}" id="wiki-custom-cat-wrap">
          <label class="field-label" for="wiki-custom-category">Custom Category Name</label>
          <input id="wiki-custom-category" class="input" type="text" placeholder="e.g., Campaign Notes" value="${isCustomCat ? escapeHtml(currentCat) : ''}" />
        </div>

        <div class="field span-2">
          <label class="field-label" for="wiki-summary">Summary</label>
          <input id="wiki-summary" class="input" type="text" placeholder="Short one-line overview shown in search and article header" value="${escapeHtml(existing?.summary || '')}" />
        </div>
      </div>

      <div class="field">
        <div class="row-between wrap">
          <label class="field-label" for="wiki-content">Content (Markdown)</label>
          <div class="tabs" style="margin-bottom:0;border-bottom:none;">
            <button type="button" class="tab-btn active" data-md-tab="write" style="padding:0.25rem 0.65rem;">Write</button>
            <button type="button" class="tab-btn" data-md-tab="preview" style="padding:0.25rem 0.65rem;">Preview</button>
          </div>
        </div>
        <textarea
          id="wiki-content"
          class="textarea mono"
          rows="14"
          placeholder="## Heading&#10;&#10;Write rules, tables, blockquotes, and lists in Markdown..."
          style="font-size:0.84rem;line-height:1.55;"
        >${escapeHtml(existing?.content || '')}</textarea>
        <div id="wiki-preview" class="markdown-body panel hidden" style="min-height:260px;max-height:420px;overflow-y:auto;"></div>
        <span class="field-hint">Supports ## / ### headings, **bold**, *italic*, \`code\`, > quotes, lists, and | markdown | tables |.</span>
      </div>
    </form>
    <div class="modal-footer">
      <button type="button" class="btn btn-ghost" data-close-modal>Cancel</button>
      <button type="submit" form="wiki-article-form" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Create Article'}</button>
    </div>
  `;

  ctx.openModal(modalHtml, {
    wide: true,
    onMount(modalEl, close) {
      const form = modalEl.querySelector('#wiki-article-form');
      const catSelect = modalEl.querySelector('#wiki-category');
      const customWrap = modalEl.querySelector('#wiki-custom-cat-wrap');
      const customInput = modalEl.querySelector('#wiki-custom-category');
      const contentArea = modalEl.querySelector('#wiki-content');
      const previewBox = modalEl.querySelector('#wiki-preview');
      const tabBtns = modalEl.querySelectorAll('[data-md-tab]');

      catSelect.addEventListener('change', () => {
        const showCustom = catSelect.value === '__custom__';
        customWrap.classList.toggle('hidden', !showCustom);
        if (showCustom) customInput.focus();
      });

      tabBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = btn.getAttribute('data-md-tab');
          tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
          if (mode === 'preview') {
            previewBox.innerHTML =
              renderMarkdown(contentArea.value) ||
              `<p class="muted">Nothing to preview yet. Switch back to Write to add content.</p>`;
            contentArea.classList.add('hidden');
            previewBox.classList.remove('hidden');
          } else {
            previewBox.classList.add('hidden');
            contentArea.classList.remove('hidden');
            contentArea.focus();
          }
        });
      });

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = modalEl.querySelector('#wiki-title').value.trim();
        if (!title) {
          ctx.toast('Please enter an article title.', 'error');
          return;
        }
        const category =
          catSelect.value === '__custom__'
            ? customInput.value.trim() || 'General'
            : catSelect.value;
        const order = Number(modalEl.querySelector('#wiki-order').value) || nextOrder;
        const summary = modalEl.querySelector('#wiki-summary').value.trim();
        const content = contentArea.value.trim();

        let id = existing?.id;
        if (!id) {
          const baseId = slugify(title);
          id = baseId;
          let suffix = 2;
          while (ctx.store.get('rules', id)) {
            id = `${baseId}-${suffix++}`;
          }
        }

        const saved = ctx.store.upsert('rules', {
          ...(existing || {}),
          id,
          title,
          category,
          order,
          summary,
          content,
        });

        close();
        ctx.toast(isEdit ? `Saved “${saved.title}”.` : `Created “${saved.title}”.`, 'success');
        const targetHash = `#/wiki/${encodeURIComponent(saved.id)}`;
        if (window.location.hash === targetHash) {
          ctx.rerender();
        } else {
          ctx.navigate(`/wiki/${encodeURIComponent(saved.id)}`);
        }
      });
    },
  });
}

export function render(container, ctx, params) {
  const allSorted = sortArticles(ctx.store.list('rules'));
  let selected = params?.id ? allSorted.find((a) => a.id === params.id) : null;
  if (!selected && allSorted.length) {
    selected = allSorted[0];
  }

  const currentIdx = selected ? allSorted.findIndex((a) => a.id === selected.id) : -1;
  const prevArticle = currentIdx > 0 ? allSorted[currentIdx - 1] : null;
  const nextArticle =
    currentIdx >= 0 && currentIdx < allSorted.length - 1 ? allSorted[currentIdx + 1] : null;

  container.innerHTML = `
    <div class="container">
      <header class="page-header">
        <div>
          <h1 class="page-title">Rules &amp; Lore Wiki</h1>
          <p class="page-subtitle">
            Core setting, Fate Core mechanics, GM guidance, and editable house rules for your Carousel campaign.
          </p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" id="btn-new-wiki-top">+ New Wiki Article</button>
        </div>
      </header>

      <div class="wiki-layout">
        <aside class="wiki-sidebar stack" aria-label="Wiki Articles">
          <div class="field">
            <label class="field-label" for="wiki-sidebar-filter">Filter Articles</label>
            <input
              id="wiki-sidebar-filter"
              class="input"
              type="search"
              placeholder="Search titles, categories…"
              value="${escapeHtml(sidebarFilter)}"
            />
          </div>

          <nav id="wiki-sidebar-nav" aria-label="Wiki navigation"></nav>

          <button type="button" class="btn btn-secondary" id="btn-new-wiki-sidebar" style="width:100%;">
            + New Wiki Article
          </button>
        </aside>

        <article class="wiki-article stack-lg">
          ${
            selected
              ? `
              <header class="stack-sm" style="padding-bottom:1.1rem;border-bottom:1px solid var(--border);">
                <div class="row-between wrap">
                  <div class="row wrap" style="gap:0.45rem;">
                    <span class="badge badge-reference">${escapeHtml(selected.category || 'General')}</span>
                    <span class="badge mono">#${escapeHtml(selected.order ?? '—')}</span>
                  </div>
                  <div class="row wrap">
                    <button type="button" class="btn btn-sm btn-secondary" id="btn-edit-wiki">Edit Article</button>
                    <button type="button" class="btn btn-sm btn-danger" id="btn-delete-wiki">Delete Article</button>
                  </div>
                </div>
                <h2 class="serif" style="font-size:clamp(1.75rem,3vw,2.35rem);color:var(--ink-strong);margin-top:0.2rem;">
                  ${escapeHtml(selected.title)}
                </h2>
                ${
                  selected.summary
                    ? `<p class="muted" style="font-size:0.94rem;">${escapeHtml(selected.summary)}</p>`
                    : ''
                }
              </header>

              <div class="markdown-body">
                ${renderMarkdown(selected.content) || `<p class="muted">This article has no content yet. Click Edit Article to start writing.</p>`}
              </div>

              <footer class="row-between wrap" style="padding-top:1.15rem;border-top:1px solid var(--border);gap:0.75rem;">
                <div>
                  ${
                    prevArticle
                      ? `
                        <button type="button" class="btn btn-sm" data-wiki-nav="${escapeHtml(prevArticle.id)}">
                          ← ${escapeHtml(prevArticle.title)}
                        </button>
                      `
                      : `<span></span>`
                  }
                </div>
                <div>
                  ${
                    nextArticle
                      ? `
                        <button type="button" class="btn btn-sm" data-wiki-nav="${escapeHtml(nextArticle.id)}">
                          ${escapeHtml(nextArticle.title)} →
                        </button>
                      `
                      : `<span></span>`
                  }
                </div>
              </footer>
            `
              : `
              <div class="empty-state">
                <h3>No Wiki Articles Yet</h3>
                <p>Document your Carousel setting notes, Fate Core rules, and table house rules.</p>
                <button type="button" class="btn btn-primary" id="btn-new-wiki-empty">+ Create First Article</button>
              </div>
            `
          }
        </article>
      </div>
    </div>
  `;

  const navHost = container.querySelector('#wiki-sidebar-nav');
  const filterInput = container.querySelector('#wiki-sidebar-filter');

  function renderSidebarNav() {
    const q = sidebarFilter.trim().toLowerCase();
    const filtered = q
      ? allSorted.filter((a) =>
          `${a.title} ${a.category} ${a.summary}`.toLowerCase().includes(q)
        )
      : allSorted;

    if (!filtered.length) {
      navHost.innerHTML = `<p class="muted" style="font-size:0.82rem;padding:0.4rem;">No articles match “${escapeHtml(sidebarFilter)}”.</p>`;
      return;
    }

    const grouped = groupByCategory(filtered);
    navHost.innerHTML = grouped
      .map(
        ([category, items]) => `
          <div class="wiki-nav-group">
            <div class="wiki-nav-heading">${escapeHtml(category)}</div>
            <div class="stack-sm" style="gap:0.2rem;">
              ${items
                .map(
                  (item) => `
                    <button
                      type="button"
                      class="wiki-nav-item${selected && item.id === selected.id ? ' active' : ''}"
                      data-wiki-nav="${escapeHtml(item.id)}"
                    >
                      <span>${escapeHtml(item.title)}</span>
                    </button>
                  `
                )
                .join('')}
            </div>
          </div>
        `
      )
      .join('');

    navHost.querySelectorAll('[data-wiki-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-wiki-nav');
        if (id) ctx.navigate(`/wiki/${encodeURIComponent(id)}`);
      });
    });
  }

  renderSidebarNav();

  filterInput?.addEventListener('input', () => {
    sidebarFilter = filterInput.value;
    renderSidebarNav();
  });

  container.querySelector('#btn-new-wiki-top')?.addEventListener('click', () => openArticleModal(ctx));
  container.querySelector('#btn-new-wiki-sidebar')?.addEventListener('click', () => openArticleModal(ctx));
  container.querySelector('#btn-new-wiki-empty')?.addEventListener('click', () => openArticleModal(ctx));

  container.querySelectorAll('.wiki-article [data-wiki-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-wiki-nav');
      if (id) ctx.navigate(`/wiki/${encodeURIComponent(id)}`);
    });
  });

  container.querySelector('#btn-edit-wiki')?.addEventListener('click', () => {
    if (selected) openArticleModal(ctx, selected);
  });

  container.querySelector('#btn-delete-wiki')?.addEventListener('click', () => {
    if (!selected) return;
    if (!window.confirm(`Delete wiki article “${selected.title}”? This cannot be undone (unless reset in Data & Sync).`)) {
      return;
    }
    const deletedTitle = selected.title;
    const fallback = nextArticle || prevArticle;
    ctx.store.remove('rules', selected.id);
    ctx.toast(`Deleted “${deletedTitle}”.`, 'info');
    if (fallback) {
      ctx.navigate(`/wiki/${encodeURIComponent(fallback.id)}`);
    } else if (window.location.hash !== '#/wiki') {
      ctx.navigate('/wiki');
    } else {
      ctx.rerender();
    }
  });
}
