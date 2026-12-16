const test = require('node:test'), assert = require('node:assert');
const { SCENES, FX, caption } = require('../frontend/tour.js');

test('every demo moves only parts it draws, inside its own length', () => {
  for (const [k, s] of Object.entries(SCENES)) {
    const parts = [...s.art.matchAll(/data-i="(\w+)"/g)].map((m) => m[1]);
    assert.equal(new Set(parts).size, parts.length, k + ': a part is drawn twice');
    assert.equal((s.art.match(/<g\b/g) || []).length, (s.art.match(/<\/g>/g) || []).length, k);
    for (const [i, fx, at, v, d] of s.go) { assert.ok(parts.includes(i), `${k}: ${i}`); assert.ok(at + (d || FX[fx](v)[1]) <= s.len, `${k}: ${i} ends late`) }
    for (const list of [s.mouse, s.say]) { const t = list.map((x) => x[0]); assert.deepEqual(t, [...t].sort((a, b) => a - b), k); assert.equal(t[0], 0); assert.ok(t.at(-1) <= s.len) }
    assert.equal(caption(s, 0), s.say[0][1]); assert.equal(caption(s, s.len), s.say.at(-1)[1]);
  }
});
