'use strict';

const path = require('node:path');

const PLATFORMS = [
  'YouTube',
  'Coursera',
  'Udemy',
  'edX',
  'Khan Academy',
  'MIT OCW',
  'Vimeo',
  'Google Drive',
  'freeCodeCamp',
  'Self-Hosted',
  'Other',
];

const CATEGORIES = [
  'Computer Science',
  'Mathematics',
  'Engineering & Physics',
  'Humanities',
  'Business & Economics',
  'Data & Design',
  'Science',
  'Languages',
];

const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'All Levels'];

const COVER_PRESETS = [
  { id: 'cs', label: 'Computer Science', url: '/assets/covers/cs.jpg' },
  { id: 'math', label: 'Mathematics', url: '/assets/covers/math.jpg' },
  { id: 'physics', label: 'Physics & Engineering', url: '/assets/covers/physics.jpg' },
  { id: 'humanities', label: 'Humanities & History', url: '/assets/covers/humanities.jpg' },
  { id: 'business', label: 'Business & Economics', url: '/assets/covers/business.jpg' },
  { id: 'design', label: 'Data & Design', url: '/assets/covers/design.jpg' },
];

// Explicit allowlist of uploadable extensions for course materials (prevents executable/XSS uploads)
const ALLOWED_MATERIAL_EXTENSIONS = new Map([
  ['.pdf', 'application/pdf'],
  ['.mp4', 'video/mp4'],
  ['.webm', 'video/webm'],
  ['.mov', 'video/quicktime'],
  ['.mp3', 'audio/mpeg'],
  ['.wav', 'audio/wav'],
  ['.m4a', 'audio/mp4'],
  ['.ogg', 'audio/ogg'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.gif', 'image/gif'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.md', 'text/plain; charset=utf-8'],
  ['.csv', 'text/csv; charset=utf-8'],
  ['.ppt', 'application/vnd.ms-powerpoint'],
  ['.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  ['.doc', 'application/msword'],
  ['.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['.xls', 'application/vnd.ms-excel'],
  ['.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ['.zip', 'application/zip'],
  ['.ipynb', 'application/json'],
  ['.py', 'text/plain; charset=utf-8'],
  ['.json', 'application/json'],
]);

const ALLOWED_IMAGE_EXTENSIONS = new Map([
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
]);

const INLINE_PREVIEW_EXTS = new Set([
  '.pdf',
  '.mp4',
  '.webm',
  '.mov',
  '.mp3',
  '.wav',
  '.m4a',
  '.ogg',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.txt',
  '.md',
]);

function isSafeHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const u = new URL(rawUrl.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function normalizeCoverUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return COVER_PRESETS[0].url;
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('/assets/covers/') && !trimmed.includes('..')) {
    return trimmed;
  }
  if (trimmed.startsWith('/api/files/') && /^\/api\/files\/[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return trimmed;
  }
  if (isSafeHttpUrl(trimmed)) {
    return trimmed;
  }
  return COVER_PRESETS[0].url;
}

function detectPlatformFromUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return 'Self-Hosted';
  const trimmed = rawUrl.trim();
  if (!trimmed) return 'Self-Hosted';
  try {
    const host = new URL(trimmed).hostname.toLowerCase().replace(/^www\./, '');
    if (host.includes('youtube.com') || host === 'youtu.be' || host.includes('youtube-nocookie.com')) return 'YouTube';
    if (host.includes('coursera.org')) return 'Coursera';
    if (host.includes('udemy.com')) return 'Udemy';
    if (host.includes('edx.org')) return 'edX';
    if (host.includes('khanacademy.org')) return 'Khan Academy';
    if (host.includes('ocw.mit.edu')) return 'MIT OCW';
    if (host.includes('vimeo.com')) return 'Vimeo';
    if (host.includes('drive.google.com') || host.includes('docs.google.com')) return 'Google Drive';
    if (host.includes('freecodecamp.org')) return 'freeCodeCamp';
    return 'Other';
  } catch {
    return 'Other';
  }
}

function getEmbedInfo(rawUrl) {
  if (!isSafeHttpUrl(rawUrl)) return { kind: 'none', embedUrl: null, platform: 'Self-Hosted' };
  const url = new URL(rawUrl.trim());
  const host = url.hostname.toLowerCase().replace(/^www\./, '');

  // YouTube video or playlist
  if (host === 'youtu.be') {
    const id = url.pathname.slice(1).split('/')[0];
    if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
      return {
        kind: 'iframe',
        platform: 'YouTube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
      };
    }
  }
  if (host.includes('youtube.com') || host.includes('youtube-nocookie.com')) {
    const listId = url.searchParams.get('list');
    const videoId = url.searchParams.get('v');
    if (url.pathname.startsWith('/embed/')) {
      return { kind: 'iframe', platform: 'YouTube', embedUrl: url.toString() };
    }
    if (url.pathname.startsWith('/shorts/')) {
      const id = url.pathname.split('/')[2];
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return {
          kind: 'iframe',
          platform: 'YouTube',
          embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
        };
      }
    }
    if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      const listParam = listId && /^[a-zA-Z0-9_-]+$/.test(listId) ? `&list=${listId}` : '';
      return {
        kind: 'iframe',
        platform: 'YouTube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0${listParam}`,
      };
    }
    if (listId && /^[a-zA-Z0-9_-]+$/.test(listId)) {
      return {
        kind: 'iframe',
        platform: 'YouTube',
        embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${listId}`,
      };
    }
  }

  // Vimeo
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const match = url.pathname.match(/\/(?:video\/)?(\d+)/);
    if (match) {
      return {
        kind: 'iframe',
        platform: 'Vimeo',
        embedUrl: `https://player.vimeo.com/video/${match[1]}`,
      };
    }
  }

  // Google Drive / Docs preview
  if (host === 'drive.google.com') {
    const match = url.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match) {
      return {
        kind: 'iframe',
        platform: 'Google Drive',
        embedUrl: `https://drive.google.com/file/d/${match[1]}/preview`,
      };
    }
    const id = url.searchParams.get('id');
    if (id && /^[a-zA-Z0-9_-]+$/.test(id)) {
      return {
        kind: 'iframe',
        platform: 'Google Drive',
        embedUrl: `https://drive.google.com/file/d/${id}/preview`,
      };
    }
  }

  // Direct media links
  const ext = path.extname(url.pathname).toLowerCase();
  if (['.mp4', '.webm'].includes(ext)) {
    return { kind: 'video', platform: detectPlatformFromUrl(rawUrl), embedUrl: url.toString() };
  }
  if (['.mp3', '.wav', '.m4a', '.ogg'].includes(ext)) {
    return { kind: 'audio', platform: detectPlatformFromUrl(rawUrl), embedUrl: url.toString() };
  }

  return {
    kind: 'external',
    platform: detectPlatformFromUrl(rawUrl),
    embedUrl: null,
  };
}

function getSafeDownloadInfo(filename) {
  const ext = path.extname(filename).toLowerCase();
  const mimeType = ALLOWED_MATERIAL_EXTENSIONS.get(ext) || 'application/octet-stream';
  const inline = INLINE_PREVIEW_EXTS.has(ext);
  return { ext, mimeType, inline };
}

function formatFileSize(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(1)} MB`;
}

module.exports = {
  PLATFORMS,
  CATEGORIES,
  LEVELS,
  COVER_PRESETS,
  ALLOWED_MATERIAL_EXTENSIONS,
  ALLOWED_IMAGE_EXTENSIONS,
  isSafeHttpUrl,
  normalizeCoverUrl,
  detectPlatformFromUrl,
  getEmbedInfo,
  getSafeDownloadInfo,
  formatFileSize,
};
