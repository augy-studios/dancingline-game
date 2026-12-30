// Inline SVG icons. Colour always comes from currentColor.

const svg = (body) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const icons = {
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/>'),
  moon: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
  close: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>'),
  notePad: svg('<path d="M12.5 4H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-6"/><path d="M8.5 12h4.5M8.5 16h6"/><path d="M18 2.5c.4 2.6 1.4 3.6 4 4-2.6.4-3.6 1.4-4 4-.4-2.6-1.4-3.6-4-4 2.6-.4 3.6-1.4 4-4Z"/>'),
  settings: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  users: svg('<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 5.2a3.2 3.2 0 0 1 0 5.7M17.5 14.4c2.1.8 3.5 2.6 3.5 5.1"/>'),
  chat: svg('<path d="M20.5 11.5c0 4.1-3.8 7.5-8.5 7.5-1 0-2-.2-2.9-.4L4.5 20.5l1.2-3.6a7 7 0 0 1-2.2-5.4C3.5 7.4 7.3 4 12 4s8.5 3.4 8.5 7.5Z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01"/>'),
  send: svg('<path d="M20.5 3.5 10.5 13.5M20.5 3.5l-6 17-4-7-7-4z"/>'),
  share: svg('<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8"/><path d="M5 12.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5.5"/>'),
  coffee: svg('<path d="M4 9h13v5.5a4.5 4.5 0 0 1-4.5 4.5h-4A4.5 4.5 0 0 1 4 14.5z"/><path d="M17 10.5h1.5a2.5 2.5 0 0 1 0 5H17M8 3.5v2.5M13 3.5v2.5"/>'),
  play: svg('<path d="M7 4.5v15l12-7.5z"/>'),
  pause: svg('<path d="M8 5v14M16 5v14"/>'),
  restart: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
  home: svg('<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/>'),
  gem: svg('<path d="M7 4h10l4.5 5.5L12 21 2.5 9.5z"/><path d="M2.5 9.5h19M7 4l1.5 5.5L12 21l3.5-11.5L17 4M8.5 9.5 12 4l3.5 5.5"/>'),
  crown: svg('<path fill="currentColor" d="M4.5 16 2.5 6.5 8 10l4-6.5 4 6.5 5.5-3.5-2 9.5z"/><path d="M5 20h14"/>'),
  road: svg('<path fill="currentColor" d="M9 3h6l6 18H3z"/><path stroke="#fff" d="M12 6v2M12 11.5v2.5M12 17.5V19"/>'),
  box: svg('<path stroke-dasharray="3 2.6" d="M4 4h16v16H4z"/><path fill="currentColor" d="M9.5 9.5h5v5h-5z"/>'),
  notes: svg('<path d="M9 17V6l11-2v11M9 9.5l11-2"/><circle cx="6.5" cy="17" r="2.5"/><circle cx="17.5" cy="15" r="2.5"/>'),
  user: svg('<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c0-3.8 3.1-6.3 7.2-6.3s7.2 2.5 7.2 6.3"/>'),
  chevron: svg('<path stroke-width="2" d="m9 5 7 7-7 7"/>'),
  back: svg('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
  gear: svg('<path fill="currentColor" fill-rule="evenodd" stroke="none" d="M18.9 10.1 L21.9 10.3 L21.9 13.7 L18.9 13.9 L18.3 15.5 L20.2 17.8 L17.8 20.2 L15.5 18.3 L13.9 18.9 L13.7 21.9 L10.3 21.9 L10.1 18.9 L8.5 18.3 L6.2 20.2 L3.8 17.8 L5.7 15.5 L5.1 13.9 L2.1 13.7 L2.1 10.3 L5.1 10.1 L5.7 8.5 L3.8 6.2 L6.2 3.8 L8.5 5.7 L10.1 5.1 L10.3 2.1 L13.7 2.1 L13.9 5.1 L15.5 5.7 L17.8 3.8 L20.2 6.2 L18.3 8.5Z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"/>'),
  next: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  cube: svg('<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>'),
  trophy: svg('<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8.5 20h7M10 17h4"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>'),
  pencil: svg('<path d="m4 20 1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8 18.8z"/><path d="m14.5 6 3.5 3.5"/>'),
  jump: svg('<path d="M3 20h4M17 20h4M5 16c1.5-13 12.5-13 14 0M15.5 13l3.5 3 2.5-4"/>'),
  flip: svg('<path d="M3 12h18M8 9V3M5.5 5.5 8 3l2.5 2.5M16 15v6M13.5 18.5 16 21l2.5-2.5"/>'),
  slope: svg('<path d="M3 7h5l8 10h5M12 5h5v5M17 5l-5 5"/>'),
  move: svg('<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>'),
  turn: svg('<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 3v5h-5"/>'),
  size: svg('<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>'),
  magnet: svg('<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4"/>'),
  many: svg('<path stroke-dasharray="3 2.6" d="M3.5 3.5h17v17h-17z"/><path d="M8 12h8M12 8v8"/>'),
  camera: svg('<path d="M3 7.5h11v9H3zM14 11l7-3.5v9L14 13"/>'),
  target: svg('<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>'),
  start: svg('<path d="M6 5v14M19 5v14l-10-7z"/>'),
  stop: svg('<path d="M6.5 6.5h11v11h-11z"/>'),
  copy: svg('<path d="M9 9h11v11H9z"/><path d="M5 15H4V4h11v1"/>'),
  trash: svg('<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>'),
  zoomin: svg('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5M11 8.5v5M8.5 11h5"/>'),
  zoomout: svg('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5M8.5 11h5"/>'),
  flag: svg('<path d="M6 21V4M6 5h12l-3 4 3 4H6"/>'),
};

export function icon(name) {
  return icons[name] || "";
}
