// node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const Cat = require('../frontend/cat.js');
const E = Cat.parse(fs.readFileSync(path.join(__dirname, '../frontend/cat-2027.md'), 'utf8'));
const REST = Cat.restDays(E), on = (p, d) => p.filter(e => e.on == d);
const put = (s, today = '2026-12-16') => Cat.place(E, { done: {}, shift: {}, rest: {}, ...s }, today, REST);

test('every row parses into a complete event with its own key', () => {
  assert.equal(E.length, 785);
  assert.equal(new Set(E.map(Cat.key)).size, E.length);
  for (const e of E) {
    assert.ok(e.section && e.phase && e.type && e.title, Cat.key(e));
    assert.ok(Cat.timed(e) ? /^\d\d:\d\d$/.test(e.end) : e.type == 'exam', Cat.key(e));
    assert.equal(new Date(e.date).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }), e.day);
  }
});

test('a shifted day stays inside the day', () => {
  const times = by => on(put({ shift: { '2026-12-17': by } }), '2026-12-17').map(e => e.from + '-' + e.to);
  assert.deepEqual(times(30), ['19:30-20:30', '20:45-21:00']);
  assert.deepEqual(times(600), ['22:29-23:29', '23:44-23:59']);
  assert.deepEqual(times(-2000), ['00:00-01:00', '01:15-01:30']);
});

test('rest days: 10 weekdays in every full month, never two in a row', () => {
  const n = {}; for (const d of REST) n[d.slice(0, 7)] = (n[d.slice(0, 7)] || 0) + 1;
  assert.equal(n['2026-12'], 5); assert.equal(n['2027-11'], 9);
  for (let m = 1; m <= 10; m++) assert.equal(n['2027-' + String(m).padStart(2, '0')], 10, 'month ' + m);
  for (const d of REST) { assert.ok(![0, 6].includes(new Date(d).getUTCDay()), d); assert.ok(!REST.has(Cat.add(d, 1)), d) }
});

test('work on a rest day moves to the next study day, after its own work', () => {
  const p = put({ rest: { '2026-12-21': true, '2026-12-22': false } });
  assert.deepEqual(on(p, '2026-12-21').map(e => e.title), ['Daily reading']);
  assert.deepEqual(on(p, '2026-12-22').map(e => [e.from, e.date, e.late]), [['19:00', '2026-12-22', false], ['20:15', '2026-12-21', false]]);
  assert.equal(p.length, E.length);
});

test('missed work is carried to today until done, and stays on the day it was done', () => {
  const rest = { '2026-12-17': false, '2026-12-18': false, '2026-12-21': false }, k = '2026-12-17 19:00 Set up your materials';
  const p = put({ rest }, '2026-12-18');
  assert.deepEqual(on(p, '2026-12-18').map(e => [e.title, e.from, e.late]), [['Speed maths basics', '19:00', false], ['Daily reading', '20:15', false], ['Set up your materials', '20:30', true]]);
  const done = { [k]: Date.parse('2026-12-18T21:00+05:30') };
  assert.ok(on(put({ rest, done }, '2026-12-21'), '2026-12-18').some(e => Cat.key(e) == k));
  assert.ok(!on(put({ rest: { '2026-12-18': true } }, '2026-12-18'), '2026-12-18').some(e => e.late)); // resting today: it waits
});

test('nothing is carried onto exam day, and a full day drops times instead of passing midnight', () => {
  for (const t of ['2027-11-27', '2027-11-28', '2027-12-05']) {
    const p = put({}, t);
    assert.deepEqual(on(p, '2027-11-28').map(e => e.type), ['exam']);
    assert.ok(on(p, '2027-11-27').some(e => !e.from));
    assert.ok(p.every(e => !e.from || (e.from < e.to && e.to <= '23:59')));
  }
});

test('ics: Kolkata times, moves applied, all-day exam, escaped and folded', () => {
  const s = Cat.ics(put({ shift: { '2026-12-17': 30 } }));
  assert.equal(s.match(/BEGIN:VEVENT/g).length, 785);
  assert.equal(new Set(s.match(/UID:.*(\r\n .*)*/g)).size, 785);
  assert.ok(s.includes('DTSTART;TZID=Asia/Kolkata:20261217T193000\r\nDTEND;TZID=Asia/Kolkata:20261217T203000'));
  assert.ok(s.includes('DTSTART;VALUE=DATE:20271128\r\nDTEND;VALUE=DATE:20271129'));
  assert.ok(s.split('\r\n').every(l => Buffer.byteLength(l) <= 75));
  assert.ok(s.replace(/\r\n /g, '').includes('date\\, section\\, topic'));
});
