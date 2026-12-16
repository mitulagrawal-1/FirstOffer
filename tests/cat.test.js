// node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const Cat = require('../frontend/cat.js');
const E = Cat.parse(fs.readFileSync(path.join(__dirname, '../frontend/cat-2027.md'), 'utf8'));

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
  const day = E.filter(e => e.date == '2026-12-17'); // 19:00 to 20:30
  assert.equal(Cat.clamp(day, 30), 30);
  assert.equal(Cat.clamp(day, 600), 209);
  assert.equal(Cat.clamp(day, -2000), -1140);
  assert.equal(Cat.move('19:00', -30), '18:30');
  assert.equal(Cat.clamp(E.filter(e => e.type == 'exam'), 30), 0);
});

test('ics: Kolkata times, shift applied, all-day exam, escaped and folded', () => {
  const s = Cat.ics(E, { '2026-12-17': 30 });
  assert.equal(s.match(/BEGIN:VEVENT/g).length, 785);
  assert.equal(new Set(s.match(/UID:.*(\r\n .*)*/g)).size, 785);
  assert.ok(s.includes('DTSTART;TZID=Asia/Kolkata:20261217T193000\r\nDTEND;TZID=Asia/Kolkata:20261217T203000'));
  assert.ok(s.includes('DTSTART;VALUE=DATE:20271128\r\nDTEND;VALUE=DATE:20271129'));
  assert.ok(s.split('\r\n').every(l => Buffer.byteLength(l) <= 75));
  assert.ok(s.replace(/\r\n /g, '').includes('date\\, section\\, topic'));
});
