/**
 * Basemap watchdog (12/12/2026). The app must work without the basemap (offline, blocked network): after `wait` ms
 * without the basemap style it shows a plain dark ground. Two fixes over the old 8 s timer:
 * - the signal is "style.load" (the style arrived), not "load" (style AND every first tile): on a slow network the
 *   tiles of the 3D terrain could take longer than 8 s and the real map was thrown away while it was loading;
 * - the dark ground is not for good: the real map is tried again after `retry` ms (doubling, max 5 min) and at once
 *   when the browser is back online.
 * watchBasemap(map, { style: () => current basemap style, fallback: dark style, wait, retry, setTimeout })
 * returns { online() (call on window "online"), picked() (call when the rider switches basemap), dark() }.
 */
export function watchBasemap(map, o) {
  const later = o.setTimeout || setTimeout, wait = o.wait ?? 8000;
  let real = false, dark = false, pause = o.retry ?? 30000, tries = 0;
  map.on("style.load", () => { if (!dark) real = true; });
  const check = (n) => {
    if (real || n !== tries) return;                     // the map arrived, or a newer attempt took over
    dark = true; map.setStyle(o.fallback);
    later(() => retry(), pause); pause = Math.min(pause * 2, 300000);
  };
  const retry = () => {
    if (real || !dark) return;
    dark = false; tries++; const n = tries;
    map.setStyle(o.style(), { diff: false });
    later(() => check(n), wait);
  };
  later(() => check(0), wait);
  return {
    online() { if (dark) { pause = o.retry ?? 30000; retry(); } },
    picked() { dark = false; tries++; const n = tries; later(() => check(n), wait); },
    dark: () => dark,
  };
}
