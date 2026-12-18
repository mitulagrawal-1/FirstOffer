const test = require('node:test'), assert = require('node:assert'), vm = require('node:vm'), fs = require('node:fs');
const { face, flip } = require('../extension/timer.js'), Pomo = require('../frontend/pomo.js');
const T = 1.8e12, MIN = 6e4, run = Pomo.toggle(Pomo.fresh('focus'), T);

test('the panel timer: time left, paused, finished', () => {
  assert.deepEqual(face(run, T + 10 * MIN + 500), { name: 'Focus', left: '15:00', run: true, room: false });
  assert.deepEqual(face(Pomo.toggle(run, T + 10 * MIN), T + 99 * MIN), { name: 'Focus paused', left: '15:00', run: false, room: false });
  assert.deepEqual(face(run, T + 25 * MIN), { name: 'Focus done' });
  assert.deepEqual(face(Pomo.settle(run, T + 25 * MIN), T + 26 * MIN), { name: 'Focus done' });
  assert.equal(face(run, T + 120 * MIN), null); assert.equal(face(null, T), null);
});

test('pausing and resuming on LeetCode does what the ResumeForge button does', () => {
  const paused = Pomo.toggle(run, T + 10 * MIN);
  assert.deepEqual(flip(run, T + 10 * MIN), paused);
  assert.deepEqual(flip(paused, T + 50 * MIN), Pomo.toggle(paused, T + 50 * MIN));
});

/* runs site.js once against this localStorage; answer is what the extension replies to the first timer it is sent */
function site(store, answer) {
  const sent = [];
  vm.runInNewContext(fs.readFileSync(__dirname + '/../extension/site.js', 'utf8'), {
    document: { documentElement: { dataset: {} } }, setInterval: () => 1, clearInterval() { },
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    chrome: { runtime: { id: 'x', onMessage: { addListener() { } }, sendMessage: async (m) => {
      if (m.do !== 'timer') return {};
      sent.push(m.timer && { ...m.timer });
      return { ok: sent.length === 1 ? answer : undefined };
    } } },
  });
  return new Promise((k) => setImmediate(() => k(sent)));
}
const me = { rf_token: 't', rf_email: 'a@b.c' }, own = { 'rf_pomo:a@b.c': JSON.stringify(run) };

test('site.js hands over the timer in use: own or lobby, and none when idle or logged out', async () => {
  assert.equal((await site({ ...me, ...own }))[0].end, run.end);
  const lobby = (await site({ ...me, ...own, 'rf_room:a@b.c': '{}', 'rf_pomo:a@b.c:room': JSON.stringify({ ...run, end: 5 }) }))[0];
  assert.equal(lobby.end, 5); assert.equal(lobby.room, true);
  assert.deepEqual(await site({ ...me, 'rf_pomo:a@b.c': JSON.stringify(Pomo.fresh('focus')) }), [null]);
  assert.deepEqual(await site(me), [null]); assert.deepEqual(await site({ ...own, rf_email: 'a@b.c' }), [null]);
});

test('site.js writes back a timer paused on LeetCode, keeping the rest, and reports it arrived', async () => {
  const store = { ...me, ...own }, paused = flip({ mode: 'focus', total: run.total, left: run.left, end: run.end, over: '', room: false }, T + 10 * MIN);
  const sent = await site(store, paused);
  const s = JSON.parse(store['rf_pomo:a@b.c']);
  assert.equal(s.end, 0); assert.equal(s.left, 15 * MIN); assert.deepEqual(s.len, Pomo.LEN);
  assert.deepEqual(sent[1], paused); // the same as the extension's, so it stops waiting
  const lobby = { ...me, ...own, 'rf_room:a@b.c': '{}', 'rf_pomo:a@b.c:room': JSON.stringify(run) };
  await site(lobby, paused); assert.equal(JSON.parse(lobby['rf_pomo:a@b.c:room']).end, run.end); // a lobby is never written
});
