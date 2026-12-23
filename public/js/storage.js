const PROGRESS_KEY = 'scholarshelf_progress_v1';
const BOOKMARKS_KEY = 'scholarshelf_bookmarks_v1';
const STUDENT_NAME_KEY = 'scholarshelf_student_name';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeUrl(url) {
  if (!url || typeof url !== 'string') return '#';
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
  } catch {
    // invalid URL
  }
  return '#';
}

export function formatShortDate(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr.includes('T') ? isoStr : isoStr.replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function getCompletedItemIds(courseId) {
  const all = readJson(PROGRESS_KEY, {});
  const list = all[String(courseId)];
  return Array.isArray(list) ? list : [];
}

export function toggleItemComplete(courseId, itemId) {
  const all = readJson(PROGRESS_KEY, {});
  const key = String(courseId);
  const current = new Set(Array.isArray(all[key]) ? all[key] : []);
  if (current.has(itemId)) {
    current.delete(itemId);
  } else {
    current.add(itemId);
  }
  all[key] = Array.from(current);
  writeJson(PROGRESS_KEY, all);
  return all[key];
}

export function getStartedCourseIds() {
  const all = readJson(PROGRESS_KEY, {});
  return Object.entries(all)
    .filter(([, ids]) => Array.isArray(ids) && ids.length > 0)
    .map(([id]) => Number(id));
}

export function getBookmarks() {
  const list = readJson(BOOKMARKS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function isBookmarked(courseId) {
  return getBookmarks().includes(Number(courseId));
}

export function toggleBookmark(courseId) {
  const id = Number(courseId);
  const set = new Set(getBookmarks());
  let saved;
  if (set.has(id)) {
    set.delete(id);
    saved = false;
  } else {
    set.add(id);
    saved = true;
  }
  writeJson(BOOKMARKS_KEY, Array.from(set));
  return saved;
}

export function getSavedStudentName() {
  try {
    return localStorage.getItem(STUDENT_NAME_KEY) || '';
  } catch {
    return '';
  }
}

export function saveStudentName(name) {
  try {
    if (name) localStorage.setItem(STUDENT_NAME_KEY, name);
  } catch {
    // ignore
  }
}
