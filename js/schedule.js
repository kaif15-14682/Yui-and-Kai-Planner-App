// The schedule model: who is busy when, and when you're both free. Pure, so the same code runs on the
// phone and in the tests, and What-If can run it again on a pretend week.
export const pad = n => String(n).padStart(2, '0');
export const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (ds, n) => { const d = parseYmd(ds); d.setDate(d.getDate() + n); return ymd(d); };
export const toMin = t => { const [h, m] = (t || '0:0').split(':').map(Number); return h * 60 + m; };
export const spanOf = x => { const a = toMin(x.start); let b = toMin(x.end); if (b <= a) b += 1440; return [a, b]; };
export const MIN_GAP = 90;

// getData returns { routines, shifts, settings }. An optional skip(entry, date) drops entries, which is how
// What-If pretends a shift away.
export function makeSchedule(getData, { skip } = {}) {
  let idx = null, memo = new Map();
  function invalidate() { idx = null; }
  function rawOn(ds) {
    const { shifts, routines } = getData();
    if (!idx) { idx = {}; memo = new Map(); for (const [id, s] of Object.entries(shifts)) (idx[s.date] ||= []).push({ ...s, id, kind: s.kind || 'work' }); }
    let r = memo.get(ds); if (r) return r;
    const wd = parseYmd(ds).getDay();
    r = [...(idx[ds] || [])];
    for (const [id, x] of Object.entries(routines)) if (x.day === wd && (!x.from || ds >= x.from)) r.push({ ...x, id, date: ds, kind: x.kind || 'work', routine: true });
    if (skip) r = r.filter(x => !skip(x, ds));
    r.sort((a, b) => toMin(a.start) - toMin(b.start));
    memo.set(ds, r); return r;
  }
  // Busy intervals in minutes from this date's midnight, including overnight spill from the day before.
  function busyOn(ds, who) {
    const out = [];
    for (const [off, d] of [[-1440, addDays(ds, -1)], [0, ds], [1440, addDays(ds, 1)]])
      for (const x of rawOn(d)) if (!who || x.who === who) { const [a, b] = spanOf(x); out.push({ s: a + off, e: b + off, kind: x.kind, label: x.label, who: x.who }); }
    return out.filter(i => i.e > 0 && i.s < 2880).sort((p, q) => p.s - q.s);
  }
  function awake() { const { settings } = getData(); const s = toMin(settings.awakeStart || '08:00'); let e = toMin(settings.awakeEnd || '00:00'); if (e <= s) e += 1440; return [s, e]; }
  function freeWindows(ds, from) {
    let [ws, we] = awake(); if (from != null) ws = Math.max(ws, from);
    const iv = busyOn(ds).map(i => [Math.max(i.s, ws), Math.min(i.e, we)]).filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
    let cur = ws; const out = [];
    for (const [a, b] of iv) { if (a > cur) out.push([cur, a]); cur = Math.max(cur, b); }
    if (cur < we) out.push([cur, we]);
    return out.filter(([a, b]) => b - a >= MIN_GAP);
  }
  function dayClear(ds) { const [ws, we] = awake(); return !busyOn(ds).some(i => i.e > ws && i.s < we); }
  return { invalidate, rawOn, busyOn, awake, freeWindows, dayClear };
}
