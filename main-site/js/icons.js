// Inline SVG icons. Colour always comes from currentColor.

const svg = (body) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const icons = {
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/>'),
  moon: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
  close: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>'),
  settings: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  coffee: svg('<path d="M4 9h13v5.5a4.5 4.5 0 0 1-4.5 4.5h-4A4.5 4.5 0 0 1 4 14.5z"/><path d="M17 10.5h1.5a2.5 2.5 0 0 1 0 5H17M8 3.5v2.5M13 3.5v2.5"/>'),
  play: svg('<path d="M7 4.5v15l12-7.5z"/>'),
  pause: svg('<path d="M8 5v14M16 5v14"/>'),
  restart: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
  home: svg('<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/>'),
  gem: svg('<path d="M12 3 5 11l7 10 7-10z"/><path d="M5 11h14"/>'),
  lantern: svg('<path d="M9 3h6M12 3v3M7 9.5 9 6h6l2 3.5v7L15 20H9l-2-3.5z"/><path d="M12 10.5v5"/>'),
  next: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  cube: svg('<path d="M4 8h16v8H4zM14 8v8"/>'),
  icicle: svg('<path d="M3 19 6 8l3 11M9 19l3-13 3 13M15 19l3-9 3 9"/>'),
  beads: svg('<circle cx="5" cy="12" r="2.5"/><circle cx="12" cy="12" r="2.5"/><circle cx="19" cy="12" r="2.5"/>'),
  ribbon: svg('<path d="M3 14h12v-4h5v5h-5"/>'),
};

export function icon(name) {
  return icons[name] || "";
}
