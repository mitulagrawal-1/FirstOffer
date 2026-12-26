// node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const Cat = require('../frontend/cat.js');

test('daily log: counts add up the bank, other and mock questions; mock entries and the mock log are not added twice', () => {
  const mock = (date, a, b) => ({ date, VARC: { a }, DILR: { a: null }, QA: { a: b } });
  const e = (w, n, t = '') => ({ t, w, n, r: null });
  const t = { topics: {}, mocks: [mock('2027-01-02', 16, 20), mock('2027-01-03', 10, 5), mock('', 9, 9), mock('2027-01-05', null, null)],
    log: { '2027-01-01': { a: 5, o: 2, e: [e('o', 7), e('o', 3, 'averages')] }, '2027-01-02': { e: [e('m', 4)] }, '2027-01-03': { m: 1, e: [e('m', 39)] }, '2027-01-04': {} } };
  assert.deepEqual(Cat.counts(t), { '2027-01-01': { a: 5, o: 12, m: 0, n: 17 }, '2027-01-02': { a: 0, o: 0, m: 36, n: 36 }, '2027-01-03': { a: 0, o: 0, m: 40, n: 40 } });
  const at = Date.parse('2026-12-22T20:00:00Z'); // already the 23rd in India
  assert.deepEqual(Cat.counts({ topics: { a: { q: [{ at, r: 1, n: 5 }, { at, r: 1, n: 1 }] }, b: {} }, mocks: [] }), { '2026-12-23': { a: 6, o: 0, m: 0, n: 6 } });
});

test('topic progress: right answers, mocks and confidence fill it, open mock mistakes take off, never below 0 or over 100', () => {
  const p = (x, id = 'averages') => Cat.progress({ topics: {}, mocks: [], ...x })[id];
  const log = (...e) => ({ d: { e: e.map(([t, w, n, r]) => ({ t, w, n, r })) } }), miss = (n, ok) => [{ mistakes: Array(n).fill({ topic: ' averages ', ok }) }];
  assert.equal(p({}).p, 0);
  assert.equal(p({ topics: { averages: { c: 0, q: [{ r: 1, n: 1 }, { r: 4, n: 5 }] } } }).p, 10); // 5 of 25
  assert.equal(p({ log: log(['averages', 'o', 20, null]) }).p, 20); // half of 20
  assert.equal(p({ log: log(['averages', 'o', 20, 0]) }).p, 0);
  assert.equal(p({ log: log(['averages', 'm', 9, 5], ['', 'o', 50, 50], ['gone', 'o', 9, 9]) }).p, 20);
  assert.equal(p({ topics: { averages: { c: 5 } }, mocks: miss(2, false) }).p, 20);
  assert.equal(p({ topics: { averages: { c: 5 } }, mocks: miss(2, true) }).p, 30);
  assert.equal(p({ mocks: miss(3, false) }).p, 0);
  assert.equal(p({ topics: { averages: { c: 5, q: [{ r: 40, n: 40 }] } }, log: log(['averages', 'm', 30, 30]) }).p, 100);
});

test('streak: days in a row; an unfinished today does not break it', () => {
  const n = (days, t) => Cat.streak(Object.fromEntries(days.map(d => ['2026-12-' + d, 1])), '2026-12-' + t);
  assert.deepEqual([n([], 20), n([20, 21, 22], 22), n([20, 21], 22), n([18, 20], 20), n([18, 19], 22)], [0, 3, 2, 1, 0]);
});

test('resource ids are unique', () => {
  const ids = Cat.RESOURCES.map(Cat.resId);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every(id => /^[a-z0-9-]{1,60}$/.test(id)));
});

test('tracker data: topic ids unique and the shape the server accepts, links are https', () => {
  const ids = Cat.TOPICS.map(t => t.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every(id => /^[a-z0-9-]{1,60}$/.test(id)) && ids.length <= 300);
  assert.ok(Cat.TOPICS.every(t => ['QA', 'VARC', 'DILR'].includes(t.sec)));
  assert.ok(Cat.RESOURCES.every(r => r.length == 4 && r[3].startsWith('https://')));
  assert.ok(Cat.MISTAKES.every(m => m.length <= 40));
});

