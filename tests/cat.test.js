// node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const Cat = require('../frontend/cat.js');
const ALL = Cat.parse(fs.readFileSync(path.join(__dirname, '../frontend/cat-2027.md'), 'utf8'));
const REST = new Set(ALL.filter(e => e.type == 'rest').map(e => e.date)), E = ALL.filter(e => e.type != 'rest');
const put = (s, today = '2026-12-16') => Cat.place(E, { done: {}, rest: {}, ...s }, today, REST);
const on = (p, d) => p.filter(e => e.on == d), main = L => L.filter(e => e.type != 'admin');
const each = f => { for (let d = E[0].date; d < '2027-11-27'; d = Cat.add(d, 1)) f(d) };

test('every row is complete, with its own key and the right weekday', () => {
  assert.equal(new Set(E.map(Cat.key)).size, E.length);
  for (const e of ALL) {
    assert.ok(e.section && e.phase && e.type && e.title, Cat.key(e));
    assert.equal(new Date(e.date).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }), e.day);
  }
  assert.ok(!E.some(e => e.title == 'Daily reading'));
});

test('two things every study day, none on a rest day', () => {
  const p = put({}); each(d => assert.equal(main(on(p, d)).length, REST.has(d) ? 0 : 2, d));
  assert.ok(p.every(e => e.on == e.date && !e.late && !e.from));
});

test('RC every 3rd study day and VA every 2nd', () => {
  const days = [...new Set(E.filter(e => ['RC', 'VA', 'QA', 'DILR'].includes(e.section)).map(e => e.date))];
  days.forEach((d, n) => { const s = E.filter(e => e.date == d).map(e => e.section); assert.equal(s.includes('RC'), n % 3 == 0, d); assert.equal(s.includes('VA'), n % 2 == 1, d) });
});

test('rest days: 10 weekdays in every full month, never two in a row', () => {
  const n = {}; for (const d of REST) n[d.slice(0, 7)] = (n[d.slice(0, 7)] || 0) + 1;
  for (let m = 1; m <= 10; m++) assert.equal(n['2027-' + String(m).padStart(2, '0')], 10, 'month ' + m);
  for (const d of REST) { assert.ok(![0, 6].includes(new Date(d).getUTCDay()), d); assert.ok(!REST.has(Cat.add(d, 1)), d) }
});

test('swapping a rest day slides the pairs and keeps two a day; an extra one doubles up only at the month end', () => {
  const swap = put({ rest: { '2027-01-12': false, '2027-01-13': true } });
  each(d => assert.equal(main(on(swap, d)).length, d == '2027-01-13' || REST.has(d) && d != '2027-01-12' ? 0 : 2, d));
  const extra = put({ rest: { '2027-01-13': true } });
  assert.equal(on(extra, '2027-01-13').length, 0);
  assert.deepEqual(on(extra, '2027-01-15').map(e => e.date), ['2027-01-13', '2027-01-13']);
  assert.equal(on(extra, '2027-01-31').length, 4);
  assert.ok(extra.every(e => e.date.slice(0, 7) == '2027-01' || e.on == e.date));
  const all = {}; each(d => all[d] = true); assert.equal(put({ rest: all }).length, E.length); // nothing lost even with no study days
});

test('missed work is carried to the next study day until done, and stays on the day it was done', () => {
  assert.equal(E[0].date, '2026-12-21'); // the plan starts on its launch day, so nobody begins with missed work
  const p = put({}, '2026-12-22'), first = E.filter(e => e.date == '2026-12-21');
  assert.deepEqual(on(p, '2026-12-22').map(e => e.from), ['', '', ...first.map(() => '2026-12-21')]);
  const done = { [Cat.key(first[1])]: Date.parse('2026-12-22T21:00+05:30') };
  assert.ok(on(put({ done }, '2026-12-25'), '2026-12-22').some(e => e.i == first[1].i && e.from == '2026-12-21'));
  assert.equal(on(put({}, '2026-12-25'), '2026-12-25').length, 0); // a rest day: it waits for the 26th
  for (const t of ['2027-11-27', '2027-11-28', '2027-12-05']) assert.deepEqual(on(put({}, t), '2027-11-28').map(e => e.type), ['exam']);
});

test('ics: one all-day entry per item, escaped and folded', () => {
  const s = Cat.ics(put({}));
  assert.equal(s.match(/BEGIN:VEVENT/g).length, E.length);
  assert.equal(new Set(s.match(/UID:.*(\r\n .*)*/g)).size, E.length);
  assert.ok(s.includes('DTSTART;VALUE=DATE:20271128\r\nDTEND;VALUE=DATE:20271129'));
  assert.ok(s.split('\r\n').every(l => Buffer.byteLength(l) <= 75));
  assert.ok(s.replace(/\r\n /g, '').includes('date\\, section\\, topic'));
});

test('streak: rest days and an unfinished today do not break it, a missed study day does', () => {
  const off = d => d == '2026-12-21', n = (days, t) => Cat.streak(Object.fromEntries(days.map(d => ['2026-12-' + d, 1])), off, '2026-12-' + t);
  assert.equal(n([], 20), 0);
  assert.equal(n([19, 20, 22], 22), 3);
  assert.equal(n([19, 20], 22), 2);
  assert.equal(n([18, 20], 20), 1);
  assert.equal(n([18, 19], 22), 0);
});

