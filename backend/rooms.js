/* Pomodoro lobbies: people who share one timer. A room is { code, v, timer, members: uid -> { name, seen }, invited: uid -> who asked them };
   v goes up with every change to the timer, and a change made against an older v is refused, so two people pressing Start at once start it once.
   shortcut: rooms live in this process's memory, so a restart closes them; move them to Postgres when the API runs on more than one instance */
const { randomInt } = require('crypto');

const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', MIN = 6e4, MODES = ['focus', 'short', 'long'];
const HERE = 90e3; // browsers slow the polling of a hidden tab to once a minute
const GONE = 12 * 36e5, MAX = 20;
const rooms = new Map();

const int = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
/* what a browser sends, checked; it gives the time left rather than the end, so clocks that disagree do not matter. null when it is not a timer */
function timer(t, now) {
  if (!t || !MODES.includes(t.mode) || !MODES.every((m) => int(t.len?.[m], 1, 90)) || !int(t.total, MIN, 90 * MIN) || !int(t.left, 0, t.total)
    || !int(t.done, 0, 1e4) || (t.over !== '' && !MODES.includes(t.over))) return null;
  return { mode: t.mode, total: t.total, left: t.left, end: t.run ? now + t.left : 0, over: t.over, done: t.done, len: { focus: t.len.focus, short: t.len.short, long: t.len.long } };
}
const here = (r, now) => [...r.members].filter(([, m]) => now - m.seen < HERE);
/* the room as one member sees it, or null for anyone who is not in it */
function view(code, uid, now) {
  const r = rooms.get(code), me = r?.members.get(uid);
  if (!me) return null;
  me.seen = now;
  const { end, ...t } = r.timer;
  return { code, v: r.v, timer: { ...t, run: !!end, left: end ? end - now : t.left }, members: here(r, now).map(([id, m]) => ({ name: m.name, you: id === uid })) };
}
const member = (name, now) => ({ name: String(name || '').trim().slice(0, 30) || 'Guest', seen: now });

function create(uid, name, t, now) {
  const ok = timer(t, now);
  if (!ok) return null;
  for (const [code, r] of rooms) if ([...r.members.values()].every((m) => now - m.seen > GONE)) rooms.delete(code);
  let code;
  do code = Array.from({ length: 6 }, () => ABC[randomInt(ABC.length)]).join(''); while (rooms.has(code));
  rooms.set(code, { v: 1, timer: ok, members: new Map([[uid, member(name, now)]]), invited: new Map() });
  return view(code, uid, now);
}
/* null: no such room; 'full' */
function join(code, uid, name, now) {
  const r = rooms.get(code);
  if (!r) return null;
  if (!r.members.has(uid) && here(r, now).length >= MAX) return 'full';
  r.members.set(uid, member(name, now)); r.invited.delete(uid);
  return view(code, uid, now);
}
/* { ok, room }: ok is false when somebody else changed the timer first; null for anyone not in the room, 'bad' for something that is not a timer */
function change(code, uid, v, t, now) {
  if (!view(code, uid, now)) return null;
  const r = rooms.get(code), next = timer(t, now);
  if (!next) return 'bad';
  const ok = v === r.v;
  if (ok) { r.timer = next; r.v++; }
  return { ok, room: view(code, uid, now) };
}
function leave(code, uid) {
  const r = rooms.get(code);
  if (r?.members.delete(uid) && !r.members.size) rooms.delete(code);
}
/* false when uid is not in the room. An invite lasts while the person who sent it is there */
function invite(code, uid, to, now) {
  if (!view(code, uid, now)) return false;
  rooms.get(code).invited.set(to, uid);
  return true;
}
/* what uid should see about a friend: 'together' in a lobby, 'invite' from them, 'invited' by us, or null. Their invite comes before ours, so two people who invite each other can still meet */
function between(uid, other, now) {
  let out = null;
  for (const [code, r] of rooms) {
    const on = (id) => now - (r.members.get(id)?.seen ?? 0) < HERE;
    if (on(uid) && on(other)) return { state: 'together', code };
    if (on(other) && r.invited.get(uid) === other) out = { state: 'invite', code };
    else if (on(uid) && r.invited.has(other)) out ||= { state: 'invited', code };
  }
  return out;
}
/* a deleted account leaves every lobby and its invites */
function forget(uid) {
  for (const [code, r] of rooms) { r.invited.delete(uid); for (const [to, by] of r.invited) if (by === uid) r.invited.delete(to); leave(code, uid) }
}
module.exports = { create, join, view, change, leave, invite, between, forget };