test('mock total adds the sections given; due lists unsolved mistakes from a week after the mock', () => {
  assert.equal(Cat.total({ VARC: { s: 30 }, DILR: { s: -2 }, QA: { s: null } }), 28);
  assert.equal(Cat.total({ VARC: { s: null }, DILR: {}, QA: { s: null } }), null);
  const mk = (date, ok) => ({ date, mistakes: [{ ok }] });
  const d = Cat.due([mk('2027-09-10', false), mk('2027-09-01', false), mk('2027-09-01', true), mk('', false)], '2027-09-17');
  assert.deepEqual(d.map(x => x.on), ['2027-09-08', '2027-09-17']);
});

test('questions: five groups cover every topic but the reading habit once; confidence follows the score', () => {
  assert.deepEqual(Cat.QGROUPS.map(g => g.name), ['Quant', 'LR', 'DI', 'VA', 'RC']);
  const ids = Cat.QGROUPS.flatMap(g => g.topics.map(t => t.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(Cat.TOPICS.filter(t => !ids.includes(t.id)).map(t => t.id), ['daily-reading-habit']);
  assert.deepEqual([[8, 8], [7, 8], [6, 8], [4, 8], [3, 8], [2, 8], [0, 5]].map(([r, n]) => Cat.conf(r, n)), [5, 5, 4, 3, 2, 1, 1]);
});

test('recent scores and the confidence they suggest', () => {
  const a = (...rs) => rs.map(r => ({ r, n: 1 }));
  assert.deepEqual(Cat.recent(undefined), { r: 0, n: 0 });
  assert.deepEqual(Cat.recent([{ r: 0, n: 5 }, ...a(1, 1, 1, 1, 1, 1, 1, 1, 1, 0)]), { r: 9, n: 10 }); // the old 5 no longer count
  assert.deepEqual(Cat.recent([{ r: 2, n: 4 }, { r: 4, n: 4 }]), { r: 6, n: 8 });
  assert.deepEqual([a(1, 1), a(1, 1, 1), a(0, 0, 1), undefined].map(Cat.suggest), [0, 5, 2, 0]);
});

test('palette state of a question, also after the quiz was saved and read back', () => {
  const q = { picks: [0, , 2], marks: [0, 1, 1], seen: [1, 1, 1, 1] };
  for (const r of [q, JSON.parse(JSON.stringify(q))]) assert.deepEqual([0, 1, 2, 3, 4].map(i => Cat.qstat(r, i)), ['a', 'm', 'am', 'n', '']);
});

test('next set: the first not done after this one, then from the start; none when all are done', () => {
  assert.deepEqual([Cat.nextN(4, [2], 1), Cat.nextN(4, [3, 4], 3), Cat.nextN(4, [1, 2, 4], 4), Cat.nextN(3, [1, 2, 3], 2), Cat.nextN(0, [], 1)], [3, 1, 3, undefined, undefined]);
});

test('question bank: every topic in the Questions tab has entries that can be shown, timed and marked', () => {
  const dir = path.join(__dirname, '../backend/cat-questions'), one = g => ['Quant', 'VA'].includes(g.name);
  assert.deepEqual(fs.readdirSync(dir).sort(), Cat.QGROUPS.flatMap(g => g.topics.map(t => t.id + '.json')).sort());
  for (const g of Cat.QGROUPS) for (const { id } of g.topics) {
    const a = JSON.parse(fs.readFileSync(path.join(dir, id + '.json'), 'utf8'));
    assert.ok(a.length >= (one(g) ? 50 : 30), id + ' has ' + a.length);
    a.forEach((z, i) => {
      const at = `${id} #${i + 1}`;
      assert.ok(z.min > 0 && /^[EMH]$/.test(z.dif) && typeof z.passage == 'string' && z.table.every(r => r.length == z.table[0].length), at);
      assert.ok(one(g) ? z.questions.length == 1 : z.passage && z.questions.length >= 3, at);
      for (const q of z.questions) assert.ok(q.q && q.why && q.options.length == 4 && new Set(q.options).size == 4 && q.options[q.answer], at);
    });
  }
});
