import { api } from '../api.js';
import { icons, renderStars } from '../icons.js';
import { escapeHtml, safeUrl, formatShortDate } from '../storage.js';

let studioTab = 'courses'; // 'courses' | 'reviews' | 'security'

function renderAuthGate(root, ctx, setupRequired) {
  root.innerHTML = `
    <div class="auth-page">
      <div class="auth-card">
        <div class="auth-icon">${setupRequired ? icons.shield(20) : icons.lock(20)}</div>
        <h1>${setupRequired ? 'Claim Owner Account' : 'Instructor Sign In'}</h1>
        <p>${
          setupRequired
            ? 'Set up the single owner account for ScholarShelf. Only you will be able to upload courses, add files, and manage the catalog.'
            : 'This area is restricted to the site owner. Students can browse, take, and rate published courses without signing in.'
        }</p>

        ${
          setupRequired
            ? `<div class="auth-notice">
                This one-time setup locks permanently as soon as you create your account. Choose a strong password (8+ characters).
              </div>`
            : ''
        }

        <form id="authGateForm" class="auth-form">
          ${
            setupRequired
              ? `<div class="field">
                  <label class="field-label" for="authNameInput">Your name</label>
                  <input id="authNameInput" class="input" type="text" required placeholder="e.g. Prof. Amro Hassan" />
                </div>`
              : ''
          }
          <div class="field">
            <label class="field-label" for="authEmailInput">Email address</label>
            <input id="authEmailInput" class="input" type="email" required autocomplete="email" placeholder="you@university.edu" />
          </div>
          <div class="field">
            <label class="field-label" for="authPasswordInput">Password</label>
            <input
              id="authPasswordInput"
              class="input"
              type="password"
              required
              minlength="${setupRequired ? 8 : 1}"
              autocomplete="${setupRequired ? 'new-password' : 'current-password'}"
              placeholder="${setupRequired ? 'At least 8 characters' : 'Enter your password'}"
            />
          </div>
          <div id="authError" class="form-error hidden"></div>
          <button type="submit" class="btn btn-primary btn-lg" id="authSubmitBtn">
            ${setupRequired ? 'Create Owner Account & Enter Studio' : 'Sign In to Studio'}
          </button>
          <a href="#/" class="btn btn-ghost btn-sm" style="margin-top:4px;">${icons.arrowLeft(14)} Back to Student Library</a>
        </form>
      </div>
    </div>
  `;

  document.getElementById('authGateForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('authError');
    const btn = document.getElementById('authSubmitBtn');
    errEl.classList.add('hidden');
    btn.disabled = true;

    try {
      const email = document.getElementById('authEmailInput').value.trim();
      const password = document.getElementById('authPasswordInput').value;
      if (setupRequired) {
        const name = document.getElementById('authNameInput').value.trim();
        await api.setupOwner({ name, email, password });
        ctx.showToast('Owner account created! Upload controls are now unlocked for you.', 'success');
      } else {
        await api.login({ email, password });
        ctx.showToast('Welcome back to Instructor Studio.', 'success');
      }
      await ctx.refreshMeta();
      await renderAdminView(root, ctx);
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
      btn.disabled = false;
    }
  });
}

