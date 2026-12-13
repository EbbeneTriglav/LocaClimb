/* LocaRide Strava club in the app (Rick 13/12/2026: grow the club to grow the app). The club is where the
   weekly challenge lives: three levels, reaching the top counts, not the time (Rick's rule, 07/12/2026).
   data/sfide.json holds the weeks; the app shows the one running today. */
export const CLUB_URL = "https://www.strava.com/clubs/LocaRide";

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/* the challenge running on `today` (local date), or null. A bad entry is skipped, never shown half. */
export function currentSfida(doc, today = new Date()) {
  const t = ymd(today);
  const ok = (s) => s && /^\d{4}-\d{2}-\d{2}$/.test(s.da) && /^\d{4}-\d{2}-\d{2}$/.test(s.a) && Array.isArray(s.livelli) && s.livelli.length
    && s.livelli.every((l) => l && l.id && l.salita);
  const list = (doc && Array.isArray(doc.sfide) ? doc.sfide : []).filter(ok);
  return list.find((s) => s.da <= t && t <= s.a) || null;
}

/* "entro domenica 20/12" from the last day */
const GIORNI = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
export function entro(a) {
  const [y, m, d] = String(a).split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return `entro ${GIORNI[dt.getDay()]} ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
}

export async function loadSfide() {
  const r = await fetch(new URL("../../data/sfide.json", import.meta.url), { cache: "no-cache" });
  if (!r.ok) throw new Error("sfide " + r.status);
  return r.json();
}
