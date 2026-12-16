/* Checks every question in problems.json against LeetCode, one a second: node validate-slugs.js. Name slugs after it to check only those */
process.env.LEETCODE_OUTBOUND_RPS = 1;
const lc = require('./leetcode');

(async () => {
  let wrong = 0;
  const say = (p, m) => { wrong++; console.log(`${p.slug}: ${m}`); };
  const only = process.argv.slice(2);
  for (const p of require('./problems.json').filter((p) => !only.length || only.includes(p.slug))) {
    const q = await lc.question(p.slug).catch((e) => e);
    if (!q) say(p, 'not on LeetCode');
    else if (q instanceof Error) say(p, q.message);
    else {
      if (q.isPaidOnly !== !!p.premium) say(p, q.isPaidOnly ? 'is premium: add "premium": true' : 'is not premium');
      if (q.difficulty[0] !== p.difficulty) say(p, `is ${q.difficulty}`);
    }
  }
  console.log(wrong ? `${wrong} to fix` : 'All good');
  process.exitCode = wrong ? 1 : 0;
})();