async function renderCourseEditor(root, ctx, editingCourseId) {
  const { platforms, categories, levels, coverPresets } = ctx.state.meta;
  let course = {
    id: null,
    code: '',
    title: '',
    subtitle: '',
    description: '',
    category: categories[0] || 'Computer Science',
    level: 'All Levels',
    platform: 'YouTube',
    instructor: ctx.state.meta.admin?.name || '',
    duration: '',
    externalUrl: '',
    coverUrl: coverPresets[0]?.url || '/assets/covers/cs.jpg',
    status: 'published',
    featured: false,
  };
  let items = [];
  let addMode = 'link'; // 'link' | 'file' | 'note'
  let selectedFile = null;

  if (editingCourseId) {
    const data = await api.getCourse(editingCourseId);
    course = { ...data.course };
    items = data.items || [];
  }

  function renderEditor() {
    const isNew = !course.id;
    root.innerHTML = `
      <div class="page-header">
        <div class="container studio-top">
          <div>
            <a href="#/admin" class="back-link" style="margin-bottom:8px;">${icons.arrowLeft(14)} Back to Studio</a>
            <h1>${isNew ? 'Add New Course' : `Edit Course${course.code ? ` · ${escapeHtml(course.code)}` : ''}`}</h1>
            <p>${
              isNew
                ? 'Paste a course URL from any platform (YouTube, Coursera, Udemy, edX, MIT OCW, Google Drive, etc.) or create a self-hosted course for your own uploaded files.'
                : 'Update course details, change cover artwork, or upload videos, PDFs, slides, and links.'
            }</p>
          </div>
          ${
            !isNew
              ? `<div style="display:flex; gap:10px; flex-wrap:wrap;">
                  <a href="#/course/${course.id}" class="btn btn-secondary">${icons.eye(14)} Preview as Student</a>
                  <button type="button" class="btn btn-danger" id="deleteCourseBtn">${icons.trash(14)} Delete</button>
                </div>`
              : ''
          }
        </div>
      </div>

      <div class="container studio-page">
        <div class="editor-layout">
          <div class="editor-panel">
            <h2>Course Details</h2>
            <form id="courseMetaForm" style="display:flex; flex-direction:column; gap:16px;">
              <div class="form-grid">
                <div class="field span-2">
                  <label class="field-label" for="cTitle">Course Title *</label>
                  <input id="cTitle" class="input" type="text" required maxlength="180" value="${escapeHtml(course.title)}" placeholder="e.g. Data Structures & Algorithms" />
                </div>

                <div class="field span-2">
                  <label class="field-label" for="cExternalUrl">Course Link (any platform — optional)</label>
                  <input id="cExternalUrl" class="input" type="url" value="${escapeHtml(course.externalUrl)}" placeholder="https://www.youtube.com/watch?v=... or Coursera / Udemy / edX / Drive link" />
                  <div id="urlDetectFeedback" class="hidden"></div>
                </div>

                <div class="field">
                  <label class="field-label" for="cPlatform">Platform</label>
                  <select id="cPlatform" class="select">
                    ${platforms
                      .map((p) => `<option value="${escapeHtml(p)}" ${course.platform === p ? 'selected' : ''}>${escapeHtml(p)}</option>`)
                      .join('')}
                  </select>
                </div>

                <div class="field">
                  <label class="field-label" for="cCode">Course Code</label>
                  <input id="cCode" class="input" type="text" maxlength="30" value="${escapeHtml(course.code)}" placeholder="e.g. CS 201" />
                </div>

                <div class="field">
                  <label class="field-label" for="cCategory">Subject</label>
                  <select id="cCategory" class="select">
                    ${categories
                      .map((c) => `<option value="${escapeHtml(c)}" ${course.category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`)
                      .join('')}
                  </select>
                </div>

                <div class="field">
                  <label class="field-label" for="cLevel">Level</label>
                  <select id="cLevel" class="select">
                    ${levels
                      .map((l) => `<option value="${escapeHtml(l)}" ${course.level === l ? 'selected' : ''}>${escapeHtml(l)}</option>`)
                      .join('')}
                  </select>
                </div>

                <div class="field">
                  <label class="field-label" for="cInstructor">Instructor / Source</label>
                  <input id="cInstructor" class="input" type="text" maxlength="140" value="${escapeHtml(course.instructor)}" placeholder="e.g. Prof. Sarah Ahmed" />
                </div>

                <div class="field">
                  <label class="field-label" for="cDuration">Duration</label>
                  <input id="cDuration" class="input" type="text" maxlength="60" value="${escapeHtml(course.duration)}" placeholder="e.g. 8 weeks / 12 hours" />
                </div>

                <div class="field span-2">
                  <label class="field-label" for="cSubtitle">Short Summary</label>
                  <input id="cSubtitle" class="input" type="text" maxlength="280" value="${escapeHtml(course.subtitle)}" placeholder="One-line overview shown on the course card" />
                </div>

                <div class="field span-2">
                  <label class="field-label" for="cDescription">Full Course Description</label>
                  <textarea id="cDescription" class="textarea" maxlength="5000" placeholder="What will students learn, prerequisites, grading tips, or recommended pace…">${escapeHtml(course.description)}</textarea>
                </div>

                <div class="field span-2">
                  <label class="field-label">Cover Artwork</label>
                  <div class="cover-picker-grid" style="margin-bottom:10px;">
                    ${coverPresets
                      .map(
                        (p) => `
                        <button type="button" class="cover-preset ${course.coverUrl === p.url ? 'selected' : ''}" data-preset-url="${escapeHtml(p.url)}" title="${escapeHtml(p.label)}">
                          <img src="${escapeHtml(p.url)}" alt="${escapeHtml(p.label)}" />
                        </button>`
                      )
                      .join('')}
                  </div>
                  <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
                    <input id="cCoverUrl" class="input" style="flex:1; min-width:200px;" type="text" value="${escapeHtml(course.coverUrl)}" placeholder="/assets/covers/cs.jpg or https://..." />
                    <label class="btn btn-secondary btn-sm" style="position:relative; overflow:hidden;">
                      ${icons.upload(14)} Upload Image
                      <input type="file" id="cCoverFileInput" accept=".png,.jpg,.jpeg,.webp" style="position:absolute; inset:0; opacity:0; cursor:pointer;" />
                    </label>
                  </div>
                </div>

                <div class="field">
                  <label class="field-label" for="cStatus">Visibility</label>
                  <select id="cStatus" class="select">
                    <option value="published" ${course.status === 'published' ? 'selected' : ''}>Published (visible to students)</option>
                    <option value="draft" ${course.status === 'draft' ? 'selected' : ''}>Draft (only you can see)</option>
                  </select>
                </div>

                <div class="field" style="justify-content:center;">
                  <label style="display:inline-flex; align-items:center; gap:8px; cursor:pointer; font-size:14px; margin-top:20px;">
                    <input type="checkbox" id="cFeatured" ${course.featured ? 'checked' : ''} style="width:16px; height:16px; accent-color:var(--accent);" />
                    <span>Feature at top of catalog</span>
                  </label>
                </div>
              </div>

              <div id="courseFormError" class="form-error hidden"></div>

              <div style="display:flex; gap:10px; align-items:center; padding-top:6px;">
                <button type="submit" class="btn btn-primary" id="saveCourseBtn">
                  ${isNew ? 'Create Course & Continue' : 'Save Changes'}
                </button>
                <a href="#/admin" class="btn btn-ghost">Cancel</a>
              </div>
            </form>
          </div>

          <div class="editor-panel">
            <h2>Lessons &amp; Uploaded Materials</h2>
            ${
              isNew
                ? `<div class="empty-state" style="padding:36px 20px;">
                    <div class="empty-state-icon">${icons.upload(20)}</div>
                    <h3>Save course first</h3>
                    <p>Click <strong>Create Course &amp; Continue</strong> on the left, then upload PDFs, videos, slides, notes, or additional links right here.</p>
                  </div>`
                : `
                  <div class="item-type-tabs" role="tablist">
                    <button type="button" class="item-type-btn ${addMode === 'link' ? 'active' : ''}" data-item-mode="link">Link / Video</button>
                    <button type="button" class="item-type-btn ${addMode === 'file' ? 'active' : ''}" data-item-mode="file">Upload File</button>
                    <button type="button" class="item-type-btn ${addMode === 'note' ? 'active' : ''}" data-item-mode="note">Reading Note</button>
                  </div>

                  <form id="addItemForm" style="display:flex; flex-direction:column; gap:12px;">
                    <div class="form-grid">
                      <div class="field">
                        <label class="field-label" for="itemModule">Module / Week</label>
                        <input id="itemModule" class="input" type="text" placeholder="e.g. Week 1 · Intro" value="Course Content" />
                      </div>
                      <div class="field">
                        <label class="field-label" for="itemDuration">Duration (optional)</label>
                        <input id="itemDuration" class="input" type="text" placeholder="e.g. 24m / 12 slides" />
                      </div>
                    </div>

                    <div class="field">
                      <label class="field-label" for="itemTitle">Lesson / Material Title *</label>
                      <input id="itemTitle" class="input" type="text" placeholder="${
                        addMode === 'file' ? 'e.g. Lecture 1 Slides (optional, uses filename)' : 'e.g. Lecture 1 — Overview'
                      }" ${addMode === 'file' ? '' : 'required'} />
                    </div>

                    ${
                      addMode === 'link'
                        ? `<div class="field">
                            <label class="field-label" for="itemUrl">URL (YouTube, Vimeo, Drive, Coursera, Udemy, etc.) *</label>
                            <input id="itemUrl" class="input" type="url" required placeholder="https://..." />
                            <div id="itemUrlDetect" class="hidden"></div>
                          </div>
                          <div class="field">
                            <label class="field-label" for="itemNotes">Optional description / study tip</label>
                            <textarea id="itemNotes" class="textarea" style="min-height:70px;" placeholder="What students should pay attention to…"></textarea>
                          </div>`
                        : ''
                    }

                    ${
                      addMode === 'file'
                        ? `<div class="upload-zone" id="materialDropZone">
                            <input type="file" id="itemFileInput" accept=".pdf,.mp4,.webm,.mov,.mp3,.wav,.m4a,.ogg,.png,.jpg,.jpeg,.webp,.gif,.txt,.md,.csv,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.zip,.ipynb,.py,.json" />
                            <div class="upload-zone-title" id="selectedFileLabel">Drop a file here or click to browse</div>
                            <div class="upload-zone-hint">PDF, MP4/WebM video, MP3 audio, PPTX, DOCX, XLSX, ZIP, images, notes (up to 100 MB)</div>
                          </div>
                          <div class="field">
                            <label class="field-label" for="itemNotes">Optional material notes</label>
                            <textarea id="itemNotes" class="textarea" style="min-height:66px;" placeholder="Instructions or assignment deadlines…"></textarea>
                          </div>`
                        : ''
                    }

                    ${
                      addMode === 'note'
                        ? `<div class="field">
                            <label class="field-label" for="itemNotes">Study Note Content *</label>
                            <textarea id="itemNotes" class="textarea" style="min-height:140px;" required placeholder="Write summaries, key formulas, reading lists, or exam prep reminders…"></textarea>
                          </div>`
                        : ''
                    }

                    <div id="addItemError" class="form-error hidden"></div>
                    <button type="submit" class="btn btn-primary btn-sm" id="addItemSubmitBtn">
                      ${icons.plus(14)} ${addMode === 'file' ? 'Upload & Add Material' : addMode === 'note' ? 'Add Reading Note' : 'Add Link / Video'}
                    </button>
                  </form>

                  <div class="studio-items-list">
                    ${
                      !items.length
                        ? `<p style="font-size:13.5px; color:var(--ink-muted); text-align:center; padding:16px 0;">No items yet. Add your first lecture link, file upload, or note above.</p>`
                        : items
                            .map(
                              (it, idx) => `
                              <div class="studio-item-row">
                                <div class="studio-item-main">
                                  <div class="studio-item-title">${escapeHtml(it.title)}</div>
                                  <div class="studio-item-sub">
                                    ${escapeHtml(it.moduleTitle)} ·
                                    ${
                                      it.itemType === 'file'
                                        ? `Uploaded file (${escapeHtml(it.fileSizeLabel || 'file')})`
                                        : it.itemType === 'note'
                                          ? 'Reading note'
                                          : escapeHtml(it.detectedPlatform || 'Link')
                                    }
                                    ${it.duration ? ` · ${escapeHtml(it.duration)}` : ''}
                                  </div>
                                </div>
                                <div style="display:flex; gap:2px; flex-shrink:0;">
                                  <button type="button" class="btn-icon" data-move-up="${it.id}" ${idx === 0 ? 'disabled' : ''} title="Move up">${icons.up(14)}</button>
                                  <button type="button" class="btn-icon" data-move-down="${it.id}" ${idx === items.length - 1 ? 'disabled' : ''} title="Move down">${icons.down(14)}</button>
                                  <button type="button" class="btn-icon danger" data-delete-item="${it.id}" title="Delete item">${icons.trash(14)}</button>
                                </div>
                              </div>`
                            )
                            .join('')
                    }
                  </div>
                `
            }
          </div>
        </div>
      </div>
    `;

    // Bind Course Metadata form
    const cExternalUrl = document.getElementById('cExternalUrl');
    const cPlatform = document.getElementById('cPlatform');
    const urlFeedback = document.getElementById('urlDetectFeedback');

    let detectTimer;
    cExternalUrl.addEventListener('input', () => {
      clearTimeout(detectTimer);
      const val = cExternalUrl.value.trim();
      if (!val) {
        urlFeedback.classList.add('hidden');
        return;
      }
      detectTimer = setTimeout(async () => {
        try {
          const info = await api.detectUrl(val);
          if (info.valid) {
            cPlatform.value = info.platform;
            urlFeedback.className = 'url-detect-pill';
            urlFeedback.textContent =
              info.embedKind === 'iframe'
                ? `Detected ${info.platform} — inline video/file player enabled automatically`
                : `Detected ${info.platform} — students get a clean launcher link`;
          } else {
            urlFeedback.classList.add('hidden');
          }
        } catch {
          urlFeedback.classList.add('hidden');
        }
      }, 280);
    });

    root.querySelectorAll('[data-preset-url]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const url = btn.dataset.presetUrl;
        course.coverUrl = url;
        document.getElementById('cCoverUrl').value = url;
        root.querySelectorAll('[data-preset-url]').forEach((b) => b.classList.toggle('selected', b === btn));
      });
    });

    document.getElementById('cCoverFileInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const res = course.id ? await api.uploadCourseCover(course.id, file) : await api.uploadCoverNew(file);
        course.coverUrl = res.coverUrl;
        document.getElementById('cCoverUrl').value = res.coverUrl;
        root.querySelectorAll('[data-preset-url]').forEach((b) => b.classList.remove('selected'));
        ctx.showToast('Cover image uploaded.', 'success');
      } catch (err) {
        ctx.showToast(err.message, 'error');
      }
    });

    document.getElementById('courseMetaForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('courseFormError');
      errEl.classList.add('hidden');
      const saveBtn = document.getElementById('saveCourseBtn');
      saveBtn.disabled = true;

      const payload = {
        title: document.getElementById('cTitle').value.trim(),
        externalUrl: cExternalUrl.value.trim(),
        platform: cPlatform.value,
        code: document.getElementById('cCode').value.trim(),
        category: document.getElementById('cCategory').value,
        level: document.getElementById('cLevel').value,
        instructor: document.getElementById('cInstructor').value.trim(),
        duration: document.getElementById('cDuration').value.trim(),
        subtitle: document.getElementById('cSubtitle').value.trim(),
        description: document.getElementById('cDescription').value.trim(),
        coverUrl: document.getElementById('cCoverUrl').value.trim(),
        status: document.getElementById('cStatus').value,
        featured: document.getElementById('cFeatured').checked,
      };

      try {
        if (isNew) {
          const res = await api.createCourse(payload);
          ctx.showToast('Course created! Now you can upload files or add more lessons.', 'success');
          ctx.navigate(`#/admin/course/${res.course.id}`);
        } else {
          const res = await api.updateCourse(course.id, payload);
          course = { ...res.course };
          ctx.showToast('Course details saved.', 'success');
          saveBtn.disabled = false;
        }
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
        saveBtn.disabled = false;
      }
    });

    const deleteCourseBtn = document.getElementById('deleteCourseBtn');
    if (deleteCourseBtn) {
      deleteCourseBtn.addEventListener('click', async () => {
        const ok = await ctx.confirmDialog({
          title: 'Delete this course?',
          message: `"${course.title}" along with all uploaded files and student reviews will be permanently removed.`,
          confirmText: 'Delete Course',
          danger: true,
        });
        if (!ok) return;
        try {
          await api.deleteCourse(course.id);
          ctx.showToast('Course deleted.', 'success');
          ctx.navigate('#/admin');
        } catch (err) {
          ctx.showToast(err.message, 'error');
        }
      });
    }

    // Bind item adder if course exists
    if (!isNew) {
      root.querySelectorAll('[data-item-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          addMode = btn.dataset.itemMode;
          selectedFile = null;
          renderEditor();
        });
      });

      const itemUrlInput = document.getElementById('itemUrl');
      const itemUrlDetect = document.getElementById('itemUrlDetect');
      if (itemUrlInput && itemUrlDetect) {
        let t;
        itemUrlInput.addEventListener('input', () => {
          clearTimeout(t);
          const v = itemUrlInput.value.trim();
          if (!v) return itemUrlDetect.classList.add('hidden');
          t = setTimeout(async () => {
            try {
              const info = await api.detectUrl(v);
              if (info.valid) {
                itemUrlDetect.className = 'url-detect-pill';
                itemUrlDetect.textContent =
                  info.embedKind === 'iframe'
                    ? `${info.platform} — will embed inline for students`
                    : `${info.platform} — opens as external course link`;
              }
            } catch {
              itemUrlDetect.classList.add('hidden');
            }
          }, 260);
        });
      }

      const fileInput = document.getElementById('itemFileInput');
      const dropZone = document.getElementById('materialDropZone');
      const fileLabel = document.getElementById('selectedFileLabel');
      if (fileInput && dropZone && fileLabel) {
        const updateFileUI = (f) => {
          selectedFile = f;
          if (f) {
            const mb = (f.size / (1024 * 1024)).toFixed(2);
            fileLabel.textContent = `${f.name} (${mb} MB)`;
          } else {
            fileLabel.textContent = 'Drop a file here or click to browse';
          }
        };
        fileInput.addEventListener('change', () => updateFileUI(fileInput.files?.[0] || null));
        ['dragenter', 'dragover'].forEach((ev) =>
          dropZone.addEventListener(ev, (e) => {
            e.preventDefault();
            dropZone.classList.add('dragover');
          })
        );
        ['dragleave', 'drop'].forEach((ev) =>
          dropZone.addEventListener(ev, (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragover');
          })
        );
        dropZone.addEventListener('drop', (e) => {
          const f = e.dataTransfer?.files?.[0];
          if (f) updateFileUI(f);
        });
      }

      document.getElementById('addItemForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = document.getElementById('addItemError');
        const submitBtn = document.getElementById('addItemSubmitBtn');
        errEl.classList.add('hidden');
        submitBtn.disabled = true;

        const fd = new FormData();
        fd.append('itemType', addMode);
        fd.append('moduleTitle', document.getElementById('itemModule').value.trim() || 'Course Content');
        fd.append('duration', document.getElementById('itemDuration').value.trim());
        fd.append('title', document.getElementById('itemTitle').value.trim());
        const notesEl = document.getElementById('itemNotes');
        if (notesEl) fd.append('contentText', notesEl.value.trim());

        if (addMode === 'link') {
          fd.append('url', document.getElementById('itemUrl').value.trim());
        } else if (addMode === 'file') {
          if (!selectedFile) {
            errEl.textContent = 'Please select a file to upload.';
            errEl.classList.remove('hidden');
            submitBtn.disabled = false;
            return;
          }
          fd.append('file', selectedFile);
        }

        try {
          const res = await api.addCourseItem(course.id, fd);
          items.push(res.item);
          selectedFile = null;
          ctx.showToast(addMode === 'file' ? 'File uploaded to course.' : 'Lesson added to course.', 'success');
          renderEditor();
        } catch (err) {
          errEl.textContent = err.message;
          errEl.classList.remove('hidden');
          submitBtn.disabled = false;
        }
      });

      const reorder = async (idx, delta) => {
        const target = idx + delta;
        if (target < 0 || target >= items.length) return;
        const copy = [...items];
        const [moved] = copy.splice(idx, 1);
        copy.splice(target, 0, moved);
        items = copy;
        renderEditor();
        try {
          await api.reorderCourseItems(course.id, items.map((i) => i.id));
        } catch (err) {
          ctx.showToast(err.message, 'error');
        }
      };

      root.querySelectorAll('[data-move-up]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = items.findIndex((i) => i.id === Number(btn.dataset.moveUp));
          reorder(idx, -1);
        });
      });

      root.querySelectorAll('[data-move-down]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = items.findIndex((i) => i.id === Number(btn.dataset.moveDown));
          reorder(idx, 1);
        });
      });

      root.querySelectorAll('[data-delete-item]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = Number(btn.dataset.deleteItem);
          const item = items.find((i) => i.id === id);
          const ok = await ctx.confirmDialog({
            title: 'Remove this item?',
            message: `"${item?.title || 'This item'}" will be removed from the course${item?.itemType === 'file' ? ' and its uploaded file will be deleted' : ''}.`,
            confirmText: 'Remove',
            danger: true,
          });
          if (!ok) return;
          try {
            await api.deleteCourseItem(id);
            items = items.filter((i) => i.id !== id);
            ctx.showToast('Item removed.', 'success');
            renderEditor();
          } catch (err) {
            ctx.showToast(err.message, 'error');
          }
        });
      });
    }
  }

  renderEditor();
}

