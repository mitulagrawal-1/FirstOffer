const test = require('node:test'), assert = require('node:assert');
const Pomo = require('../frontend/pomo.js');
const T = new Date(2026, 11, 16, 12).getTime(), MIN = 6e4;
const run = (s, now) => Pomo.settle(Pomo.toggle(s, now), now + Pomo.LEN[s.mode] * MIN);

test('four focus sessions: short breaks between them, then a long one', () => {
  let s = Pomo.fresh('focus'), t = T; const seen = [];
  for (let i = 0; i < 8; i++) { seen.push(s.mode); const len = Pomo.LEN[s.mode] * MIN; s = run(s, t); t += len; assert.equal(s.end, 0) }
  assert.deepEqual(seen, ['focus', 'short', 'focus', 'short', 'focus', 'short', 'focus', 'long']);
  assert.equal(s.mode, 'focus'); assert.equal(s.done, 4); assert.equal(s.over, 'long');
});

test('pausing keeps the time left, and a paused timer stays active', () => {
  const s = Pomo.toggle(Pomo.toggle(Pomo.fresh('focus'), T), T + 10 * MIN);
  assert.equal(s.left, 15 * MIN); assert.ok(Pomo.active(s)); assert.equal(Pomo.left(s, T + 99 * MIN), 15 * MIN);
  assert.equal(Pomo.left(Pomo.toggle(s, T + 60 * MIN), T + 61 * MIN), 14 * MIN);
  assert.ok(!Pomo.active(Pomo.fresh('focus', s)));
});

test('a timer that ran out while the site was closed counts for its own day and is not announced late', () => {
  const s = Pomo.toggle(Pomo.fresh('focus'), T);
  assert.equal(Pomo.settle(s, T + 2 * 60 * MIN).done, 1); assert.equal(Pomo.settle(s, T + 2 * 60 * MIN).over, '');
  assert.equal(Pomo.settle(s, T + 24 * 60 * MIN).done, 0);
});

test('clock', () => assert.deepEqual([25 * MIN, 61e3, 500, 0].map(Pomo.clock), ['25:00', '01:01', '00:01', '00:00']));
