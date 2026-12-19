const test = require('node:test'), assert = require('node:assert');
const { age, read } = require('../backend/profile.js');
const now = new Date('2026-12-17T10:00:00Z'), me = { name: ' Asha  Rao ', dob: '2004-05-09', goal: 'both' };

test('age counts full years, and only real dates', () => {
  assert.equal(age('2004-12-17', now), 22); assert.equal(age('2004-12-18', now), 21); assert.equal(age('2004-02-29', now), 22);
  for (const bad of ['2005-02-29', '2004-13-01', '17/12/2004', '', undefined]) assert.ok(Number.isNaN(age(bad, now)), String(bad));
});

test('profiles are tidied, and incomplete ones refused', () => {
  assert.deepEqual(read(me, now).ok, { name: 'Asha Rao', dob: '2004-05-09', goal: 'both' });
  assert.ok(read({ ...me, dob: '2013-12-17' }, now).ok); assert.match(read({ ...me, dob: '2013-12-18' }, now).error, /at least 13/);
  for (const bad of [null, { ...me, name: ' ' }, { ...me, name: 'x'.repeat(61) }, { ...me, dob: '2030-01-01' }, { ...me, dob: '1850-01-01' }, { ...me, goal: 'x' }]) assert.ok(read(bad, now).error);
});

test('CAT state: rest days are checked, bad ticks dropped, future times clamped', () => {
  const { catState } = require('../backend/profile');
  assert.deepStrictEqual(catState({ rest: { '2026-12-20': true } }, 100), { rest: { '2026-12-20': true }, ticks: [] });
  assert.deepStrictEqual(catState({ done: { '2026-12-18 Quant': 50, '2026-12-18 Big': 500, 'nope': 1, '2026-12-19 Neg': -1 } }, 100),
    { rest: undefined, ticks: [['2026-12-18 Quant', 50], ['2026-12-18 Big', 100]] });
  for (const bad of [{ rest: [] }, { rest: { 'x': true } }, { rest: { '2026-12-20': 'yes' } }, { done: [] }, { rest: Object.fromEntries([...Array(401)].map((_, i) => [new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), true])) }])
    assert.strictEqual(catState(bad), null);
});

test('stale: a token from before the last password change stops working, the fresh one keeps working', () => {
  const { stale } = require('../backend/profile.js');
  assert.strictEqual(stale(1000, null), false); // never changed
  assert.strictEqual(stale(999, '1000000'), true); // issued a second before the change (tokens_after comes back from Postgres as a string)
  assert.strictEqual(stale(1000, '1000000'), false); // the token issued with the change, same second
});
