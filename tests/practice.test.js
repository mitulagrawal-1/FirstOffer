process.env.LEETCODE_OUTBOUND_RPS = 1000;
const test = require('node:test'), assert = require('node:assert');
const X = require('../backend/practice.js'), LC = require('../backend/leetcode.js');
const START = Date.UTC(2026, 11, 16, 12), S = START / 1000, rules = { grace: 120, prior: false };

test('only a submission made during the session counts, with two minutes of grace', () => {
  const at = (...ts) => ts.map((timestamp) => ({ titleSlug: 'two-sum', timestamp }));
  assert.deepEqual(X.check(at(S + 60), 'two-sum', START, rules), { ts: S + 60 });
  assert.deepEqual(X.check(at(S - 900, S + 60), 'two-sum', START, rules), { ts: S + 60 });
  assert.deepEqual(X.check(at(S - 120), 'two-sum', START, rules), { ts: S - 120 });
  assert.equal(X.check(at(S - 121), 'two-sum', START, rules).code, 'LC_SOLVED_BEFORE_SESSION');
  assert.deepEqual(X.check(at(S - 900), 'two-sum', START, { ...rules, prior: true }), { ts: S - 900 });
  assert.equal(X.check(at(S + 60), '3sum', START, rules).code, 'LC_NOT_SOLVED');
  assert.equal(X.check([], 'two-sum', START, rules).code, 'LC_PROFILE_PRIVATE_OR_EMPTY');
});

test('usernames, profile links and codes', () => {
  for (const [s, u] of [[' Asha_1 ', 'Asha_1'], ['https://leetcode.com/u/asha-k/', 'asha-k'], ['leetcode.com/asha', 'asha'], ['https://evil.com/u/asha', null], ['a b', null], ['', null], [null, null], ['x'.repeat(31), null]]) assert.equal(X.username(s), u, s);
  assert.match(X.newCode(), /^dsa-[a-z0-9]{6}$/);
});

test('only real JPEG and PNG data of at most 4 MB is taken', () => {
  const url = (mime, b) => `data:${mime};base64,${Buffer.from(b).toString('base64')}`, jpg = [0xff, 0xd8, 0xff, 0xe0, 1, 2];
  assert.equal(X.image(url('image/jpeg', jpg)).mime, 'image/jpeg');
  for (const bad of [undefined, 'x', url('image/gif', jpg), url('image/png', jpg), url('image/jpeg', [...jpg, ...new Uint8Array(4.1 * 1024 * 1024)])]) assert.equal(X.image(bad), null);
});

test('hints are read from the answer, and code never gets through', async () => {
  assert.deepEqual(X.parse('HINT: Look at seen.\nAnd why.\nFOCUS: bug'), { text: 'Look at seen.\nAnd why.', focus: 'bug' });
  assert.deepEqual(X.parse('Just text'), { text: 'Just text', focus: 'approach' });
  const py = 'HINT: Try\ndef f(a):\n  seen = {}\n  for i in range(3):\n    seen[i] = 1\nFOCUS: bug';
  assert.ok(X.leaks(X.parse(py).text)); assert.ok(X.leaks('```x```'));
  assert.ok(!X.leaks('Your loop `while (l < r)` stops early.\nWhat if both are equal?\nFor each number, think about its partner.'));
  const asked = [], model = (...a) => async (t) => { asked.push(t); return a.shift() };
  assert.equal((await X.hint(model(py, 'HINT: In words.\nFOCUS: bug'), 'P', 1)).text, 'In words.'); assert.match(asked[1], /words only/);
  assert.ok(!X.leaks((await X.hint(model(py, py), 'P', 3)).text));
  assert.equal((await X.hint(model('HINT: ' + 'a'.repeat(3000)), 'P', 1)).text.length, 1200);
});

/* LeetCode with fetch replaced: each answer is used once */
const answers = async (list, run) => {
  const real = global.fetch, err = console.error; let calls = 0;
  global.fetch = async () => { calls++; const a = list.shift(); if (a instanceof Error) throw a; return new Response(typeof a == 'number' ? 'x' : JSON.stringify(a), { status: typeof a == 'number' ? a : 200 }) };
  console.error = () => {};
  try { await run(() => calls) } finally { global.fetch = real; console.error = err }
};
const recent = (v) => ({ data: { recentAcSubmissionList: v } }), down = { code: 'LC_UNAVAILABLE' };

test('recent submissions are parsed and cached, whatever the case of the name', () => answers([recent([{ titleSlug: 'two-sum', timestamp: '1766000000' }])], async (calls) => {
  const [a, b] = await Promise.all([LC.recentAccepted('Asha'), LC.recentAccepted('asha')]);
  assert.deepEqual(a, [{ titleSlug: 'two-sum', timestamp: 1766000000 }]); assert.equal(a, b); assert.equal(calls(), 1);
}));

test('a hidden list is empty, a missing user is null', () => answers([recent(null), { errors: [{ message: 'That user does not exist.' }], data: { matchedUser: null } }], async () => {
  assert.deepEqual(await LC.recentAccepted('hidden'), []); assert.equal(await LC.profile('nobody'), null);
}));

test('a new shape or an error is "unavailable", never "not solved", and is not cached', () => answers([recent([{ slug: 'two-sum' }]), { data: {} }, { errors: [{ message: 'Syntax' }], data: { matchedUser: null } }, recent([])], async () => {
  await assert.rejects(LC.recentAccepted('x'), down); await assert.rejects(LC.recentAccepted('x'), down); await assert.rejects(LC.profile('x'), down);
  assert.deepEqual(await LC.recentAccepted('x'), []);
}));

test('network errors and 5xx are tried once more, 4xx are not', () => answers([new Error('net'), recent([]), 500, 502, 403], async (calls) => {
  assert.deepEqual(await LC.recentAccepted('a'), []); assert.equal(calls(), 2);
  await assert.rejects(LC.recentAccepted('b'), down); assert.equal(calls(), 4);
  await assert.rejects(LC.recentAccepted('c'), down); assert.equal(calls(), 5);
}));

test('blank pictures are noticed, and big ones scaled down', () => {
  const P = require('../frontend/practice.js'), px = (...ys) => ys.flatMap((y) => [y, y, y, 255]);
  assert.ok(P.blank(px(0, 0, 3, 0))); assert.ok(P.blank(px(255, 255, 254))); assert.ok(!P.blank(px(20, 20, 200, 20)));
  assert.deepEqual(P.fit(3200, 1800), [1600, 900]); assert.deepEqual(P.fit(800, 600), [800, 600]);
});