test('learning score: half for ticking, half for the best quiz, averaged over the day; reminders do not count', () => {
  const a = { date: 'd', title: 'a', type: 'study' }, b = { ...a, title: 'b' }, admin = { ...a, title: 'c', type: 'admin' };
  assert.equal(Cat.score([admin], {}, {}), null);
  assert.equal(Cat.score([a, b, admin], {}, {}), 0);
  assert.equal(Cat.score([a, b, admin], { 'd a': 1 }, { 'd a': [{ right: 1, total: 4 }, { right: 2, total: 4 }] }), 38);
  assert.equal(Cat.score([a], { 'd a': 1 }, { 'd a': [{ right: 4, total: 4 }] }), 100);
});

test('quiz from the model: unusable questions are dropped, too few is an error', () => {
  const q = { q: 'x', options: [1, 2, 3, 4], answer: 3 };
  assert.equal(Cat.quiz({ questions: [q, q, q, null, { ...q, answer: 4 }, { ...q, answer: '1' }, { ...q, options: [1] }] }).questions.length, 3);
  assert.throws(() => Cat.quiz({ questions: [q] }));
  assert.throws(() => Cat.quiz(null));
});

test('YouTube links: only real video addresses give an id, and titles must match', () => {
  for (const u of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3', 'https://youtu.be/dQw4w9WgXcQ', 'https://m.youtube.com/watch?a=1&v=dQw4w9WgXcQ']) assert.equal(Cat.ytid(u), 'dQw4w9WgXcQ', u);
  for (const u of ['https://www.youtube.com/@x', 'https://evil.com/watch?v=dQw4w9WgXcQ', 'javascript:1', undefined]) assert.equal(Cat.ytid(u), '', u);
  assert.ok(Cat.alike('Percentages for CAT', 'CAT Percentages full class'));
  assert.ok(!Cat.alike('Percentages for CAT', 'Never Gonna Give You Up'));
});

test('an old browser-only copy adds only what the server lacks', () => {
  const server = { done: { '2026-12-17 A': 5 }, rest: {} };
  assert.deepStrictEqual(Cat.merge({ done: { '2026-12-17 A': 9, '2026-12-18 B': 7, '2026-12-19 C': 'x' }, rest: { '2026-12-20': true } }, server),
    { done: { '2026-12-18 B': 7 }, rest: { '2026-12-20': true } });
  assert.deepStrictEqual(Cat.merge({ rest: { '2026-12-20': true } }, { done: {}, rest: { '2026-12-21': false } }), { done: {} }); // server rest days win
  assert.deepStrictEqual(Cat.merge(null, server), { done: {} });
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

test('a plan task finds its topic; tests and reminders have none; resource ids are unique', () => {
  const t = (section, title, details = '') => Cat.topicsFor({ section, title, details, type: 'study' })[0];
  assert.equal(t('DILR', 'DILR: Tables: learn the method').name, 'Tables & bar charts');
  assert.equal(t('QA', 'Quant: Percentages: learn').name, 'Percentages');
  assert.equal(t('VA', 'VA: para jumbles (TITA)').name, 'Para jumbles (TITA)');
  assert.equal(t('RC', 'RC: inference (economics)').name, 'Inference questions');
  assert.equal(t('QA', 'Quant: 22 questions in 40 min').hit, false); // no match: the person picks
  assert.equal(Cat.topicsFor({ section: 'QA', title: 'x', details: '', type: 'admin' }).length, 0);
  assert.equal(Cat.topicsFor({ section: 'Full test', title: 'Mock', details: '', type: 'mock' }).length, 0);
  const ids = Cat.RESOURCES.map(Cat.resId);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every(id => /^[a-z0-9-]{1,60}$/.test(id)));
  assert.ok(Object.values(Cat.RES_SEC).flat().every(s => Cat.RESOURCES.some(r => r[0] == s)));
});

test('questions: five groups cover every topic but the reading habit once; confidence follows the score', () => {
  assert.deepEqual(Cat.QGROUPS.map(g => g.name), ['Quant', 'LR', 'DI', 'VA', 'RC']);
  const ids = Cat.QGROUPS.flatMap(g => g.topics.map(t => t.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(Cat.TOPICS.filter(t => !ids.includes(t.id)).map(t => t.id), ['daily-reading-habit']);
  assert.deepEqual([[8, 8], [7, 8], [6, 8], [4, 8], [3, 8], [2, 8], [0, 5]].map(([r, n]) => Cat.conf(r, n)), [5, 5, 4, 3, 2, 1, 1]);
});

test('question bank: every topic in the Questions tab has entries that can be shown, timed and marked', () => {
  const dir = path.join(__dirname, '../backend/cat-questions'), one = g => ['Quant', 'VA'].includes(g.name);
  assert.deepEqual(fs.readdirSync(dir).sort(), Cat.QGROUPS.flatMap(g => g.topics.map(t => t.id + '.json')).sort());
  for (const g of Cat.QGROUPS) for (const { id } of g.topics) {
    const a = JSON.parse(fs.readFileSync(path.join(dir, id + '.json'), 'utf8'));
    assert.ok(a.length >= (one(g) ? 30 : 10), id + ' has ' + a.length);
    a.forEach((z, i) => {
      const at = `${id} #${i + 1}`;
      assert.ok(z.min > 0 && typeof z.passage == 'string' && z.table.every(r => r.length == z.table[0].length), at);
      assert.ok(one(g) ? z.questions.length == 1 : z.passage && z.questions.length >= 3, at);
      for (const q of z.questions) assert.ok(q.q && q.why && q.options.length == 4 && new Set(q.options).size == 4 && q.options[q.answer], at);
    });
  }
});
