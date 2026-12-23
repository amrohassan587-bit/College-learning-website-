// Minimal crisp inline SVG icons (Lucide-inspired, uniform stroke weight)
const base = (size, paths, extra = '') =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${paths}</svg>`;

export const icons = {
  search: (s = 16) => base(s, `<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>`),
  star: (s = 14, filled = true) =>
    `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  bookmark: (s = 15, filled = false) =>
    `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`,
  arrowLeft: (s = 16) => base(s, `<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>`),
  arrowRight: (s = 16) => base(s, `<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>`),
  external: (s = 15) => base(s, `<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>`),
  check: (s = 13) => base(s, `<path d="M20 6 9 17l-5-5"/>`),
  play: (s = 14) => base(s, `<polygon points="6 3 20 12 6 21 6 3"/>`),
  file: (s = 15) => base(s, `<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>`),
  note: (s = 15) => base(s, `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>`),
  download: (s = 15) => base(s, `<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>`),
  upload: (s = 18) => base(s, `<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>`),
  plus: (s = 15) => base(s, `<path d="M5 12h14"/><path d="M12 5v14"/>`),
  edit: (s = 15) => base(s, `<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>`),
  trash: (s = 15) => base(s, `<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>`),
  lock: (s = 18) => base(s, `<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>`),
  clock: (s = 14) => base(s, `<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>`),
  layers: (s = 14) => base(s, `<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>`),
  user: (s = 14) => base(s, `<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>`),
  up: (s = 14) => base(s, `<path d="m18 15-6-6-6 6"/>`),
  down: (s = 14) => base(s, `<path d="m6 9 6 6 6-6"/>`),
  globe: (s = 22) => base(s, `<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>`),
  book: (s = 20) => base(s, `<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>`),
  link: (s = 15) => base(s, `<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>`),
  headphones: (s = 26) => base(s, `<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>`),
  eye: (s = 15) => base(s, `<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>`),
  shield: (s = 18) => base(s, `<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>`),
};

export function renderStars(rating, size = 14) {
  const full = Math.round(Number(rating) || 0);
  let html = '<span class="stars-row" aria-label="' + (Number(rating) || 0).toFixed(1) + ' out of 5 stars">';
  for (let i = 1; i <= 5; i += 1) {
    html += `<span class="${i <= full ? 'star-filled' : 'star-empty'}">${icons.star(size, i <= full)}</span>`;
  }
  html += '</span>';
  return html;
}
