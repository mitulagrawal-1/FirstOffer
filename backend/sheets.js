/* The sheets people follow: the lists in sheets.json, then every free LeetCode question by number, 500 to a sheet.
   { id, name, kind: 'road' | 'topic' | 'number', about, groups: [[name, [slug]]] } */
const list = require('./problems.json');

const numbers = [];
for (let a = 1; a <= Math.max(...list.map((p) => p.num)); a += 500) {
  const groups = [];
  for (let b = a; b < a + 500; b += 50) {
    const slugs = list.filter((p) => p.num >= b && p.num < b + 50).map((p) => p.slug); // in number order in the file
    if (slugs.length) groups.push([`${b} to ${b + 49}`, slugs]);
  }
  numbers.push({ id: 'n' + a, name: `LeetCode ${a} to ${a + 499}`, kind: 'number', about: 'LeetCode questions in number order', groups });
}
const SHEETS = [...require('./sheets.json'), ...numbers];
const slugs = (s) => s.groups.flatMap((g) => g[1]);
const find = (id) => SHEETS.find((s) => s.id === id);
/* how much of a sheet is done; done: a Set of slugs */
const progress = (s, done) => { const a = slugs(s); return { completed: a.filter((x) => done.has(x)).length, total: a.length }; };

module.exports = { SHEETS, slugs, find, progress };
