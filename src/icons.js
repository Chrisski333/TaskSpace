/**
 * TaskSpace – custom icon set.
 *
 * All icons are drawn on a 24×24 grid with 2 px round strokes, matching the
 * geometric style of the TaskSpace logo (square box, check mark, "T").
 * They use `currentColor`, so they automatically take the colour of the
 * surrounding text (brand orange in the navigation, white on primary
 * buttons, muted grey in metadata lines) and work in light and dark themes.
 *
 * Each entry holds the inner SVG markup of one icon. Elements marked with
 * class "f" are filled instead of stroked (see .ico .f in styles.css).
 */
const ICONS = {
  // ---- Navigation ----------------------------------------------------------
  tasks:      '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7.5 12.5l3 3 6-7"/>',
  calendar:   '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/><rect class="f" x="7" y="13" width="4" height="4" rx="1"/>',
  planner:    '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18M15 3v18"/><path d="M5.5 7h1.5M11 7h2M17 7h1.5M11 11h2"/>',
  projects:   '<path d="M3 4v16h18"/><rect x="6" y="6" width="8" height="3" rx="1.5"/><rect x="10" y="11" width="9" height="3" rx="1.5"/><path d="M17 16.5l1.5 1.5-1.5 1.5-1.5-1.5z"/>',
  // Cog wheel with 8 teeth – deliberately different from the sun icon (My Day).
  settings:   '<path d="M19.30 9.25 L22.19 9.93 L22.19 14.07 L19.30 14.75 L19.10 15.22 L20.67 17.75 L17.75 20.67 L15.22 19.10 L14.75 19.30 L14.07 22.19 L9.93 22.19 L9.25 19.30 L8.78 19.10 L6.25 20.67 L3.33 17.75 L4.90 15.22 L4.70 14.75 L1.81 14.07 L1.81 9.93 L4.70 9.25 L4.90 8.78 L3.33 6.25 L6.25 3.33 L8.78 4.90 L9.25 4.70 L9.93 1.81 L14.07 1.81 L14.75 4.70 L15.22 4.90 L17.75 3.33 L20.67 6.25 L19.10 8.78Z"/><circle cx="12" cy="12" r="3.2"/>',
  // ---- Task lists ----------------------------------------------------------
  sun:        '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
  star:       '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  starFill:   '<path class="f" d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  due:        '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M9 15.5l2 2 4-4"/>',
  all:        '<path d="M8 8h12M8 12h12M8 16h12"/><circle class="f" cx="4.5" cy="8" r="1.2"/><circle class="f" cx="4.5" cy="12" r="1.2"/><circle class="f" cx="4.5" cy="16" r="1.2"/>',
  done:       '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
  list:       '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  // ---- Metadata ------------------------------------------------------------
  note:       '<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8 12h8M8 16h6"/>',
  bell:       '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  repeat:     '<path d="M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3"/>',
  steps:      '<rect x="3" y="4" width="5" height="5" rx="1.5"/><rect x="3" y="15" width="5" height="5" rx="1.5"/><path d="M11 6.5h10M11 17.5h10"/>',
  progress:   '<circle cx="12" cy="12" r="9"/><path class="f" d="M12 3a9 9 0 0 1 0 18z"/>',
  location:   '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  person:     '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  // ---- Actions -------------------------------------------------------------
  check:      '<path d="M6 12.5l4 4 8-9"/>',
  plus:       '<path d="M12 5v14M5 12h14"/>',
  minus:      '<path d="M5 12h14"/>',
  close:      '<path d="M6 6l12 12M18 6L6 18"/>',
  edit:       '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  trash:      '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
  download:   '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
  upload:     '<path d="M12 15V3M7 8l5-5 5 5M4 20h16"/>',
  left:       '<path d="M15 5l-7 7 7 7"/>',
  right:      '<path d="M9 5l7 7-7 7"/>',
  up:         '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down:       '<path d="M12 5v14M6 13l6 6 6-6"/>',
  expand:     '<path d="M6 9l6 6 6-6"/>',
  collapse:   '<path d="M9 6l6 6-6 6"/>',
  indent:     '<path d="M3 5h18M11 10h10M11 14h10M3 19h18M3 9l4 3-4 3"/>',
  outdent:    '<path d="M3 5h18M11 10h10M11 14h10M3 19h18M7 9l-4 3 4 3"/>',
  milestone:  '<path d="M12 3l9 9-9 9-9-9z"/>',
  critical:   '<path d="M3 17l5-5 4 4 8-9"/><path d="M15 7h5v5"/>',
  zoomIn:     '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M10.5 7.5v6M7.5 10.5h6"/>',
  zoomOut:    '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M7.5 10.5h6"/>',
  today:      '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/><circle class="f" cx="12" cy="15.5" r="2.2"/>',
  task:       '<rect x="4" y="4" width="16" height="16" rx="4"/>',
  calendars:  '<rect x="6" y="3" width="15" height="13" rx="3"/><path d="M3 8v10a3 3 0 0 0 3 3h11"/><path d="M6 7.5h15"/>',
  eye:        '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff:     '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/>',
  // ---- Accounts, sync and updates (1.1.0) ---------------------------------
  cloud:      '<path d="M7 18h10a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.1 9.2 4.5 4.5 0 0 0 7 18z"/>',
  lock:       '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  sync:       '<path d="M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9"/><path d="M18.5 3v4.5H14M5.5 21v-4.5H10"/>',
  update:     '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v8M8.5 12.5l3.5 3.5 3.5-3.5"/>',
  account:    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.6 18.2a6 6 0 0 1 10.8 0"/>',
  info:       '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle class="f" cx="12" cy="7.5" r="1.2"/>'
};

/**
 * Returns the markup of an icon from the set.
 * @param {string} name  key in ICONS
 * @param {number} [size=18] width and height in pixels
 * @param {string} [cls] additional CSS classes
 */
function icon(name, size = 18, cls = '') {
  return `<svg class="ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}
