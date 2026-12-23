/* What sign-up asks for besides email and password, checked. { ok: { name, dob, goal } } or { error } for the user */
const GOALS = ['jobs', 'cat', 'both'], MIN_AGE = 13;

/* full years between a YYYY-MM-DD date and now; NaN for a date that does not exist */
function age(dob, now = new Date()) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(dob), d = m && new Date(dob + 'T00:00:00Z');
  if (!m || isNaN(d) || d.toISOString().slice(0, 10) !== dob) return NaN; // 30 February rolls over to March
  const had = now.toISOString().slice(5, 10) >= dob.slice(5);
  return now.getUTCFullYear() - m[1] - (had ? 0 : 1);
}
function read(b, now) {
  const name = String(b?.name ?? '').trim().replace(/\s+/g, ' '), years = age(b?.dob, now);
  if (!name || name.length > 60) return { error: 'Enter your name, up to 60 characters' };
  if (!(years >= 0 && years <= 120)) return { error: 'Enter your date of birth' };
  if (years < MIN_AGE) return { error: `You must be at least ${MIN_AGE} to use ResumeForge` };
  if (!GOALS.includes(b.goal)) return { error: 'Choose what you are preparing for' };
  return { ok: { name, dob: b.dob, goal: b.goal } };
}
/* PUT /api/me/cat: { rest: {"YYYY-MM-DD": true|false} } replaces the rest-day changes; { done: {"date title": time} } adds ticks
   (moved up once from browsers that kept them locally). Malformed ticks are dropped; anything else malformed gives null */
const CAT_ID = /^\d{4}-\d\d-\d\d .{1,200}$/, DAY = /^\d{4}-\d\d-\d\d$/;
const obj = v => !!v && typeof v === 'object' && !Array.isArray(v);
function catState(b, now = Date.now()) {
  const { rest, done = {}, track } = obj(b) ? b : {};
  if (rest !== undefined && !(obj(rest) && Object.keys(rest).length <= 400 && Object.entries(rest).every(([d, v]) => DAY.test(d) && typeof v === 'boolean'))) return null;
  if (!obj(done) || Object.keys(done).length > 3000) return null;
  const ticks = Object.entries(done).filter(([k, at]) => CAT_ID.test(k) && Number.isSafeInteger(at) && at > 0).map(([k, at]) => [k, Math.min(at, now)]);
  if (track === undefined) return { rest, ticks };
  const t = catTrack(track);
  return t && { rest, ticks, track: t };
}
/* { track } replaces the topic tracker and mock log: { topics: {id: {s: stages done as bits, c: confidence 0-5, n: note, q: quiz scores,
   d, b: question bank numbers done, and to come back to}},
   mocks: [{ id, date, name, VARC|DILR|QA: {a: attempts, s: score}, pct, an: analysed, lesson, mistakes: [{ sec, topic, ref, type, what, rule, ok }] }], res, main,
   log: {date: {a, e: [{t: topic id or '', w: 'o' elsewhere or 'm' in a mock, n: questions, r: right or null}]}} questions done that day, a in the question bank;
   o and m on a day are totals from before entries had topics }.
   Only these fields are kept; a wrong type or a value out of range gives null */
