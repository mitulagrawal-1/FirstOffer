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
module.exports = { read, age };
