import { api } from '../api.js';
import { icons } from '../icons.js';
import { escapeHtml, safeUrl, getCompletedItemIds, isBookmarked, toggleBookmark } from '../storage.js';

let filterState = {
  q: '',
  category: 'All',
  platform: 'All',
  sort: 'featured',
};

export function renderCourseCard(course, { compactProgress = true } = {}) {
  const saved = isBookmarked(course.id);
  const completed = getCompletedItemIds(course.id).length;
  const total = course.itemCount || 0;
  const pct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
  const showProgress = compactProgress && completed > 0 && total > 0;

  return `
    <article class="course-card" data-course-id="${course.id}">
      <div class="course-card-cover">
        <a href="#/course/${course.id}" aria-label="Open ${escapeHtml(course.title)}" style="display:block; width:100%; height:100%;">
          <img src="${escapeHtml(safeUrl(course.coverUrl))}" alt="" loading="lazy" />
        </a>
        <button
          type="button"
          class="card-bookmark-btn ${saved ? 'saved' : ''}"
          data-bookmark-id="${course.id}"
          aria-label="${saved ? 'Remove bookmark' : 'Save course'}"
          title="${saved ? 'Remove from My Learning' : 'Save to My Learning'}"
        >
          ${icons.bookmark(15, saved)}
        </button>
      </div>
      <div class="course-card-body">
        <div class="course-card-meta-top">
          <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
            ${course.code ? `<span class="badge badge-code">${escapeHtml(course.code)}</span>` : ''}
            <span class="badge badge-platform" data-platform="${escapeHtml(course.platform)}">${escapeHtml(course.platform)}</span>
          </div>
          <span class="card-items-count">${escapeHtml(course.level)}</span>
        </div>

        <a href="#/course/${course.id}">
          <h3 class="course-card-title">${escapeHtml(course.title)}</h3>
        </a>

        ${course.subtitle ? `<p class="course-card-subtitle">${escapeHtml(course.subtitle)}</p>` : ''}

        <p class="course-card-instructor">${escapeHtml(course.instructor || course.category)}${course.duration ? ` · ${escapeHtml(course.duration)}` : ''}</p>

        ${
          showProgress
            ? `<div class="course-card-progress">
                <div class="progress-label-row">
                  <span>${pct === 100 ? 'Completed' : 'In progress'}</span>
                  <span>${completed}/${total} (${pct}%)</span>
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
              </div>`
            : ''
        }

        <div class="course-card-footer">
          <span class="rating-pill">
            ${icons.star(14, course.reviewCount > 0)}
            <span>${course.reviewCount > 0 ? course.avgRating.toFixed(1) : 'New'}</span>
            <span class="rating-count">${course.reviewCount > 0 ? `(${course.reviewCount})` : 'No ratings yet'}</span>
          </span>
          <span class="card-items-count">${total} ${total === 1 ? 'item' : 'items'}</span>
        </div>
      </div>
    </article>
  `;
}

