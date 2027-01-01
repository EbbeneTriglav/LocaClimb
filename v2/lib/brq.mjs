/*
 * brq.mjs - one line for all the questions to brouter.de (Rick 31/12/2026: "è un po' lento su tappe lunghe"). The server refuses
 * who asks too much at once (403 "Please, retry later!"): five long stretches asked together had 26 refusals out of 42 answers,
 * nobody asked again, and whole stretches were left without heights. Here a few at a time for the whole page, the first
 * stretches first; a refusal stops the line for a while and the question goes back in it, up to `patience`.
 * Pure: the clock is passed in the tests (test/v2-brq.test.mjs).
 */
export const PAR = 2, WAITS = [8000, 20000, 45000, 90000, 180000];
export const refused = (x) => !!x && (x.status === 403 || x.status === 429);

export function makeLine({ par = PAR, waits = WAITS, now = () => Date.now(), later = (ms) => new Promise((r) => setTimeout(r, ms)), onWait = () => {} } = {}) {
  const list = []; let on = 0, n = 0, no = 0, until = 0, slow = false;
  const next = () => {
    if (slow) return;
    if (until > now()) { slow = true; onWait(until - now()); later(until - now()).then(() => { slow = false; onWait(0); next(); }); return; }
    // after a refusal one at a time, until an answer comes
    while (list.length && on < (no ? 1 : par)) {
      list.sort((a, b) => a.prio - b.prio || a.n - b.n);
      const j = list.shift();
      if (j.stop()) { j.done({ res: null, err: "" }); continue; }
      on++;
      Promise.resolve().then(j.ask).catch(() => ({ res: null, err: "" })).then((x) => {
        on--;
        if (refused(x)) {
          if (until <= now()) { until = now() + waits[Math.min(no, waits.length - 1)]; no++; }   // two refused together = one wait
          list.push(j);
          for (let i = list.length - 1; i >= 0; i--) if (until > list[i].t + list[i].patience) list.splice(i, 1)[0].done({ res: null, err: "", busy: true });
        } else { if (x && x.res) no = 0; j.done(x); }
        next();
      });
    }
  };
  /* ask() -> { res, err, status }. prio: lower goes first. stop(): nobody needs it any more */
  return (ask, { prio = 0, patience = 15000, stop = () => false } = {}) => new Promise((done) => {
    if (until > now() + patience) return done({ res: null, err: "", busy: true });   // the server is refusing for longer than this one can wait
    list.push({ ask, prio, patience, stop, done, t: now(), n: n++ }); next();
  });
}
/* the pieces of a long stretch, `size` to a question: the cut points are places to pass by, the line is the same */
export function groupStops(st, size) {
  const out = []; for (let i = 0; i < st.length - 1; i += size) out.push(st.slice(i, i + size + 1));
  if (out.length > 1 && out[out.length - 1].length === 2) { const l = out.pop(); out[out.length - 1].push(l[1]); }   // no question for one last piece alone
  return out;
}
