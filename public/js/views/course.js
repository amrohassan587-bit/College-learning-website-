import { api } from '../api.js';
import { icons, renderStars } from '../icons.js';
import {
  escapeHtml,
  safeUrl,
  formatShortDate,
  getCompletedItemIds,
  toggleItemComplete,
  isBookmarked,
  toggleBookmark,
  getSavedStudentName,
  saveStudentName,
} from '../storage.js';

function getItemKindIcon(item) {
  if (item.itemType === 'file') {
    if ((item.mimeType || '').startsWith('video/')) return icons.play(13);
    if ((item.mimeType || '').startsWith('audio/')) return icons.headphones(13);
    return icons.file(13);
  }
  if (item.itemType === 'note') return icons.note(13);
  if (item.embedKind === 'iframe' || item.embedKind === 'video') return icons.play(13);
  return icons.external(13);
}

function getItemTypeLabel(item) {
  if (item.itemType === 'file') {
    const parts = [];
    if (item.fileSizeLabel) parts.push(item.fileSizeLabel);
    parts.push('File');
    return parts.join(' · ');
  }
  if (item.itemType === 'note') return item.duration || 'Reading note';
  return `${item.detectedPlatform || 'Link'}${item.duration ? ` · ${item.duration}` : ''}`;
}

function renderStageMedia(item, course) {
  if (!item) {
    return `
      <div class="external-stage">
        <div class="external-stage-icon">${icons.book(24)}</div>
        <h3>${escapeHtml(course.title)}</h3>
        <p>${escapeHtml(course.subtitle || 'Course syllabus and materials will appear here once added by the instructor.')}</p>
        ${
          course.externalUrl
            ? `<div class="external-stage-actions">
                <a href="${escapeHtml(safeUrl(course.externalUrl))}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-lg">
                  Open on ${escapeHtml(course.platform)} ${icons.external(15)}
                </a>
              </div>`
            : ''
        }
      </div>
    `;
  }

  if (item.itemType === 'note') {
    return `
      <div class="note-stage">
        <div class="note-stage-label">Study Notes · ${escapeHtml(item.moduleTitle)}</div>
        <h3>${escapeHtml(item.title)}</h3>
        <div class="note-content">${escapeHtml(item.contentText)}</div>
      </div>
    `;
  }

  if (item.itemType === 'link') {
    if (item.embedKind === 'iframe' && item.embedUrl) {
      return `
        <div class="player-frame-wrap">
          <iframe
            src="${escapeHtml(safeUrl(item.embedUrl))}"
            title="${escapeHtml(item.title)}"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowfullscreen
            referrerpolicy="strict-origin-when-cross-origin"
          ></iframe>
        </div>
      `;
    }
    if (item.embedKind === 'video' && item.embedUrl) {
      return `
        <div class="player-frame-wrap">
          <video controls preload="metadata" src="${escapeHtml(safeUrl(item.embedUrl))}"></video>
        </div>
      `;
    }
    if (item.embedKind === 'audio' && item.embedUrl) {
      return `
        <div class="audio-stage">
          <div class="external-stage-icon">${icons.headphones(24)}</div>
          <h3>${escapeHtml(item.title)}</h3>
          <audio controls preload="metadata" src="${escapeHtml(safeUrl(item.embedUrl))}"></audio>
        </div>
      `;
    }
    return `
      <div class="external-stage">
        <div class="external-stage-icon">${icons.globe(24)}</div>
        <h3>${escapeHtml(item.title)}</h3>
        <p>This lesson is hosted on <strong>${escapeHtml(item.detectedPlatform || course.platform)}</strong>. Launch it in a new tab to learn directly on the platform, then return here to mark it complete and rate the course.</p>
        <div class="external-stage-actions">
          <a href="${escapeHtml(safeUrl(item.url))}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-lg">
            Open on ${escapeHtml(item.detectedPlatform || course.platform)} ${icons.external(15)}
          </a>
        </div>
      </div>
    `;
  }

  // Uploaded file
  const mime = item.mimeType || '';
  const fUrl = safeUrl(item.fileUrl);
  const dlUrl = `${fUrl}${fUrl.includes('?') ? '&' : '?'}download=1`;

  if (mime.startsWith('video/')) {
    return `
      <div class="player-frame-wrap">
        <video controls preload="metadata" src="${escapeHtml(fUrl)}"></video>
      </div>
    `;
  }
  if (mime.startsWith('audio/')) {
    return `
      <div class="audio-stage">
        <div class="external-stage-icon">${icons.headphones(24)}</div>
        <h3>${escapeHtml(item.originalFilename || item.title)}</h3>
        <audio controls preload="metadata" src="${escapeHtml(fUrl)}"></audio>
      </div>
    `;
  }
  if (mime === 'application/pdf') {
    return `
      <div class="pdf-frame-wrap">
        <iframe src="${escapeHtml(fUrl)}" title="${escapeHtml(item.title)}"></iframe>
      </div>
    `;
  }
  if (mime.startsWith('image/')) {
    return `
      <div class="image-stage">
        <img src="${escapeHtml(fUrl)}" alt="${escapeHtml(item.title)}" />
      </div>
    `;
  }

  return `
    <div class="external-stage">
      <div class="external-stage-icon">${icons.file(24)}</div>
      <h3>${escapeHtml(item.originalFilename || item.title)}</h3>
      <p>Downloadable course material${item.fileSizeLabel ? ` (${escapeHtml(item.fileSizeLabel)})` : ''} uploaded by the instructor.</p>
      <div class="external-stage-actions">
        <a href="${escapeHtml(dlUrl)}" class="btn btn-primary btn-lg">
          ${icons.download(16)} Download Material
        </a>
      </div>
    </div>
  `;
}

