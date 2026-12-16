const test = require('node:test'), assert = require('node:assert'), vm = require('node:vm'), fs = require('node:fs');
const face = require('../extension/timer.js'), Pomo = require('../frontend/pomo.js');
const T = 1.8e12, MIN = 6e4, run = Pomo.toggle(Pomo.fresh('focus'), T);

test('the panel timer: time left and spent, paused, finished', () => {
  assert.deepEqual(face(run, T + 10 * MIN + 500), { name: 'Focus', left: '15:00', spent: '10:00' });
  assert.deepEqual(face(Pomo.toggle(run, T + 10 * MIN), T + 99 * MIN), { name: 'Focus paused', left: '15:00', spent: '10:00' });
  assert.deepEqual(face(run, T + 25 * MIN), { name: 'Focus done' });
  assert.deepEqual(face(Pomo.settle(run, T + 25 * MIN), T + 26 * MIN), { name: 'Focus done' });
  assert.equal(face(run, T + 120 * MIN), null); assert.equal(face(null, T), null);
});

test('site.js hands over the timer in use: own or lobby, and none when idle or logged out', () => {
  const sent = (store) => {
    let timer; const el = { dataset: {} };
    vm.runInNewContext(fs.readFileSync(__dirname + '/../extension/site.js', 'utf8'), {
      document: { documentElement: el }, localStorage: { getItem: (k) => store[k] ?? null }, setInterval: () => 1, clearInterval() { },
      chrome: { runtime: { id: 'x', sendMessage: async (m) => { if (m.do === 'timer') timer = m.timer; }, onMessage: { addListener() { } } } },
    });
    return timer && { ...timer };
  };
  const me = { rf_token: 't', rf_email: 'a@b.c' }, own = { 'rf_pomo:a@b.c': JSON.stringify(run) };
  assert.equal(sent({ ...me, ...own }).end, run.end);
  assert.equal(sent({ ...me, ...own, 'rf_room:a@b.c': '{}', 'rf_pomo:a@b.c:room': JSON.stringify({ ...run, end: 5 }) }).end, 5);
  assert.equal(sent({ ...me, 'rf_pomo:a@b.c': JSON.stringify(Pomo.fresh('focus')) }), null);
  assert.equal(sent(me), null); assert.equal(sent({ ...own, rf_email: 'a@b.c' }), null);
});