const SECS = ['VARC', 'DILR', 'QA'];
const str = (v, n) => typeof v === 'string' && v.length <= n ? v : null;
const num = (v, lo, hi) => v === null || v === undefined ? null : typeof v === 'number' && v >= lo && v <= hi ? v : NaN; // NaN marks a bad value
function catTrack(t) {
  if (!obj(t) || JSON.stringify(t).length > 600000) return null;
  const { topics = {}, mocks = [], res = {}, main = {}, log = {} } = t, ID = /^[a-z0-9-]{1,60}$/;
  if (!obj(topics) || Object.keys(topics).length > 300 || !Array.isArray(mocks) || mocks.length > 200) return null;
  // res: {resource id: 0 not started, 1 using, 2 finished}; main: {resource section: id of the one main source}
  if (!obj(res) || Object.keys(res).length > 200 || !Object.entries(res).every(([k, v]) => ID.test(k) && [0, 1, 2].includes(v))) return null;
  if (!obj(main) || Object.keys(main).length > 20 || !Object.entries(main).every(([k, v]) => /^[\w ]{1,20}$/.test(k) && typeof v === 'string' && ID.test(v))) return null;
  const entry = e => obj(e) && (e.t === '' || typeof e.t === 'string' && ID.test(e.t)) && ['o', 'm'].includes(e.w) && Number.isInteger(e.n) && e.n > 0 && e.n <= 999
    && (e.r === null || Number.isInteger(e.r) && e.r >= 0 && e.r <= e.n);
  if (!Object.values(obj(log) ? log : {}).every(l => l?.e === undefined || Array.isArray(l.e) && l.e.length <= 60 && l.e.every(entry))) return null;
  if (!obj(log) || Object.keys(log).length > 1500 || !Object.entries(log).every(([d, l]) => DAY.test(d) && obj(l) && ['a', 'o', 'm'].every(k => l[k] === undefined || Number.isInteger(l[k]) && l[k] >= 0 && l[k] <= 9999))) return null;
  const out = { topics: {}, mocks: [], res: { ...res }, main: { ...main } };
  if (Object.keys(log).length) out.log = Object.fromEntries(Object.entries(log).map(([d, l]) => [d, { ...Object.fromEntries(['a', 'o', 'm'].filter(k => l[k] !== undefined).map(k => [k, l[k]])), ...(l.e?.length && { e: l.e.map(({ t, w, n, r }) => ({ t, w, n, r })) }) }]));
  for (const [k, v] of Object.entries(topics)) {
    const n = str(v?.n ?? '', 500);
    const q = v?.q ?? []; // quiz scores from the Questions tab: [{at, r: right, n: questions}]
    const nums = [v?.d ?? [], v?.b ?? []];
    if (!nums.every(a => Array.isArray(a) && a.length <= 200 && a.every(x => Number.isInteger(x) && x > 0 && x <= 9999))) return null;
    if (!/^[a-z0-9-]{1,60}$/.test(k) || !obj(v) || !Number.isInteger(v.s) || v.s < 0 || v.s > 31 || !Number.isInteger(v.c) || v.c < 0 || v.c > 5 || n === null
      || !Array.isArray(q) || q.length > 50 || !q.every(x => obj(x) && Number.isSafeInteger(x.at) && Number.isInteger(x.n) && x.n > 0 && x.n <= 50 && Number.isInteger(x.r) && x.r >= 0 && x.r <= x.n)) return null;
    out.topics[k] = q.length ? { s: v.s, c: v.c, n, q: q.map(({ at, r, n }) => ({ at, r, n })) } : { s: v.s, c: v.c, n };
    ['d', 'b'].forEach((f, i) => { if (nums[i].length) out.topics[k][f] = [...nums[i]] });
  }
  for (const m of mocks) {
    if (!obj(m) || !/^[\w-]{1,40}$/.test(m.id) || !(m.date === '' || DAY.test(m.date)) || str(m.name, 100) === null || str(m.lesson, 2000) === null
      || typeof m.an !== 'boolean' || !Array.isArray(m.mistakes) || m.mistakes.length > 200) return null;
    const c = { id: m.id, date: m.date, name: m.name, pct: num(m.pct, 0, 100), an: m.an, lesson: m.lesson, mistakes: [] };
    for (const s of SECS) c[s] = { a: num(m[s]?.a, 0, 100), s: num(m[s]?.s, -100, 300) };
    if (Number.isNaN(c.pct) || SECS.some(s => Number.isNaN(c[s].a) || Number.isNaN(c[s].s))) return null;
    for (const x of m.mistakes) {
      const y = { sec: x?.sec, ok: x?.ok }; for (const [k, n] of [['topic', 100], ['ref', 60], ['type', 40], ['what', 1000], ['rule', 1000]]) y[k] = str(x?.[k], n);
      if (!SECS.includes(y.sec) || typeof y.ok !== 'boolean' || Object.values(y).includes(null)) return null;
      c.mistakes.push(y);
    }
    out.mocks.push(c);
  }
  return out;
}
/* a token issued (iat, in seconds) before the account's last password change (ms) no longer counts */
const stale = (iat, after) => after != null && iat * 1000 < Number(after);
module.exports = { read, age, catState, catTrack, CAT_ID, stale };
