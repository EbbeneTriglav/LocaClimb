/*
 * event-card.mjs - the picture a chat or a social network shows with the link of an event page (og:image, 1200x630; Rick 02/01/2027).
 * The name, the day and the hardest climb, drawn km by km. Our colours only: no logo, photo or profile of the organiser.
 * scripts/build_event_images.mjs draws them with a browser and they are committed in og/; the file name holds a hash of what is
 * drawn, so a page whose facts changed finds no file and shows the app's icon until the pictures are made again: never a wrong day.
 * Pure functions, tested in test/seo-events.test.mjs.
 */
import { createHash } from "node:crypto";
import { esc, kmGrades } from "./seo.mjs";
import { mainName, longDate, pctIt, lowerDa } from "./seo-events.mjs";
import { gradeColor } from "../../v2/lib/climb.mjs";

export const CARD = { w: 1200, h: 630 };
const LOOK = 1;   // +1 when the drawing below changes: every picture is made again

/* what the picture says. The climb: the one with the most metres times gradient; the side the race rides when it is known, otherwise one of its sides, and it says so */
export function cardFacts(ev, def, cs) {
  const hard = (r) => r.gain * r.avg, rows = cs.flatMap((c) => c.rows.map((r) => ({ c, r }))).filter((x) => x.r.profile?.length > 1), known = rows.filter((x) => x.c.known);
  const top = (known.length ? known : rows).sort((a, b) => hard(b.r) - hard(a.r))[0];
  return { name: mainName(def), way: def.auto ? "" : `${def.from} - ${def.to}`, when: longDate(ev.date) + (ev.end && ev.end !== ev.date ? ` - ${longDate(ev.end)}` : ""),
    climb: top ? { name: top.c.name, side: top.c.known ? top.r.side : `Uno dei versanti: ${lowerDa(top.r.side)}`, text: pctIt({ km: top.r.km, pct: top.r.avg }), km: top.r.km, profile: top.r.profile } : null };
}
export const cardFile = (page, facts) => `${page}-${createHash("sha256").update(JSON.stringify([LOOK, facts])).digest("hex").slice(0, 8)}.jpg`;

/* the climb from edge to edge, one column per km with its gradient inside */
function hill(c) {
  const W = CARD.w, H = 300, g = kmGrades(c), n = c.profile.length - 1, lo = Math.min(...c.profile), span = Math.max(Math.max(...c.profile) - lo, 50);
  const at = (km) => { const x = Math.min(n, km / c.km * n), i = Math.floor(x), j = Math.min(n, i + 1); return c.profile[i] + (c.profile[j] - c.profile[i]) * (x - i); };
  const X = (km) => km / g.at(-1).to * W, Y = (e) => H - 62 - (e - lo) / span * (H - 72), label = W / g.length >= 58;
  let a = 0;
  return `<svg viewBox="0 0 ${W} ${H}">${g.map((k) => { const from = a; a = k.to; const top = Array.from({ length: 9 }, (_, j) => from + (k.to - from) * j / 8).map((d) => `${X(d).toFixed(1)},${Y(at(d)).toFixed(1)}`).join(" "), w = X(k.to) - X(from);
    return `<polygon points="${X(from).toFixed(1)},${H} ${top} ${X(k.to).toFixed(1)},${H}" fill="${gradeColor(k.pct)}" stroke="#0d1014" stroke-width="3"/>${label && w >= 50 ? `<text x="${(X(from) + w / 2).toFixed(1)}" y="${H - 18}">${Math.round(k.pct)}%</text>` : ""}`; }).join("")}</svg>`;
}

/* the page the browser photographs. fonts: bold, text, with their extended letters (š, č), and logo, as data: addresses */
export function cardHtml(f, { bold, boldExt, text, textExt, logo }) {
  return `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:BC;src:url(${bold})}@font-face{font-family:BCx;src:url(${boldExt})}@font-face{font-family:B;src:url(${text})}@font-face{font-family:Bx;src:url(${textExt})}
*{box-sizing:border-box;margin:0}body{width:${CARD.w}px;height:${CARD.h}px;background:#0d1014;color:#e8edf2;font:30px/1.25 B,Bx;position:relative;overflow:hidden}
.in{padding:36px 48px 0}.logo{position:absolute;right:48px;top:40px;display:flex;align-items:center;gap:12px;font:36px/1 BC,BCx}.logo img{width:44px;height:44px}
h1{font:100px/1 BC,BCx;text-transform:uppercase;text-wrap:balance;max-width:860px}.when{color:#c6f135;font-size:34px;margin-top:10px}
.hill{position:absolute;left:0;bottom:0;width:100%}.hill svg{display:block;width:100%;height:300px}.hill text{font:30px BC;fill:#0d1014;text-anchor:middle}
.cap{position:absolute;left:48px;bottom:calc(100% - 66px);max-width:640px;font-size:28px}.cap b{display:block;font:42px/1.05 BC,BCx}
</style><body><div class="in"><h1>${esc(f.name.replace(/ ([-–]) /g, "\u00a0$1 "))}</h1><p class="when">${esc([f.way, f.when].filter(Boolean).join(", "))}</p></div>
<p class="logo"><img src="${logo}" alt="">LocaRide</p>
${f.climb ? `<div class="hill"><p class="cap"><b>${esc(f.climb.name)}</b>${esc(`${f.climb.side}, ${f.climb.text}`)}</p>${hill(f.climb)}</div>` : ""}
<script>{const h=document.querySelector("h1");let s=100;while((h.offsetHeight>2*s+4||h.offsetHeight>172||h.scrollWidth>h.clientWidth)&&s>44){s-=2;h.style.fontSize=s+"px"}}</script>`;
}
