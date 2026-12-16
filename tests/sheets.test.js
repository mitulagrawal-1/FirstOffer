const test = require('node:test'), assert = require('node:assert');
const { SHEETS, slugs, find, progress } = require('../backend/sheets.js'), P = require('../backend/problems.json');

test('every sheet has its own id and only known problems, each once', () => {
  const known = new Set(P.map((p) => p.slug));
  assert.equal(new Set(SHEETS.map((s) => s.id)).size, SHEETS.length);
  for (const s of SHEETS) {
    const a = slugs(s);
    assert.ok(s.name && s.about && ['road', 'topic', 'number'].includes(s.kind) && a.length, s.id);
    assert.equal(new Set(a).size, a.length, s.id + ': a problem is in it twice');
    assert.equal(new Set(s.groups.map((g) => g[0])).size, s.groups.length, s.id + ': two groups share a name');
    assert.deepEqual(a.filter((x) => !known.has(x)), [], s.id);
  }
});

test('the number sheets hold every problem once, in order', () => {
  assert.equal(new Set(P.map((p) => p.num)).size, P.length);
  assert.deepEqual(SHEETS.filter((s) => s.kind == 'number').flatMap(slugs), [...P].sort((a, b) => a.num - b.num).map((p) => p.slug));
});

test('progress counts only what is in the sheet', () => {
  assert.deepEqual(progress(find('blind75'), new Set(['two-sum', 'zigzag-conversion'])), { completed: 1, total: 75 });
  assert.equal(find('nope'), undefined);
});
