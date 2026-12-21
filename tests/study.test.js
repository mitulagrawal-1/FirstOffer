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

test('without a topic, a short document still gets its share next to a long one', () => {
  const doc = (id, n) => Array.from({ length: n }, (_, i) => ({ doc_id: id, i }));
  const got = S.spread([...doc('book', 600), ...doc('paper', 5)], 12);
  assert.equal(got.length, 12);
  assert.equal(got.filter((r) => r.doc_id === 'paper').length, 5);
  assert.deepEqual(S.spread(doc('one', 100), 4).map((r) => r.i), [0, 25, 50, 75]); // one document: evenly spaced, as before
  assert.equal(S.spread(doc('a', 3), 12).length, 3);
});

test('the answer prompt asks the question, forbids guessing and wants no title', () => {
  const p = S.prompt('answer', 6, 'what is paging', [{ name: 'a.pdf', text: 'A' }]);
  assert.match(p, /Question: what is paging/); assert.match(p, /do not guess/); assert.match(p, /\[1\] \(a\.pdf\)/);
  assert.doesNotMatch(p, /"title"/); assert.doesNotMatch(p, /Focus on/);
  assert.equal(S.FIELD.answer, 'paragraphs'); assert.ok(!Object.hasOwn(S.FIELD, 'toString'));
});

test('one section or one question is asked for in the singular', () => {
  assert.equal(S.few(1, 'section'), '1 section');
  assert.equal(S.few(5, 'section'), '5 sections');
  const src = [{ name: 'a.pdf', text: 'x' }];
  assert.match(S.prompt('notes', 1, '', src), /1 section,/);
  assert.match(S.prompt('questions', 1, '', src), /1 multiple-choice question that/);
  assert.match(S.prompt('notes', 5, '', src), /5 sections,/);
  assert.match(S.prompt('questions', 5, '', src), /5 multiple-choice questions that/);
});
