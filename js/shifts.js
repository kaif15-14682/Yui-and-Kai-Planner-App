// The shift features' working-out: Pillow Mail moments, handoffs, What-If, date fit, energy, the Orbit Clock
// and which cards Today shows. No screen code here, so all of it can be tested on its own.
import { addDays, makeSchedule, parseYmd, spanOf, ymd } from './schedule.js';

const HOUR = 36e5, MINUTE = 6e4;
const dayOf = ms => ymd(new Date(ms));
// A date plus minutes as a real moment. Going through Date keeps overnight minutes correct.
const dayTime = (ds, min) => { const d = parseYmd(ds); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, min).getTime(); };
const overlap = (a, b, x, y) => Math.max(0, Math.min(b, y) - Math.max(a, x));
// Work and classes are what a person leaves for and could take a day off from. Sleep and errands are not.
export const isDuty = x => x.kind === 'work' || x.kind === 'study';
const sumFree = (sched, ds) => sched.freeWindows(ds).reduce((n, [a, b]) => n + b - a, 0);

// One person's calendar over a run of days as real moments, earliest first.
function blocks(sched, who, fromDs, days) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const ds = addDays(fromDs, i);
    for (const x of sched.rawOn(ds)) if (x.who === who) { const [a, b] = spanOf(x); out.push({ ds, start: dayTime(ds, a), end: dayTime(ds, b), kind: x.kind, label: x.label }); }
  }
  return out.sort((p, q) => p.start - q.start);
}

/* ---------- next shared time ---------- */
// An overlap already under way counts even with under 90 minutes left. Future ones must be worth planning around.
export function nextTogether(sched, t, nm, days = 31) {
  const cur = sched.freeWindows(t).find(([a, b]) => a <= nm && nm < b);
  if (cur) return { ds: t, k: 0, w: cur, now: true, clear: false };
  for (let k = 0; k < days; k++) {
    const ds = addDays(t, k), wins = sched.freeWindows(ds, k === 0 ? nm : null);
    if (wins.length) return { ds, k, w: wins[0], now: false, clear: k > 0 && sched.dayClear(ds) };
  }
  return null;
}

/* ---------- Pillow Mail ---------- */
// The first time after `after` that a person wakes up, finishes a shift or class, or goes to bed, or null if they never do.
const ENDS = { wake: 'sleep', off: 'work', class: 'study' };
export function momentAfter(sched, who, moment, after) {
  const list = blocks(sched, who, addDays(dayOf(after), -1), 16);
  if (moment === 'bed') { const b = list.find(x => x.kind === 'sleep' && x.start > after); return b ? b.start : null; }
  const b = list.find(x => x.kind === ENDS[moment] && x.end > after);
  return b ? b.end : null;
}
export const pillowOptions = (sched, who, now) => ['wake', 'off', 'class', 'bed'].map(key => ({ key, at: momentAfter(sched, who, key, now) })).filter(o => o.at).sort((a, b) => a.at - b.at);
// When a note lands. A pillow note follows the calendar, so it moves if the shift moves, until it has landed.
export function noteArrival(n, sched) {
  const d = n.deliver;
  if (!d) return n.at;
  if (d.done) return d.done;
  return momentAfter(sched, n.from === 'a' ? 'b' : 'a', d.moment, n.at) ?? d.at;
}

/* ---------- Shift Handoff ---------- */
const HANDOFF_LEAD = 90 * MINUTE, HANDOFF_GRACE = 30 * MINUTE, REPLY_SHOWS = 12 * HOUR;
export function handoffDue(sched, who, now, handoffs) {
  const b = blocks(sched, who, addDays(dayOf(now), -1), 3).find(x => isDuty(x) && x.start - now <= HANDOFF_LEAD && now - x.start <= HANDOFF_GRACE);
  if (!b) return null;
  const key = b.ds + '-' + who;
  return handoffs[key] ? null : { key, start: b.start, end: b.end, label: b.label, kind: b.kind };
}
const handoffList = hs => Object.entries(hs).map(([id, h]) => ({ id, ...h }));
export const activeHandoff = (handoffs, from, now) => handoffList(handoffs).filter(h => h.from === from && h.end > now).sort((a, b) => b.at - a.at)[0] || null;
// A reply is for the end of the shift, so it stays out of the way until then.
export const replyReady = (handoffs, who, now, seenAt) => handoffList(handoffs).filter(h => h.from === who && h.reply && h.end <= now && now - h.end <= REPLY_SHOWS && h.end > seenAt).sort((a, b) => b.end - a.end)[0] || null;

/* ---------- What-If ---------- */
export function weekOf(ds) {
  const monday = addDays(ds, -((parseYmd(ds).getDay() + 6) % 7));
  return [0, 1, 2, 3, 4, 5, 6].map(i => addDays(monday, i));
}
export const weekFree = (sched, days) => days.map(ds => sumFree(sched, ds));
const dutyOf = who => x => x.who === who && isDuty(x);
export const pretendOff = (getData, who, off) => makeSchedule(getData, { skip: (x, ds) => off.has(ds) && dutyOf(who)(x) });
// Each day this person works, by how many shared minutes a day off would add, best first.
export function bestDaysOff(getData, who, days) {
  const real = makeSchedule(getData), total = s => weekFree(s, days).reduce((a, b) => a + b, 0), base = total(real);
  return days.filter(ds => real.rawOn(ds).some(dutyOf(who)))
    .map(ds => ({ ds, gain: total(pretendOff(getData, who, new Set([ds]))) - base }))
    .sort((a, b) => b.gain - a.gain);
}