export async function renderCourseView(root, courseId, ctx) {
  let data = await api.getCourse(courseId);
  let { course, items, reviews, ratingBreakdown, myReview } = data;
  document.title = `${course.title} — ScholarShelf`;

  let activeItemId = items.length ? items[0].id : null;
  let selectedStars = myReview ? myReview.rating : 0;

  function render() {
    const completedIds = getCompletedItemIds(course.id);
    const completedSet = new Set(completedIds.filter((id) => items.some((i) => i.id === id)));
    const pct = items.length > 0 ? Math.round((completedSet.size / items.length) * 100) : 0;
    const saved = isBookmarked(course.id);
    const activeIndex = items.findIndex((i) => i.id === activeItemId);
    const activeItem = activeIndex >= 0 ? items[activeIndex] : null;
    const prevItem = activeIndex > 0 ? items[activeIndex - 1] : null;
    const nextItem = activeIndex >= 0 && activeIndex < items.length - 1 ? items[activeIndex + 1] : null;
    const isActiveDone = activeItem ? completedSet.has(activeItem.id) : false;

    // Group items by moduleTitle while preserving order
    const groups = [];
    items.forEach((it) => {
      const m = it.moduleTitle || 'Course Content';
      const last = groups[groups.length - 1];
      if (!last || last.title !== m) groups.push({ title: m, items: [it] });
      else last.items.push(it);
    });

    const isAdmin = Boolean(ctx.state.meta.admin);

    root.innerHTML = `
      <div class="container course-page">
        <div class="breadcrumb-row">
          <a href="#/" class="back-link">${icons.arrowLeft(15)} Back to all courses</a>
          <div style="display:flex; gap:10px; align-items:center;">
            ${
              isAdmin
                ? `<a href="#/admin/course/${course.id}" class="btn btn-secondary btn-sm">${icons.edit(14)} Edit in Studio</a>`
                : ''
            }
            <button type="button" class="btn btn-secondary btn-sm" id="courseBookmarkBtn">
              ${icons.bookmark(14, saved)} ${saved ? 'Saved' : 'Save course'}
            </button>
          </div>
        </div>

        <header class="course-header">
          <div class="course-header-info">
            <div class="course-badges-row">
              ${course.code ? `<span class="badge badge-code">${escapeHtml(course.code)}</span>` : ''}
              <span class="badge badge-platform" data-platform="${escapeHtml(course.platform)}">${escapeHtml(course.platform)}</span>
              <span class="badge badge-code">${escapeHtml(course.category)}</span>
              ${course.status === 'draft' ? `<span class="badge badge-draft">Draft (hidden from students)</span>` : ''}
            </div>
            <h1 class="course-title">${escapeHtml(course.title)}</h1>
            ${course.subtitle ? `<p class="course-subtitle">${escapeHtml(course.subtitle)}</p>` : ''}
            <div class="course-meta-line">
              <span class="course-meta-item">${icons.user(14)} ${escapeHtml(course.instructor || 'Instructor')}</span>
              ${course.duration ? `<span class="course-meta-item">${icons.clock(14)} ${escapeHtml(course.duration)}</span>` : ''}
              <span class="course-meta-item">${icons.layers(14)} ${escapeHtml(course.level)}</span>
              <span class="course-meta-item rating-pill">
                ${icons.star(14, course.reviewCount > 0)}
                <strong>${course.reviewCount > 0 ? course.avgRating.toFixed(1) : 'New'}</strong>
                <span class="rating-count">(${course.reviewCount} ${course.reviewCount === 1 ? 'rating' : 'ratings'})</span>
              </span>
            </div>
          </div>
          ${
            course.externalUrl
              ? `<div class="course-header-actions">
                  <a href="${escapeHtml(safeUrl(course.externalUrl))}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
                    Open on ${escapeHtml(course.platform)} ${icons.external(14)}
                  </a>
                </div>`
              : ''
          }
        </header>

        <section class="player-layout" aria-label="Course player and syllabus">
          <div class="stage-card">
            ${renderStageMedia(activeItem, course)}
            ${
              activeItem
                ? `<div class="stage-body">
                    <div class="stage-body-header">
                      <div>
                        <div class="stage-lesson-module">${escapeHtml(activeItem.moduleTitle)}</div>
                        <h2 class="stage-lesson-title">${escapeHtml(activeItem.title)}</h2>
                      </div>
                      <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        ${
                          activeItem.itemType === 'file' && activeItem.fileUrl
                            ? `<a href="${escapeHtml(safeUrl(activeItem.fileUrl))}?download=1" class="btn btn-secondary btn-sm">
                                ${icons.download(14)} Download
                              </a>`
                            : ''
                        }
                        ${
                          activeItem.itemType === 'link' && activeItem.url
                            ? `<a href="${escapeHtml(safeUrl(activeItem.url))}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">
                                Open source ${icons.external(13)}
                              </a>`
                            : ''
                        }
                      </div>
                    </div>

                    ${
                      activeItem.itemType !== 'note' && activeItem.contentText
                        ? `<div class="stage-lesson-notes">${escapeHtml(activeItem.contentText)}</div>`
                        : ''
                    }

                    <div class="stage-nav-bar">
                      <button type="button" class="btn btn-secondary btn-sm btn-complete ${isActiveDone ? 'completed' : ''}" id="toggleActiveCompleteBtn">
                        ${icons.check(14)} ${isActiveDone ? 'Completed' : 'Mark as complete'}
                      </button>
                      <div style="display:flex; gap:8px;">
                        <button type="button" class="btn btn-ghost btn-sm" id="prevLessonBtn" ${!prevItem ? 'disabled' : ''}>
                          ${icons.arrowLeft(14)} Previous
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" id="nextLessonBtn" ${!nextItem ? 'disabled' : ''}>
                          Next ${icons.arrowRight(14)}
                        </button>
                      </div>
                    </div>
                  </div>`
                : ''
            }
          </div>

          <aside class="curriculum-card" aria-label="Course curriculum">
            <div class="curriculum-header">
              <div class="curriculum-header-row">
                <h2>Course Content</h2>
                <span class="curriculum-progress-text">${completedSet.size}/${items.length} done (${pct}%)</span>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            </div>
            <div class="curriculum-list">
              ${
                !items.length
                  ? `<div style="padding:20px; text-align:center; font-size:13.5px; color:var(--ink-muted);">No lessons or materials uploaded yet.</div>`
                  : groups
                      .map(
                        (g) => `
                        <div class="module-heading">${escapeHtml(g.title)}</div>
                        ${g.items
                          .map((it) => {
                            const done = completedSet.has(it.id);
                            const isActive = it.id === activeItemId;
                            return `
                              <div class="curriculum-item ${isActive ? 'active' : ''}" data-select-item="${it.id}" role="button" tabindex="0">
                                <button
                                  type="button"
                                  class="curriculum-check ${done ? 'done' : ''}"
                                  data-check-item="${it.id}"
                                  aria-label="${done ? 'Mark incomplete' : 'Mark complete'}"
                                >
                                  ${icons.check(11)}
                                </button>
                                <div class="curriculum-item-info">
                                  <div class="curriculum-item-title">${escapeHtml(it.title)}</div>
                                  <div class="curriculum-item-meta">
                                    ${getItemKindIcon(it)}
                                    <span>${escapeHtml(getItemTypeLabel(it))}</span>
                                  </div>
                                </div>
                              </div>
                            `;
                          })
                          .join('')}
                      `
                      )
                      .join('')
              }
            </div>
          </aside>
        </section>

        <section class="details-grid">
          <div class="content-panel">
            <h2>About this course</h2>
            <p class="overview-description">${escapeHtml(course.description || course.subtitle || 'No additional course description provided.')}</p>
            <div class="overview-facts">
              <div>
                <div class="fact-label">Platform</div>
                <div class="fact-value">${escapeHtml(course.platform)}</div>
              </div>
              <div>
                <div class="fact-label">Subject</div>
                <div class="fact-value">${escapeHtml(course.category)}</div>
              </div>
              <div>
                <div class="fact-label">Level</div>
                <div class="fact-value">${escapeHtml(course.level)}</div>
              </div>
              <div>
                <div class="fact-label">Instructor / Source</div>
                <div class="fact-value">${escapeHtml(course.instructor || 'Course Instructor')}</div>
              </div>
            </div>
          </div>

          <div class="content-panel" id="ratingsPanel">
            <h2>Student Ratings &amp; Reviews</h2>
            <div class="rating-summary">
              <div class="rating-big">
                <div class="rating-big-num">${course.reviewCount > 0 ? course.avgRating.toFixed(1) : '—'}</div>
                ${renderStars(course.avgRating, 14)}
                <div class="rating-big-count">${course.reviewCount} ${course.reviewCount === 1 ? 'review' : 'reviews'}</div>
              </div>
              <div class="rating-bars">
                ${[5, 4, 3, 2, 1]
                  .map((star) => {
                    const count = ratingBreakdown[star] || 0;
                    const barPct = course.reviewCount > 0 ? Math.round((count / course.reviewCount) * 100) : 0;
                    return `
                      <div class="rating-bar-row">
                        <span>${star}★</span>
                        <div class="rating-bar-track"><div class="rating-bar-fill" style="width:${barPct}%"></div></div>
                        <span style="text-align:right; color:var(--ink-muted);">${count}</span>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            </div>

            ${
              course.status === 'published'
                ? `<form class="rating-form" id="reviewForm">
                    <div class="rating-form-title">${myReview ? 'Update your rating' : 'Rate this course'}</div>
                    <div class="star-picker" role="radiogroup" aria-label="Select star rating">
                      ${[1, 2, 3, 4, 5]
                        .map(
                          (n) => `
                          <button
                            type="button"
                            class="star-pick-btn ${n <= selectedStars ? 'active' : ''}"
                            data-star-value="${n}"
                            aria-label="${n} ${n === 1 ? 'star' : 'stars'}"
                          >
                            ${icons.star(24, n <= selectedStars)}
                          </button>`
                        )
                        .join('')}
                      <span id="starPickLabel" style="font-size:13px; color:var(--ink-secondary); margin-left:6px;">
                        ${selectedStars ? `${selectedStars} / 5` : 'Choose rating'}
                      </span>
                    </div>
                    <div class="field">
                      <label class="field-label" for="reviewNameInput">Your name (optional)</label>
                      <input
                        id="reviewNameInput"
                        class="input"
                        type="text"
                        maxlength="60"
                        placeholder="e.g. Nadia K."
                        value="${escapeHtml(myReview?.studentName || getSavedStudentName())}"
                      />
                    </div>
                    <div class="field">
                      <label class="field-label" for="reviewCommentInput">Review (optional)</label>
                      <textarea
                        id="reviewCommentInput"
                        class="textarea"
                        style="min-height:80px;"
                        maxlength="1200"
                        placeholder="How helpful were these lectures and materials?"
                      >${escapeHtml(myReview?.comment || '')}</textarea>
                    </div>
                    <div id="reviewError" class="form-error hidden"></div>
                    <div>
                      <button type="submit" class="btn btn-primary btn-sm" id="submitReviewBtn">
                        ${myReview ? 'Update Rating' : 'Submit Rating'}
                      </button>
                    </div>
                  </form>`
                : ''
            }

            <div class="reviews-list">
              ${
                !reviews.length
                  ? `<p style="font-size:14px; color:var(--ink-muted);">Be the first student to rate this course.</p>`
                  : reviews
                      .map(
                        (r) => `
                        <article class="review-item">
                          <div class="review-header">
                            <span class="review-author">
                              ${escapeHtml(r.studentName)}
                              ${r.isMine ? `<span class="badge badge-platform">You</span>` : ''}
                            </span>
                            <span class="review-date">${escapeHtml(formatShortDate(r.updatedAt))}</span>
                          </div>
                          ${renderStars(r.rating, 13)}
                          ${r.comment ? `<p class="review-comment">${escapeHtml(r.comment)}</p>` : ''}
                        </article>
                      `
                      )
                      .join('')
              }
            </div>
          </div>
        </section>
      </div>
    `;

    // Bind events
    document.getElementById('courseBookmarkBtn').addEventListener('click', () => {
      const nowSaved = toggleBookmark(course.id);
      ctx.showToast(nowSaved ? 'Saved to My Learning.' : 'Removed from My Learning.', 'success');
      render();
    });

    root.querySelectorAll('[data-select-item]').forEach((el) => {
      const select = () => {
        activeItemId = Number(el.dataset.selectItem);
        render();
      };
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-check-item]')) return;
        select();
      });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          select();
        }
      });
    });

    root.querySelectorAll('[data-check-item]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleItemComplete(course.id, Number(btn.dataset.checkItem));
        render();
      });
    });

    const completeBtn = document.getElementById('toggleActiveCompleteBtn');
    if (completeBtn && activeItem) {
      completeBtn.addEventListener('click', () => {
        const updated = toggleItemComplete(course.id, activeItem.id);
        if (updated.includes(activeItem.id)) {
          ctx.showToast('Lesson marked complete.', 'success');
        }
        render();
      });
    }

    const prevBtn = document.getElementById('prevLessonBtn');
    if (prevBtn && prevItem) {
      prevBtn.addEventListener('click', () => {
        activeItemId = prevItem.id;
        render();
      });
    }

    const nextBtn = document.getElementById('nextLessonBtn');
    if (nextBtn && nextItem) {
      nextBtn.addEventListener('click', () => {
        activeItemId = nextItem.id;
        render();
      });
    }

    // Star picker & rating form
    const starBtns = root.querySelectorAll('[data-star-value]');
    const starLabel = document.getElementById('starPickLabel');
    starBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedStars = Number(btn.dataset.starValue);
        starBtns.forEach((b) => {
          const val = Number(b.dataset.starValue);
          const active = val <= selectedStars;
          b.classList.toggle('active', active);
          b.innerHTML = icons.star(24, active);
        });
        if (starLabel) starLabel.textContent = `${selectedStars} / 5`;
      });
    });

    const reviewForm = document.getElementById('reviewForm');
    if (reviewForm) {
      reviewForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = document.getElementById('reviewError');
        errEl.classList.add('hidden');
        if (!selectedStars) {
          errEl.textContent = 'Please select a star rating from 1 to 5.';
          errEl.classList.remove('hidden');
          return;
        }
        const studentName = document.getElementById('reviewNameInput').value.trim();
        const comment = document.getElementById('reviewCommentInput').value.trim();
        saveStudentName(studentName);

        const submitBtn = document.getElementById('submitReviewBtn');
        submitBtn.disabled = true;
        try {
          await api.submitReview(course.id, { rating: selectedStars, studentName, comment });
          ctx.showToast(myReview ? 'Your rating was updated.' : 'Thanks for rating this course!', 'success');
          data = await api.getCourse(course.id);
          ({ course, items, reviews, ratingBreakdown, myReview } = data);
          selectedStars = myReview ? myReview.rating : selectedStars;
          render();
        } catch (err) {
          errEl.textContent = err.message;
          errEl.classList.remove('hidden');
          submitBtn.disabled = false;
        }
      });
    }
  }

  render();
}
