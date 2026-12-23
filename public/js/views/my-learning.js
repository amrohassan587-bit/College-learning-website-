import { api } from '../api.js';
import { icons, renderStars } from '../icons.js';
import { escapeHtml, formatShortDate, getBookmarks, getStartedCourseIds, getCompletedItemIds, toggleBookmark } from '../storage.js';
import { renderCourseCard } from './catalog.js';

export async function renderMyLearningView(root, ctx) {
  const [coursesRes, ratingsRes] = await Promise.all([api.getCourses({}), api.getMyRatings()]);
  const courses = coursesRes.courses || [];
  const myRatings = ratingsRes.ratings || [];

  const startedIds = new Set(getStartedCourseIds());
  const bookmarkIds = new Set(getBookmarks());

  const inProgress = courses.filter((c) => {
    if (!startedIds.has(c.id)) return false;
    const done = getCompletedItemIds(c.id).length;
    return done > 0 && done < (c.itemCount || 0);
  });
  const completed = courses.filter((c) => {
    const done = getCompletedItemIds(c.id).length;
    return (c.itemCount || 0) > 0 && done >= c.itemCount;
  });
  const saved = courses.filter((c) => bookmarkIds.has(c.id));

  const hasAny = inProgress.length || completed.length || saved.length || myRatings.length;

  root.innerHTML = `
    <div class="page-header">
      <div class="container">
        <h1>My Learning</h1>
        <p>Track your course progress, revisit saved courses, and view the ratings you have shared.</p>
      </div>
    </div>

    <div class="container" style="padding-bottom: 72px;">
      ${
        !hasAny
          ? `<div class="empty-state">
              <div class="empty-state-icon">${icons.book(22)}</div>
              <h3>Your study shelf is empty</h3>
              <p>Open any course to mark lessons complete, bookmark courses for later, or submit a rating.</p>
              <a href="#/" class="btn btn-primary">Explore Courses</a>
            </div>`
          : `
            ${
              inProgress.length
                ? `<section class="section-block">
                    <h2 class="section-heading">In Progress <span class="section-count">${inProgress.length}</span></h2>
                    <div class="course-grid">${inProgress.map((c) => renderCourseCard(c)).join('')}</div>
                  </section>`
                : ''
            }
            ${
              saved.length
                ? `<section class="section-block">
                    <h2 class="section-heading">Saved Courses <span class="section-count">${saved.length}</span></h2>
                    <div class="course-grid">${saved.map((c) => renderCourseCard(c)).join('')}</div>
                  </section>`
                : ''
            }
            ${
              completed.length
                ? `<section class="section-block">
                    <h2 class="section-heading">Completed <span class="section-count">${completed.length}</span></h2>
                    <div class="course-grid">${completed.map((c) => renderCourseCard(c)).join('')}</div>
                  </section>`
                : ''
            }
            ${
              myRatings.length
                ? `<section class="section-block">
                    <h2 class="section-heading">Your Ratings <span class="section-count">${myRatings.length}</span></h2>
                    <div class="studio-table-wrap">
                      ${myRatings
                        .map(
                          (r) => `
                          <div class="mod-review-row">
                            <div>
                              <a href="#/course/${r.courseId}" style="font-family:var(--font-display); font-size:17px; font-weight:500;">
                                ${r.code ? `<span class="badge badge-code" style="margin-right:6px;">${escapeHtml(r.code)}</span>` : ''}${escapeHtml(r.title)}
                              </a>
                              <div style="margin:6px 0 4px;">${renderStars(r.rating, 14)}</div>
                              ${r.comment ? `<p class="review-comment">${escapeHtml(r.comment)}</p>` : ''}
                            </div>
                            <span class="review-date">${escapeHtml(formatShortDate(r.updatedAt))}</span>
                          </div>`
                        )
                        .join('')}
                    </div>
                  </section>`
                : ''
            }
          `
      }
    </div>
  `;

  root.querySelectorAll('[data-bookmark-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleBookmark(Number(btn.dataset.bookmarkId));
      ctx.showToast('Updated saved courses.', 'success');
      renderMyLearningView(root, ctx);
    });
  });
}
