// node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { HELP, GLOSSARY } = require('../frontend/help.js');
const dir = path.join(__dirname, '../frontend');
const pages = new Set(fs.readdirSync(dir).filter(f => f.endsWith('.html')).flatMap(f => [...fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/Shell\.init\('(\w+)'/g)].map(m => m[1])));

test('every help page is a real page, and every page has help', () => {
  assert.deepStrictEqual(Object.keys(HELP).sort(), [...pages].sort());
});
test('every term a page names is in the glossary, and every entry is filled in', () => {
  for (const [p, h] of Object.entries(HELP)) for (const t of h.terms) assert.ok(GLOSSARY[t], `${p} names unknown term ${t}`);
  for (const [id, g] of Object.entries(GLOSSARY)) assert.ok(g.term && g.def && !/[.!]$/.test(g.def), id);
});
