/* CAT calendar logic without the page: parse cat-2027.md, shift a day, write the .ics file. Also loaded by tests/cat.test.js */
const Cat = (() => {
  const COLS = ['date', 'day', 'start', 'end', 'section', 'phase', 'type', 'title', 'details'];
  // every table row that starts with a date is one event
  const parse = md => md.split(/\r?\n/).filter(l => /^\| *\d{4}-\d\d-\d\d *\|/.test(l)).map((l, i) => {
    const c = l.split('|').slice(1, -1).map(x => x.trim());
    return { i, ...Object.fromEntries(COLS.map((k, n) => [k, c[n] || ''])) };
  });
  const key = e => `${e.date} ${e.start} ${e.title}`; // the original start, so ticks survive a shifted day
  const timed = e => /^\d\d:\d\d$/.test(e.start);
  const mins = t => t.slice(0, 2) * 60 + +t.slice(3);
  const move = (t, by) => { const m = mins(t) + by; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') };
  // keep the whole day between 00:00 and 23:59
  const clamp = (day, by) => {
    const t = day.filter(timed); if (!t.length) return 0;
    return Math.max(-Math.min(...t.map(e => mins(e.start))), Math.min(1439 - Math.max(...t.map(e => mins(e.end))), by));
  };
  const add = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

  const txt = s => s.replace(/[\;,]/g, '\\$&').replace(/\n/g, '\\n');
  const fold = l => l.match(/.{1,70}/gu).join('\r\n ');
  function ics(events, shift = {}, now = new Date()) {
    const d = s => s.replace(/-/g, ''), stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
    const at = (e, t) => `;TZID=Asia/Kolkata:${d(e.date)}T${move(t, shift[e.date] || 0).replace(':', '')}00`;
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ResumeForge//CAT 2027//EN', 'CALSCALE:GREGORIAN',
      'BEGIN:VTIMEZONE', 'TZID:Asia/Kolkata', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0530', 'TZOFFSETTO:+0530', 'TZNAME:IST', 'END:STANDARD', 'END:VTIMEZONE',
      ...events.flatMap(e => ['BEGIN:VEVENT', `UID:${key(e).replace(/[^a-z0-9]+/gi, '-')}@resumeforge`, 'DTSTAMP:' + stamp,
        ...(timed(e) ? ['DTSTART' + at(e, e.start), 'DTEND' + at(e, e.end)] : ['DTSTART;VALUE=DATE:' + d(e.date), 'DTEND;VALUE=DATE:' + d(add(e.date, 1))]),
        'SUMMARY:' + txt(e.title), 'DESCRIPTION:' + txt(e.details), 'CATEGORIES:' + txt(e.section), 'END:VEVENT']),
      'END:VCALENDAR', ''].map(l => l && fold(l)).join('\r\n');
  }
  return { parse, key, timed, move, clamp, add, ics };
})();
if (typeof module != 'undefined') module.exports = Cat;
