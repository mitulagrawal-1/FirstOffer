const test = require('node:test'), assert = require('node:assert');
const Rooms = require('../backend/rooms.js'), Pomo = require('../frontend/pomo.js');
const T = new Date(2026, 11, 16, 12).getTime(), MIN = 6e4;
const open = () => { const r = Rooms.create(1, 'Asha', Pomo.wire(Pomo.fresh('focus'), T), T); Rooms.join(r.code, 2, ' Ravi ', T); return r };

test('everyone sees the timer one member started, whatever their own clock says', () => {
  const r = open(), s = Pomo.toggle(Pomo.unwire(r.timer, T), T);
  assert.ok(Rooms.change(r.code, 1, r.v, Pomo.wire(s, T), T).ok);
  Rooms.view(r.code, 1, T + 5 * MIN); // Asha's browser polls too
  const b = Rooms.view(r.code, 2, T + 5 * MIN), skew = 7 * MIN, theirs = Pomo.unwire(b.timer, T + 5 * MIN + skew);
  assert.equal(Pomo.left(theirs, T + 5 * MIN + skew), 20 * MIN);
  assert.deepEqual(b.members, [{ name: 'Asha', you: false }, { name: 'Ravi', you: true }]);
});

test('two people pressing Start at once start it once', () => {
  const r = open(), t = Pomo.wire(Pomo.toggle(Pomo.unwire(r.timer, T), T), T);
  assert.ok(Rooms.change(r.code, 1, r.v, t, T).ok);
  const late = Rooms.change(r.code, 2, r.v, { ...t, run: false }, T);
  assert.ok(!late.ok); assert.ok(late.room.timer.run);
});

test('members finish a phase alike, even on different days', () => {
  const r = open(), s = { ...Pomo.unwire(r.timer, T), done: 3 };
  Rooms.change(r.code, 1, r.v, Pomo.wire(Pomo.toggle(s, T), T), T);
  const t = Rooms.view(r.code, 2, T + 26 * MIN).timer;
  for (const now of [T, T + 864e5]) { const e = Pomo.settle(Pomo.unwire(t, now), now); assert.equal(e.mode, 'long'); assert.equal(e.done, 4); assert.equal(e.over, 'focus') }
});

test('outsiders and bad timers are refused; people who go quiet drop off and come back; the last one out closes it', () => {
  const r = open(), t = Pomo.wire(Pomo.fresh('focus'), T);
  assert.equal(Rooms.view(r.code, 3, T), null); assert.equal(Rooms.change(r.code, 3, r.v, t, T), null); assert.equal(Rooms.join('NOPE22', 3, 'x', T), null);
  for (const bad of [null, { ...t, mode: '<b>' }, { ...t, left: 1e12 }, { ...t, total: NaN }, { ...t, over: 'x' }, { ...t, len: { focus: 0, short: 5, long: 15 } }]) assert.equal(Rooms.change(r.code, 1, r.v, bad, T), 'bad');
  assert.equal(Rooms.view(r.code, 1, T + 2 * MIN).members.length, 1); assert.equal(Rooms.view(r.code, 2, T + 2 * MIN).members.length, 2);
  Rooms.leave(r.code, 1); Rooms.leave(r.code, 2); assert.equal(Rooms.join(r.code, 1, 'x', T), null);
});

test('a lobby holds 20', () => {
  const r = open(); for (let i = 3; i <= 20; i++) assert.notEqual(Rooms.join(r.code, i, 'p', T), 'full');
  assert.equal(Rooms.join(r.code, 21, 'p', T), 'full'); assert.notEqual(Rooms.join(r.code, 2, 'p', T), 'full');
});

// ids of their own: rooms the other tests opened are still around
test('an invite reaches the friend while its sender is there, and ends when they join', () => {
  const r = Rooms.create(101, 'Asha', Pomo.wire(Pomo.fresh('focus'), T), T), see = (a, b, t = T) => Rooms.between(a, b, t)?.state;
  assert.equal(see(101, 102), undefined); assert.equal(Rooms.invite(r.code, 103, 102, T), false);
  assert.ok(Rooms.invite(r.code, 101, 102, T));
  assert.deepEqual(Rooms.between(102, 101, T), { state: 'invite', code: r.code }); assert.equal(see(101, 102), 'invited'); assert.equal(see(103, 101), undefined);
  assert.equal(see(102, 101, T + 2 * MIN), undefined);
  const own = Rooms.create(102, 'Ravi', Pomo.wire(Pomo.fresh('focus'), T), T); Rooms.invite(own.code, 102, 101, T);
  assert.equal(see(101, 102), 'invite'); assert.equal(see(102, 101), 'invite'); // each invited the other: both can join
  Rooms.leave(own.code, 102); Rooms.join(r.code, 102, 'Ravi', T);
  assert.equal(see(101, 102), 'together'); Rooms.leave(r.code, 102); assert.equal(see(102, 101), undefined);
});

test('a deleted account leaves its lobbies, and its invites go with it', () => {
  const r = open(), solo = Rooms.create(7, 'Solo', Pomo.wire(Pomo.fresh('focus'), T), T);
  Rooms.invite(r.code, 1, 3, T); Rooms.invite(r.code, 2, 1, T);
  Rooms.forget(1);
  assert.deepStrictEqual(Rooms.view(r.code, 2, T).members.map((m) => m.name), ['Ravi']);
  assert.strictEqual(Rooms.between(3, 1, T), null); // the invite user 1 sent is gone
  assert.strictEqual(Rooms.join(r.code, 1, 'Asha', T)?.code, r.code); // a new account with the same id could still join
  Rooms.forget(7);
  assert.strictEqual(Rooms.view(solo.code, 7, T), null); // a lobby left empty is removed
});