export async function renderAdminView(root, ctx) {
  await ctx.refreshMeta();
  const { admin, setupRequired } = ctx.state.meta;

  if (!admin) {
    renderAuthGate(root, ctx, setupRequired);
    return;
  }

  const hashPath = (window.location.hash || '').replace(/^#/, '');
  if (hashPath === '/admin/new') {
    await renderCourseEditor(root, ctx, null);
    return;
  }
  if (hashPath.startsWith('/admin/course/')) {
    const id = Number(hashPath.split('/')[3]);
    await renderCourseEditor(root, ctx, id);
    return;
  }

  const [stats, coursesRes] = await Promise.all([api.getAdminStats(), api.getCourses({ includeDrafts: 1, sort: 'newest' })]);
  let courses = coursesRes.courses || [];
  let recentReviews = stats.recentReviews || [];

  function renderStudio() {
    root.innerHTML = `
      <div class="page-header">
        <div class="container studio-top">
          <div>
            <h1>Instructor Studio</h1>
            <p>Only you can upload courses, manage files, publish drafts, and moderate student ratings.</p>
          </div>
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <a href="#/" class="btn btn-secondary">${icons.eye(14)} View Student Site</a>
            <a href="#/admin/new" class="btn btn-primary" id="newCourseBtn">${icons.plus(15)} Add Course</a>
          </div>
        </div>
      </div>

      <div class="container studio-page">
        <div class="stats-strip">
          <div class="stat-tile">
            <div class="stat-tile-label">Published Courses</div>
            <div class="stat-tile-value">${stats.courses.published}</div>
          </div>
          <div class="stat-tile">
            <div class="stat-tile-label">Drafts</div>
            <div class="stat-tile-value">${stats.courses.drafts}</div>
          </div>
          <div class="stat-tile">
            <div class="stat-tile-label">Lessons &amp; Files</div>
            <div class="stat-tile-value">${stats.items}</div>
          </div>
          <div class="stat-tile">
            <div class="stat-tile-label">Avg. Student Rating</div>
            <div class="stat-tile-value">${stats.reviews.count > 0 ? stats.reviews.avgRating.toFixed(1) : '—'}</div>
          </div>
        </div>

        <div class="studio-tabs" role="tablist">
          <button type="button" class="studio-tab ${studioTab === 'courses' ? 'active' : ''}" data-studio-tab="courses">Courses (${courses.length})</button>
          <button type="button" class="studio-tab ${studioTab === 'reviews' ? 'active' : ''}" data-studio-tab="reviews">Student Reviews (${recentReviews.length})</button>
          <button type="button" class="studio-tab ${studioTab === 'security' ? 'active' : ''}" data-studio-tab="security">Owner Account</button>
        </div>

        <div id="studioTabBody"></div>
      </div>
    `;

    root.querySelectorAll('[data-studio-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        studioTab = btn.dataset.studioTab;
        renderStudio();
      });
    });

    const body = document.getElementById('studioTabBody');

    if (studioTab === 'courses') {
      if (!courses.length) {
        body.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon">${icons.upload(20)}</div>
            <h3>No courses yet</h3>
            <p>Add your first course from YouTube, Coursera, Udemy, edX, MIT OCW, or upload your own college lectures and PDFs.</p>
            <a href="#/admin/new" class="btn btn-primary">${icons.plus(15)} Add First Course</a>
          </div>
        `;
        return;
      }

      body.innerHTML = `
        <div class="studio-table-wrap">
          ${courses
            .map(
              (c) => `
              <div class="studio-course-row">
                <img src="${escapeHtml(safeUrl(c.coverUrl))}" alt="" class="studio-thumb" />
                <div class="studio-course-info">
                  <h3>${escapeHtml(c.title)}</h3>
                  <div class="studio-course-meta">
                    ${c.code ? `<span class="badge badge-code">${escapeHtml(c.code)}</span>` : ''}
                    <span class="badge badge-platform" data-platform="${escapeHtml(c.platform)}">${escapeHtml(c.platform)}</span>
                    <span class="badge ${c.status === 'published' ? 'badge-published' : 'badge-draft'}">${c.status === 'published' ? 'Published' : 'Draft'}</span>
                    <span>${c.itemCount} items</span>
                    <span>${c.reviewCount > 0 ? `★ ${c.avgRating.toFixed(1)} (${c.reviewCount})` : 'No ratings'}</span>
                  </div>
                </div>
                <div class="studio-row-actions">
                  <button type="button" class="btn btn-ghost btn-sm" data-toggle-status="${c.id}">
                    ${c.status === 'published' ? 'Unpublish' : 'Publish'}
                  </button>
                  <a href="#/admin/course/${c.id}" class="btn btn-secondary btn-sm">${icons.edit(13)} Manage</a>
                  <button type="button" class="btn-icon danger" data-delete-course="${c.id}" title="Delete course">${icons.trash(14)}</button>
                </div>
              </div>`
            )
            .join('')}
        </div>
      `;

      body.querySelectorAll('[data-toggle-status]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = Number(btn.dataset.toggleStatus);
          const course = courses.find((c) => c.id === id);
          if (!course) return;
          const nextStatus = course.status === 'published' ? 'draft' : 'published';
          try {
            const res = await api.updateCourse(id, { status: nextStatus });
            courses = courses.map((c) => (c.id === id ? res.course : c));
            stats.courses.published = courses.filter((c) => c.status === 'published').length;
            stats.courses.drafts = courses.filter((c) => c.status === 'draft').length;
            ctx.showToast(nextStatus === 'published' ? 'Course published for students.' : 'Course moved to drafts.', 'success');
            renderStudio();
          } catch (err) {
            ctx.showToast(err.message, 'error');
          }
        });
      });

      body.querySelectorAll('[data-delete-course]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = Number(btn.dataset.deleteCourse);
          const course = courses.find((c) => c.id === id);
          const ok = await ctx.confirmDialog({
            title: 'Delete course?',
            message: `Permanently delete "${course?.title || 'this course'}" and all its uploaded materials and reviews?`,
            confirmText: 'Delete',
            danger: true,
          });
          if (!ok) return;
          try {
            await api.deleteCourse(id);
            courses = courses.filter((c) => c.id !== id);
            stats.courses.published = courses.filter((c) => c.status === 'published').length;
            stats.courses.drafts = courses.filter((c) => c.status === 'draft').length;
            ctx.showToast('Course deleted.', 'success');
            renderStudio();
          } catch (err) {
            ctx.showToast(err.message, 'error');
          }
        });
      });
    } else if (studioTab === 'reviews') {
      if (!recentReviews.length) {
        body.innerHTML = `<div class="empty-state"><h3>No student reviews yet</h3><p>Ratings and reviews submitted by students will appear here for moderation.</p></div>`;
        return;
      }
      body.innerHTML = `
        <div class="studio-table-wrap">
          ${recentReviews
            .map(
              (r) => `
              <div class="mod-review-row">
                <div>
                  <div style="font-size:13px; color:var(--ink-muted); margin-bottom:4px;">
                    <a href="#/course/${r.courseId}" style="color:var(--accent); font-weight:600;">${escapeHtml(r.courseCode ? `${r.courseCode} · ` : '')}${escapeHtml(r.courseTitle)}</a>
                    · ${escapeHtml(formatShortDate(r.updatedAt))}
                  </div>
                  <div style="display:flex; align-items:center; gap:8px; margin-bottom:4px;">
                    <strong style="font-size:14px;">${escapeHtml(r.studentName)}</strong>
                    ${renderStars(r.rating, 13)}
                  </div>
                  ${r.comment ? `<p class="review-comment">${escapeHtml(r.comment)}</p>` : ''}
                </div>
                <button type="button" class="btn-icon danger" data-delete-review="${r.id}" title="Remove review">${icons.trash(14)}</button>
              </div>`
            )
            .join('')}
        </div>
      `;

      body.querySelectorAll('[data-delete-review]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = Number(btn.dataset.deleteReview);
          const ok = await ctx.confirmDialog({
            title: 'Delete student review?',
            message: 'This review will be removed from the course page.',
            confirmText: 'Remove Review',
            danger: true,
          });
          if (!ok) return;
          try {
            await api.deleteReview(id);
            recentReviews = recentReviews.filter((r) => r.id !== id);
            ctx.showToast('Review removed.', 'success');
            renderStudio();
          } catch (err) {
            ctx.showToast(err.message, 'error');
          }
        });
      });
    } else if (studioTab === 'security') {
      body.innerHTML = `
        <div class="editor-panel" style="max-width:520px;">
          <h2>Owner Account Settings</h2>
          <p style="font-size:13.5px; color:var(--ink-secondary); margin-bottom:18px;">
            Keep your instructor credentials private so only you can upload and manage courses.
          </p>
          <form id="accountForm" style="display:flex; flex-direction:column; gap:14px;">
            <div class="field">
              <label class="field-label" for="accName">Display Name</label>
              <input id="accName" class="input" type="text" required value="${escapeHtml(admin.name)}" />
            </div>
            <div class="field">
              <label class="field-label" for="accEmail">Email</label>
              <input id="accEmail" class="input" type="email" required value="${escapeHtml(admin.email)}" />
            </div>
            <div class="field">
              <label class="field-label" for="accCurrentPw">Current Password *</label>
              <input id="accCurrentPw" class="input" type="password" required autocomplete="current-password" />
            </div>
            <div class="field">
              <label class="field-label" for="accNewPw">New Password (leave blank to keep current)</label>
              <input id="accNewPw" class="input" type="password" minlength="8" autocomplete="new-password" placeholder="At least 8 characters" />
            </div>
            <div id="accError" class="form-error hidden"></div>
            <div>
              <button type="submit" class="btn btn-primary" id="saveAccountBtn">Update Account</button>
            </div>
          </form>
        </div>
      `;

      document.getElementById('accountForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = document.getElementById('accError');
        const btn = document.getElementById('saveAccountBtn');
        errEl.classList.add('hidden');
        btn.disabled = true;
        try {
          await api.updateAccount({
            name: document.getElementById('accName').value.trim(),
            email: document.getElementById('accEmail').value.trim(),
            currentPassword: document.getElementById('accCurrentPw').value,
            newPassword: document.getElementById('accNewPw').value,
          });
          await ctx.refreshMeta();
          ctx.showToast('Account settings updated.', 'success');
          renderStudio();
        } catch (err) {
          errEl.textContent = err.message;
          errEl.classList.remove('hidden');
          btn.disabled = false;
        }
      });
    }
  }

  renderStudio();
}
