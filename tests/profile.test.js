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

test('CAT tracker: known fields kept, extras dropped, bad values rejected', () => {
  const { catTrack, catState } = require('../backend/profile');
  const mi = { sec: 'QA', topic: 'Remainders', ref: 'Q 18', type: 'Concept gap', what: 'x', rule: 'y', ok: false };
  const mock = { id: 'm1', date: '2027-09-05', name: 'Mock 1', VARC: { a: 16, s: 30 }, DILR: { a: 10, s: -2 }, QA: {}, pct: 82.5, an: true, lesson: '', mistakes: [{ ...mi, junk: 1 }], junk: 1 };
  assert.deepStrictEqual(catTrack({ topics: { percentages: { s: 5, c: 3 } }, mocks: [mock], junk: 1 }), {
    topics: { percentages: { s: 5, c: 3, n: '' } },
    mocks: [{ id: 'm1', date: '2027-09-05', name: 'Mock 1', pct: 82.5, an: true, lesson: '', mistakes: [mi], VARC: { a: 16, s: 30 }, DILR: { a: 10, s: -2 }, QA: { a: null, s: null } }], res: {}, main: {}
  });
  assert.deepStrictEqual(catTrack({ topics: { a: { s: 2, c: 4, q: [{ at: 1, r: 3, n: 8, x: 1 }] } } }).topics.a, { s: 2, c: 4, n: '', q: [{ at: 1, r: 3, n: 8 }] });
  assert.deepStrictEqual(catTrack({ topics: { a: { s: 0, c: 0, d: [3, 1], b: [3] }, z: { s: 0, c: 0, d: [], b: [] } } }).topics, { a: { s: 0, c: 0, n: '', d: [3, 1], b: [3] }, z: { s: 0, c: 0, n: '' } });
  for (const x of [{ d: 'x' }, { d: [0] }, { b: ['1'] }, { b: Array(201).fill(1) }]) assert.strictEqual(catTrack({ topics: { a: { s: 0, c: 0, ...x } } }), null);
  assert.deepStrictEqual(catTrack({ log: { '2026-12-23': { a: 3, o: 0, x: 1 } } }).log, { '2026-12-23': { a: 3, o: 0 } });
  const en = { t: 'averages', w: 'o', n: 5, r: null };
  assert.deepStrictEqual(catTrack({ log: { '2026-12-23': { e: [{ ...en, x: 1 }, { t: '', w: 'm', n: 3, r: 3 }] } } }).log, { '2026-12-23': { e: [en, { t: '', w: 'm', n: 3, r: 3 }] } });
  for (const bad of [{ ...en, t: 'A b' }, { ...en, w: 'x' }, { ...en, n: 0 }, { ...en, r: 6 }, { ...en, r: undefined }, null]) assert.strictEqual(catTrack({ log: { '2026-12-23': { e: [bad] } } }), null);
  for (const log of [[], { soon: { a: 1 } }, { '2026-12-23': { o: -1 } }, { '2026-12-23': { m: 1.5 } }, { '2026-12-23': 3 }]) assert.strictEqual(catTrack({ log }), null);
  assert.deepStrictEqual(catTrack({}), { topics: {}, mocks: [], res: {}, main: {} });
  assert.deepStrictEqual(catTrack({ res: { 'rodha-quant': 2 }, main: { Quant: 'rodha-quant' } }), { topics: {}, mocks: [], res: { 'rodha-quant': 2 }, main: { Quant: 'rodha-quant' } });
  for (const bad of [null, [], { topics: [] }, { topics: { 'Bad Id': { s: 0, c: 0 } } }, { topics: { a: { s: 32, c: 0 } } }, { topics: { a: { s: 0, c: 6 } } }, { topics: { a: { s: 0, c: 0, q: [{ at: 1, r: 9, n: 8 }] } } }, { topics: { a: { s: 0, c: 0, q: {} } } },
    { mocks: [{ ...mock, id: 'a b' }] }, { mocks: [{ ...mock, date: 'soon' }] }, { mocks: [{ ...mock, pct: 101 }] }, { mocks: [{ ...mock, QA: { s: '9' } }] },
    { mocks: [{ ...mock, mistakes: [{ ...mi, sec: 'GK' }] }] }, { mocks: [{ ...mock, mistakes: [{ ...mi, what: 'z'.repeat(1001) }] }] }, { res: { a: 3 } }, { res: { 'A B': 1 } }, { main: { Quant: 'Bad Id' } }, { main: [] }])
    assert.strictEqual(catTrack(bad), null, JSON.stringify(bad).slice(0, 80));
  assert.strictEqual(catState({ track: { topics: [] } }), null);
  assert.deepStrictEqual(catState({ track: {} }).track, { topics: {}, mocks: [], res: {}, main: {} });
});

test('stale: a token from before the last password change stops working, the fresh one keeps working', () => {
  const { stale } = require('../backend/profile.js');
  assert.strictEqual(stale(1000, null), false); // never changed
  assert.strictEqual(stale(999, '1000000'), true); // issued a second before the change (tokens_after comes back from Postgres as a string)
  assert.strictEqual(stale(1000, '1000000'), false); // the token issued with the change, same second
});