export async function renderCatalogView(root, ctx) {
  const { categories, platforms } = ctx.state.meta;
  const initialRes = await api.getCourses({});
  const allPublished = initialRes.courses || [];

  const totalItems = allPublished.reduce((sum, c) => sum + (c.itemCount || 0), 0);
  const usedPlatforms = new Set(allPublished.map((c) => c.platform)).size;

  const activePlatforms = Array.from(new Set([...allPublished.map((c) => c.platform)])).sort();
  const platformOptions = activePlatforms.length ? activePlatforms : platforms;

  root.innerHTML = `
    <section class="catalog-hero">
      <div class="container hero-layout">
        <div class="hero-copy">
          <p class="hero-eyebrow">College Course Library</p>
          <h1 class="hero-title">Curated courses &amp; materials, all in one place.</h1>
          <p class="hero-subtitle">
            Browse lectures, readings, and study resources selected across YouTube, Coursera, MIT OCW, edX, and instructor uploads. Take any course at your pace and share your rating.
          </p>
        </div>
        <div class="hero-stats" aria-label="Library overview">
          <div class="hero-stat">
            <span class="hero-stat-value">${allPublished.length}</span>
            <span class="hero-stat-label">Courses</span>
          </div>
          <div class="hero-stat">
            <span class="hero-stat-value">${totalItems}</span>
            <span class="hero-stat-label">Lessons &amp; Files</span>
          </div>
          <div class="hero-stat">
            <span class="hero-stat-value">${usedPlatforms}</span>
            <span class="hero-stat-label">Platforms</span>
          </div>
        </div>
      </div>
    </section>

    <section class="filter-section">
      <div class="container">
        <div class="search-controls-row">
          <div class="search-wrap">
            <span class="search-icon">${icons.search(16)}</span>
            <input
              type="search"
              id="catalogSearchInput"
              class="input search-input"
              placeholder="Search by course title, code (e.g. CS 101), instructor, or topic…"
              value="${escapeHtml(filterState.q)}"
              aria-label="Search courses"
            />
          </div>

          <select id="catalogPlatformSelect" class="select filter-select" aria-label="Filter by platform">
            <option value="All">All platforms</option>
            ${platformOptions
              .map(
                (p) =>
                  `<option value="${escapeHtml(p)}" ${filterState.platform === p ? 'selected' : ''}>${escapeHtml(p)}</option>`
              )
              .join('')}
          </select>

          <select id="catalogSortSelect" class="select filter-select" aria-label="Sort courses">
            <option value="featured" ${filterState.sort === 'featured' ? 'selected' : ''}>Sort: Featured</option>
            <option value="rating" ${filterState.sort === 'rating' ? 'selected' : ''}>Sort: Highest rated</option>
            <option value="newest" ${filterState.sort === 'newest' ? 'selected' : ''}>Sort: Newest</option>
            <option value="title" ${filterState.sort === 'title' ? 'selected' : ''}>Sort: Title A–Z</option>
          </select>
        </div>

        <div class="category-tabs" role="tablist" aria-label="Filter by subject">
          ${['All', ...categories]
            .map(
              (cat) => `
              <button
                type="button"
                role="tab"
                class="category-tab ${filterState.category === cat ? 'active' : ''}"
                data-category="${escapeHtml(cat)}"
                aria-selected="${filterState.category === cat ? 'true' : 'false'}"
              >${escapeHtml(cat)}</button>`
            )
            .join('')}
        </div>
      </div>
    </section>

    <section class="catalog-grid-section">
      <div class="container">
        <div class="results-meta">
          <span id="catalogResultsCount"></span>
          <button type="button" class="btn btn-ghost btn-sm hidden" id="catalogClearFilters">Clear filters</button>
        </div>
        <div id="catalogGrid" class="course-grid"></div>
      </div>
    </section>
  `;

  const gridEl = document.getElementById('catalogGrid');
  const countEl = document.getElementById('catalogResultsCount');
  const clearBtn = document.getElementById('catalogClearFilters');
  const searchInput = document.getElementById('catalogSearchInput');
  const platformSelect = document.getElementById('catalogPlatformSelect');
  const sortSelect = document.getElementById('catalogSortSelect');

  function bindBookmarkButtons() {
    gridEl.querySelectorAll('[data-bookmark-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const id = Number(btn.dataset.bookmarkId);
        const saved = toggleBookmark(id);
        btn.classList.toggle('saved', saved);
        btn.innerHTML = icons.bookmark(15, saved);
        btn.setAttribute('aria-label', saved ? 'Remove bookmark' : 'Save course');
        ctx.showToast(saved ? 'Saved to My Learning.' : 'Removed from My Learning.', 'success');
      });
    });
  }

  function renderList(list, hasFilter) {
    countEl.textContent = `Showing ${list.length} ${list.length === 1 ? 'course' : 'courses'}${
      filterState.category !== 'All' ? ` in ${filterState.category}` : ''
    }`;

    if (!list.length) {
      gridEl.className = '';
      gridEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">${icons.book(22)}</div>
          <h3>No matching courses found</h3>
          <p>${
            hasFilter
              ? 'Try clearing your search or choosing another subject or platform.'
              : 'The instructor has not published any courses yet. Please check back soon.'
          }</p>
          ${hasFilter ? `<button type="button" class="btn btn-secondary" id="emptyClearBtn">Show all courses</button>` : ''}
        </div>
      `;
      const emptyClear = document.getElementById('emptyClearBtn');
      if (emptyClear) emptyClear.addEventListener('click', resetFilters);
      return;
    }

    gridEl.className = 'course-grid';
    gridEl.innerHTML = list.map((c) => renderCourseCard(c)).join('');
    bindBookmarkButtons();
  }

  async function applyFilters(initialList = null) {
    const hasFilter = filterState.q || filterState.category !== 'All' || filterState.platform !== 'All';
    clearBtn.classList.toggle('hidden', !hasFilter);

    if (initialList && !hasFilter && filterState.sort === 'featured') {
      renderList(initialList, false);
      return;
    }

    const res = await api.getCourses({
      q: filterState.q,
      category: filterState.category,
      platform: filterState.platform,
      sort: filterState.sort,
    });
    renderList(res.courses || [], hasFilter);
  }

  function resetFilters() {
    filterState = { q: '', category: 'All', platform: 'All', sort: 'featured' };
    searchInput.value = '';
    platformSelect.value = 'All';
    sortSelect.value = 'featured';
    root.querySelectorAll('.category-tab').forEach((t) => {
      const active = t.dataset.category === 'All';
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', String(active));
    });
    applyFilters();
  }

  let debounceTimer;
  searchInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      filterState.q = searchInput.value.trim();
      applyFilters();
    }, 180);
  });

  platformSelect.addEventListener('change', () => {
    filterState.platform = platformSelect.value;
    applyFilters();
  });

  sortSelect.addEventListener('change', () => {
    filterState.sort = sortSelect.value;
    applyFilters();
  });

  root.querySelectorAll('.category-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      filterState.category = tab.dataset.category;
      root.querySelectorAll('.category-tab').forEach((t) => {
        const active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      applyFilters();
    });
  });

  clearBtn.addEventListener('click', resetFilters);

  await applyFilters(allPublished);
}
