// node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert');
const Study = require('../frontend/study.js'), S = require('../backend/study.js');

test('chunks cover the whole text, stay under the size and overlap', () => {
  const text = Array.from({ length: 300 }, (_, i) => `Sentence number ${i} is here.`).join(' ');
  const c = Study.chunk(text, 500, 100);
  assert.ok(c.length > 10 && c.every((s) => s.length <= 500));
  for (let i = 0; i < 300; i++) assert.ok(c.some((s) => s.includes(`number ${i} is`)), `sentence ${i} lost`);
  assert.ok(c[1].startsWith(c[0].slice(-60).trim().split(' ').slice(-2).join(' ')) || c[0].slice(-100).includes(c[1].slice(0, 20)));
  assert.deepEqual(Study.chunk('  short  '), ['short']);
  assert.deepEqual(Study.chunk(''), []);
  assert.ok(Study.chunk('x'.repeat(5000), 1200).every((s) => s.length <= 1200)); // no place to cut still ends
});

test('top finds the closest chunks; spread covers the folder', () => {
  const rows = [[1, 0], [0, 1], [0.9, 0.1]].map((v, i) => ({ i, emb: S.toBuf(v) }));
  assert.deepEqual(S.top(rows, [1, 0], 2).map((r) => r.i), [0, 2]);
  assert.ok(Math.abs(S.cos(S.toVec(S.toBuf([3, 4])), [3, 4]) - 1) < 1e-6);
  const many = Array.from({ length: 100 }, (_, i) => i);
  assert.deepEqual(S.spread(many, 4), [0, 25, 50, 75]);
  assert.deepEqual(S.spread([1, 2], 12), [1, 2]);
});

test('the prompt numbers its sources', () => {
  const p = S.prompt('questions', 5, 'paging', [{ name: 'a.pdf', text: 'A' }, { name: 'b.pdf', text: 'B' }]);
  assert.match(p, /5 multiple-choice/); assert.match(p, /\[2\] \(b\.pdf\)\nB/); assert.match(p, /Focus on: paging/);
});
