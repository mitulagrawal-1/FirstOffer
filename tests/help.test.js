// node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { HELP, GLOSSARY, CHECKLIST, checklistState } = require('../frontend/help.js');
const dir = path.join(__dirname, '../frontend');
const pages = new Set(fs.readdirSync(dir).filter(f => f.endsWith('.html')).flatMap(f => [...fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/Shell\.init\('(\w+)'/g)].map(m => m[1])));

test('every help page is a real page, and every page has help', () => {
  assert.deepStrictEqual(Object.keys(HELP).sort(), [...pages].sort());
});
test('every term a page names is in the glossary, and every entry is filled in', () => {
  for (const [p, h] of Object.entries(HELP)) for (const t of h.terms) assert.ok(GLOSSARY[t], `${p} names unknown term ${t}`);
  for (const [id, g] of Object.entries(GLOSSARY)) assert.ok(g.term && g.def && !/[.!]$/.test(g.def), id);
});

test('Getting started lists what each goal needs, and the extension does not count on phones', () => {
  const ids = (g, f = {}) => checklistState(g, f).items.map((c) => c.id);
  assert.deepStrictEqual(ids('jobs'), ['ai', 'follow', 'link', 'ext', 'study', 'resume']);
  assert.deepStrictEqual(ids('cat'), ['ai', 'cat', 'study', 'resume']);
  assert.deepStrictEqual(ids('both'), CHECKLIST.map((c) => c.id));
  assert.deepStrictEqual(ids(undefined), ids('both')); // goal not loaded yet
  const pc = checklistState('both', { desktop: true, ai: true, cat: true });
  assert.deepStrictEqual([pc.done, pc.total], [2, 7]);
  const phone = checklistState('jobs', { follow: true });
  assert.deepStrictEqual([phone.done, phone.total, phone.items.find((c) => c.id == 'ext').skip], [1, 5, true]);
  const hasExt = checklistState('jobs', { ext: true }); // installed counts even where the page thinks it is a phone
  assert.deepStrictEqual([hasExt.done, hasExt.total], [1, 6]);
  for (const c of CHECKLIST) assert.ok(c.name && c.why && !/[.!]$/.test(c.why) && c.do, c.id);
});
test('every page help has a name', () => { for (const [p, h] of Object.entries(HELP)) assert.ok(h.name, p) });
