/*
 * icons.mjs - one icon set for the app: 24 px grid, 2 px round strokes, colour from the text around it.
 * Always decorative (aria-hidden): the button or the row next to it carries the words. Pure strings, tested
 * in test/v2-icons.test.mjs.
 */
const P = {
  water: `<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>`,
  slope: `<path d="M3 20h18M5 20v-4M10 20v-7M15 20v-11M20 20V5"/>`,
  gear: `<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="2"/><path d="M12 5.5V3M12 21v-2.5M18.5 12H21M3 12h2.5M16.6 7.4l1.8-1.8M5.6 18.4l1.8-1.8M16.6 16.6l1.8 1.8M5.6 5.6l1.8 1.8"/>`,
  clock: `<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>`,
  weather: `<path d="M9 4V2.5M4.4 6.4L3.3 5.3M3 11H1.5M13.6 6.4l1.1-1.1M5.3 12.6A4 4 0 1 1 12.6 9.5"/><path d="M9.5 20.5h7.8a3.7 3.7 0 0 0 .3-7.4 5 5 0 0 0-9.5 1 3.3 3.3 0 0 0 1.4 6.4z"/>`,
  route: `<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5"/>`,
  compare: `<path d="M2 19l6-11 4 7M10.5 19l5.5-9 6 9zM2 19h8.5"/>`,
  sun: `<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>`,
  road: `<path d="M8 3L4 21M16 3l4 18M12 4v3M12 10.5v3M12 17v3"/>`,
  star: `<path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1-5.4-3-5.4 3 1.1-6.1L3.2 9.6l6.1-.8z"/>`,
  device: `<rect x="6" y="3" width="12" height="18" rx="3"/><path d="M9 7h6M9 11h6M9 15h2.5"/>`,
  image: `<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 16l5-5 4 4 3-3 6 6"/>`,
  download: `<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>`,
  add: `<path d="M12 5v14M5 12h14"/>`,
  peak: `<path d="M3 19L10 7l3.5 6 2-3L21 19z"/>`,
  check: `<path d="M5 12.5l4.5 4.5L19 7.5"/>`,
  cross: `<path d="M6 6l12 12M18 6L6 18"/>`,
  alert: `<path d="M12 3.5L2.5 20h19zM12 10v4.5M12 17.3v.1"/>`,
  // levels of who contributes climbs
  bag: `<rect x="4" y="8" width="16" height="12" rx="2.5"/><path d="M9 8V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V8M4 13h16"/>`,
  camera: `<path d="M4 8h3l1.8-3h6.4L17 8h3a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 8z"/><circle cx="12" cy="13" r="3.2"/>`,
  dog: `<path d="M6.5 5.5L4 9.5l1.5 2.5M17.5 5.5L20 9.5 18.5 12M6.5 5.5c1.8-.9 3.6-1.3 5.5-1.3s3.7.4 5.5 1.3C18.8 8 19 10.5 18.5 13c-.7 3.8-3.3 7-6.5 7s-5.8-3.2-6.5-7C5 10.5 5.2 8 6.5 5.5zM9.3 11v.1M14.7 11v.1M10.8 15h2.4L12 16.3z"/>`,
  medal: `<circle cx="12" cy="15" r="5.5"/><path d="M8.5 10.5L5 3h4.5L12 8l2.5-5H19l-3.5 7.5M12 13v4"/>`,
  bike: `<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5L9 9h6l3.5 7.5M9 9l3 7.5L15 9M5.5 16.5H12M7.5 7H10M15 9l-1-3h2.5"/>`,
  compass: `<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>`,
  map: `<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>`,
  globe: `<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/>`
};
export const ICONS = Object.keys(P);
/* "" for an unknown name: a missing icon never breaks a page */
export function icon(name, size = 20) {
  return P[name] ? `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name]}</svg>` : "";
}