/* ---------- Perfect-Fit Dates ---------- */
const PARTS = { morning: [300, 660], day: [540, 1020], eve: [960, 1290], night: [1200, 1740] };
// Ideas you added yourselves have no tags, so they fit any window of the shortest usable length.
export function fitsWindow(idea, [a, b], level) {
  const mins = idea.mins ?? 90, energy = idea.energy ?? 1, when = idea.when ?? ['any'];
  if (b - a < mins || energy > level) return false;
  if (when.includes('any')) return true;
  return when.some(p => overlap(a, b, ...PARTS[p]) >= Math.min(mins, 60));
}
// 3 is anything goes, 1 is nothing that needs energy. The tired one decides, and unknown energy limits nobody.
export function fitLevel(...pcts) {
  const known = pcts.filter(p => p != null);
  if (!known.length) return 3;
  const low = Math.min(...known);
  return low >= 60 ? 3 : low >= 35 ? 2 : 1;
}

/* ---------- Energy Forecast ---------- */
const FULL_SLEEP = 7.5;
const isNightShift = b => b.kind === 'work' && overlap(b.start, b.end, dayTime(b.ds, 1320), dayTime(b.ds, 1800)) >= 3 * HOUR;
export function nightsInARow(sched, who, ms) {
  const startedOn = ds => blocks(sched, who, ds, 1).some(b => isNightShift(b) && b.start <= ms);
  let ds = dayOf(ms), n = 0;
  if (!startedOn(ds)) ds = addDays(ds, -1);
  while (n < 31 && startedOn(ds)) { n++; ds = addDays(ds, -1); }
  return n;
}
// A rough guide, not a measurement: awake time, work, recent sleep and nights in a row. Null without sleep hours.
export function energyAt(sched, who, ms) {
  const list = blocks(sched, who, addDays(dayOf(ms), -4), 6), sleeps = list.filter(b => b.kind === 'sleep');
  const cur = sleeps.find(b => b.start <= ms && b.end > ms), last = sleeps.filter(b => b.end <= ms).pop();
  if (!cur && (!last || ms - last.end > 30 * HOUR)) return null;
  const nights = nightsInARow(sched, who, ms);
  const slept = sleeps.reduce((n, b) => n + overlap(b.start, b.end, ms - 72 * HOUR, ms), 0) / HOUR;
  const debt = Math.round(Math.max(0, FULL_SLEEP * 3 - slept) * 2) / 2;
  if (cur) return { pct: Math.round(Math.min(100, 40 + 60 * ((ms - cur.start) / HOUR) / FULL_SLEEP)), asleep: true, nights, debt, awake: 0 };
  const awake = (ms - last.end) / HOUR;
  const work = list.filter(isDuty).reduce((n, b) => n + overlap(b.start, b.end, last.end, ms), 0) / HOUR;
  const pct = 100 - 3 * awake - 1.5 * work - 2.5 * debt - 9 * Math.max(0, nights - 1);
  return { pct: Math.round(Math.min(100, Math.max(5, pct))), asleep: false, nights, debt, awake };
}
export const dayEnergy = (sched, who, ds) => energyAt(sched, who, dayTime(ds, 1080));

/* ---------- Orbit Clock ---------- */
export const clipDay = iv => iv.filter(i => i.e > 0 && i.s < 1440).map(i => ({ ...i, s: Math.max(i.s, 0), e: Math.min(i.e, 1440) }));
export function orbitArc(r, s, e, c = 130) {
  e = Math.min(e, s + 1439);
  const pt = m => { const a = m / 1440 * 2 * Math.PI - Math.PI / 2; return [(c + r * Math.cos(a)).toFixed(2), (c + r * Math.sin(a)).toFixed(2)]; };
  const [x0, y0] = pt(s), [x1, y1] = pt(e);
  return `M${x0} ${y0}A${r} ${r} 0 ${e - s > 720 ? 1 : 0} 1 ${x1} ${y1}`;
}
export function spanText(m) {
  const h = Math.floor(m / 60), x = m % 60;
  return (h ? h + 'h' : '') + (h && x ? ' ' : '') + (x ? x + 'm' : '');
}

/* ---------- Today ---------- */
const SHOW_AT = 40, MOST_CARDS = 4;
// Today only leads with what matters right now. The rest stays one tap away, under More for today.
export function rankToday(c) {
  const cards = [
    ['note', c.unread ? 100 : 0], ['reply', c.reply ? 98 : 0], ['handoffIn', c.handoffIn ? 96 : 0], ['handoffDue', c.handoffDue ? 94 : 0],
    ['free', c.freeNow ? 90 : 60], ['question', !c.answered ? 80 : c.bothAnswered ? 45 : 25], ['mini', c.soon ? 75 : 30],
    ['setup', c.needsHours ? 70 : 0], ['energy', c.lowEnergy ? 50 : 20]
  ].filter(([, p]) => p).map(([id, p]) => ({ id, p })).sort((a, b) => b.p - a.p);
  const top = cards.filter(x => x.p >= SHOW_AT).slice(0, MOST_CARDS), shown = new Set(top);
  return { top, more: cards.filter(x => !shown.has(x)) };
}

/* ---------- hours log ---------- */
// Past calendars aren't kept, so each finished day's shared time is written down for the look-backs.
export function hoursToLog(sched, logged, today, days = 7) {
  const out = [];
  for (let i = days; i >= 1; i--) { const ds = addDays(today, -i); if (!logged[ds]) out.push([ds, sumFree(sched, ds)]); }
  return out;
}
