import { api } from './api.js';
import { escapeHtml } from './storage.js';
import { renderCatalogView } from './views/catalog.js';
import { renderCourseView } from './views/course.js';
import { renderMyLearningView } from './views/my-learning.js';
import { renderAdminView } from './views/admin.js';

export const state = {
  meta: {
    platforms: [],
    categories: [],
    levels: [],
    coverPresets: [],
    setupRequired: false,
    admin: null,
  },
};

const appRoot = document.getElementById('appRoot');
const adminBanner = document.getElementById('adminBanner');
const adminBannerName = document.getElementById('adminBannerName');
const navInstructorLabel = document.getElementById('navInstructorLabel');
const navInstructor = document.getElementById('navInstructor');
const modalRoot = document.getElementById('modalRoot');
const toastRoot = document.getElementById('toastRoot');

export function showToast(message, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  toastRoot.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 3400);
}

export function confirmDialog({ title, message, confirmText = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    modalRoot.innerHTML = `
      <div class="modal-dialog" role="document">
        <h3>${escapeHtml(title)}</h3>
        <p>${escapeHtml(message)}</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="modalCancelBtn">Cancel</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="modalConfirmBtn">${escapeHtml(confirmText)}</button>
        </div>
      </div>
    `;
    modalRoot.classList.remove('hidden');

    const cleanup = (result) => {
      modalRoot.classList.add('hidden');
      modalRoot.innerHTML = '';
      document.removeEventListener('keydown', onKey);
      resolve(result);
    };

    const onKey = (e) => {
      if (e.key === 'Escape') cleanup(false);
    };

    document.addEventListener('keydown', onKey);
    modalRoot.onclick = (e) => {
      if (e.target === modalRoot) cleanup(false);
    };
    document.getElementById('modalCancelBtn').onclick = () => cleanup(false);
    document.getElementById('modalConfirmBtn').onclick = () => cleanup(true);
    document.getElementById('modalConfirmBtn').focus();
  });
}

export function updateAuthChrome() {
  const admin = state.meta.admin;
  const mobileLabel = document.getElementById('mobileNavAdminLabel');
  if (admin) {
    adminBanner.classList.remove('hidden');
    adminBannerName.textContent = admin.name;
    navInstructorLabel.textContent = 'Studio';
    if (mobileLabel) mobileLabel.textContent = 'Studio';
    navInstructor.classList.add('signed-in');
  } else {
    adminBanner.classList.add('hidden');
    adminBannerName.textContent = '';
    navInstructorLabel.textContent = 'Instructor';
    if (mobileLabel) mobileLabel.textContent = 'Instructor';
    navInstructor.classList.remove('signed-in');
  }
}

export async function refreshMeta() {
  state.meta = await api.getMeta();
  updateAuthChrome();
}

export function navigate(hash) {
  if (window.location.hash === hash) {
    route();
  } else {
    window.location.hash = hash;
  }
}

function setActiveNav(routeName) {
  document.querySelectorAll('.nav-link, .mobile-tab').forEach((link) => {
    link.classList.toggle('active', link.dataset.route === routeName);
  });
}

const ctx = {
  state,
  showToast,
  confirmDialog,
  refreshMeta,
  updateAuthChrome,
  navigate,
};

async function route() {
  const rawHash = window.location.hash || '#/';
  const path = rawHash.replace(/^#/, '') || '/';
  const [pathname] = path.split('?');

  appRoot.innerHTML = `<div class="loading-state"><div class="spinner"></div>Loading…</div>`;

  try {
    if (pathname === '/' || pathname === '') {
      document.title = 'ScholarShelf — Curated College Courses & Materials';
      setActiveNav('catalog');
      await renderCatalogView(appRoot, ctx);
    } else if (pathname.startsWith('/course/')) {
      const courseId = Number(pathname.split('/')[2]);
      setActiveNav('catalog');
      await renderCourseView(appRoot, courseId, ctx);
    } else if (pathname === '/my-learning') {
      document.title = 'My Learning — ScholarShelf';
      setActiveNav('my-learning');
      await renderMyLearningView(appRoot, ctx);
    } else if (pathname === '/admin' || pathname.startsWith('/admin/')) {
      document.title = 'Instructor Studio — ScholarShelf';
      setActiveNav('admin');
      await renderAdminView(appRoot, ctx);
    } else {
      document.title = 'Page Not Found — ScholarShelf';
      setActiveNav('');
      appRoot.innerHTML = `
        <div class="container" style="padding: 72px 24px;">
          <div class="empty-state">
            <h3>Page not found</h3>
            <p>The page you are looking for does not exist in ScholarShelf.</p>
            <a href="#/" class="btn btn-primary">Back to Courses</a>
          </div>
        </div>
      `;
    }
  } catch (err) {
    console.error('Route error:', err);
    appRoot.innerHTML = `
      <div class="container" style="padding: 72px 24px;">
        <div class="empty-state">
          <h3>Something went wrong</h3>
          <p>${escapeHtml(err.message || 'Unable to load this view right now.')}</p>
          <a href="#/" class="btn btn-primary">Return to Courses</a>
        </div>
      </div>
    `;
  }
}

document.getElementById('bannerLogoutBtn').addEventListener('click', async () => {
  try {
    await api.logout();
    state.meta.admin = null;
    updateAuthChrome();
    showToast('Signed out of Instructor Studio.', 'success');
    if ((window.location.hash || '').startsWith('#/admin')) {
      navigate('#/');
    } else {
      route();
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
});

// PWA: Service Worker registration & Android/iOS Add to Home Screen banner
function initPwa() {
  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost')) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  const installBanner = document.getElementById('installBanner');
  const installText = document.getElementById('installBannerText');
  const installBtn = document.getElementById('installAppBtn');
  const dismissBtn = document.getElementById('dismissInstallBtn');
  if (!installBanner) return;

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (isStandalone) return;

  try {
    if (localStorage.getItem('scholarshelf_install_dismissed') === '1') return;
  } catch {
    // ignore
  }

  dismissBtn.addEventListener('click', () => {
    installBanner.classList.add('hidden');
    try {
      localStorage.setItem('scholarshelf_install_dismissed', '1');
    } catch {
      // ignore
    }
  });

  // Android Chrome / Edge native install prompt
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installText.textContent = 'Add to your home screen for fast, full-screen access.';
    installBtn.classList.remove('hidden');
    installBanner.classList.remove('hidden');
  });

  installBtn.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try {
      await deferredPrompt.userChoice;
    } finally {
      deferredPrompt = null;
      installBanner.classList.add('hidden');
    }
  });

  // iOS Safari hint (no beforeinstallprompt event on iOS)
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  if (isIos && isSafari) {
    installText.textContent = 'On iPhone/iPad: tap Share, then "Add to Home Screen".';
    installBtn.classList.add('hidden');
    installBanner.classList.remove('hidden');
  }
}

window.addEventListener('hashchange', () => {
  window.scrollTo({ top: 0, behavior: 'instant' });
  route();
});

(async function init() {
  initPwa();
  try {
    await refreshMeta();
  } catch (err) {
    console.error('Failed to load metadata:', err);
  }
  route();
})();
