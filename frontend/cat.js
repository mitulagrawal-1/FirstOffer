/* CAT calendar logic without the page: parse cat-2027.md, choose rest days, carry work forward, write the .ics file. Also loaded by tests/cat.test.js */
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
    const t = day.filter(e => e.from); if (!t.length) return 0;
    return Math.max(-Math.min(...t.map(e => mins(e.from))), Math.min(1439 - Math.max(...t.map(e => mins(e.to))), by));
  };
  const ist = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const add = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

  /* 10 rest days a month (fewer in a part month), weekdays only so weekend tests stay put. A week rests on Tue and Thu,
     or on Mon, Wed and Fri where the plan has a free Friday or the month is still short: never two in a row */
  function restDays(E, per = 10) {
    const free = new Set(E.filter(e => e.type == 'rest').map(e => e.date)), first = E[0].date, last = E.at(-1).date, M = {};
    for (let d = add(first, 1); d < last; d = add(d, 1)) {
      const w = (new Date(d).getUTCDay() + 6) % 7; // 0 is Monday
      if (w < 5) ((M[d.slice(0, 7)] ||= {})[add(d, -w)] ||= [])[w] = d;
    }
    const out = new Set();
    for (const [m, weeks] of Object.entries(M)) {
      const len = new Date(Date.UTC(m.slice(0, 4), m.slice(5), 0)).getUTCDate();
      const from = first.slice(0, 7) == m ? +first.slice(8) : 1, to = last.slice(0, 7) == m ? +last.slice(8) : len;
      const n = Math.round(per * (to - from + 1) / len), odd = w => [w[0], w[2], w[4]].filter(Boolean), even = w => [w[1], w[3]].filter(Boolean);
      const W = Object.values(weeks).map(w => ({ w, pick: free.has(w[4]) ? odd(w) : even(w) })), count = () => W.reduce((a, x) => a + x.pick.length, 0);
      for (const x of W) if (count() < n && x.w.filter(Boolean).length == 5) x.pick = odd(x.w);
      W.flatMap(x => x.pick).slice(0, n).forEach(d => out.add(d));
    }
    return out;
  }

  // these keep their date: a free evening, the exam, and the short daily reading (optional on a rest day, not worth stacking up)
  const fixed = e => e.type == 'rest' || e.type == 'exam' || e.title == 'Daily reading';
  /* where each event really falls. Unfinished work from a missed or rest day goes to the next study day, after that day's own work.
     Adds on (date), from/to (time, '' when the day is full), late (missed) and by (minutes the day is shifted) */
  function place(E, S, today, planned) {
    const exam = E.find(e => e.type == 'exam'), end = exam ? add(exam.date, -1) : E.at(-1).date, now = today < end ? today : end; // nothing is carried onto exam day
    const off = d => S.rest[d] ?? planned.has(d), next = d => { while (d < end && off(d)) d = add(d, 1); return d };
    const days = {};
    for (const e of E) {
      let on = e.date, late = false; const t = S.done[key(e)];
      if (!fixed(e)) {
        if (t) { const d = ist(t) < end ? ist(t) : end; if (d > on) on = d } // finished later than planned: keep it on the day it was done
        else { on = next(e.date); late = on < now; if (late) on = next(now) }
      }
      (days[on] ||= []).push({ ...e, on, late, from: timed(e) ? e.start : '', to: e.end });
    }
    for (const [d, L] of Object.entries(days)) {
      const own = L.filter(e => e.on == e.date && e.from);
      let at = own.length ? Math.max(...own.map(e => mins(e.to))) : null;
      for (const e of L) if (e.on != e.date && e.from) {
        const s = at ?? mins(e.start), z = s + mins(e.end) - mins(e.start);
        if (z > 1439) e.from = e.to = ''; else { e.from = move('00:00', s); e.to = move('00:00', z); at = z }
      }
      const by = clamp(L, S.shift[d] || 0);
      for (const e of L) { e.by = by; if (e.from) { e.from = move(e.from, by); e.to = move(e.to, by) } }
    }
    return Object.values(days).flat().sort((a, b) => a.on.localeCompare(b.on) || (a.from || '99').localeCompare(b.from || '99') || a.i - b.i);
  }

  const txt = s => s.replace(/[\;,]/g, '\\$&').replace(/\n/g, '\\n');
  const fold = l => l.match(/.{1,70}/gu).join('\r\n ');
  // events as returned by place
  function ics(events, now = new Date()) {
    const d = s => s.replace(/-/g, ''), stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
    const at = (e, t) => `;TZID=Asia/Kolkata:${d(e.on)}T${t.replace(':', '')}00`;
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ResumeForge//CAT 2027//EN', 'CALSCALE:GREGORIAN',
      'BEGIN:VTIMEZONE', 'TZID:Asia/Kolkata', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0530', 'TZOFFSETTO:+0530', 'TZNAME:IST', 'END:STANDARD', 'END:VTIMEZONE',
      ...events.flatMap(e => ['BEGIN:VEVENT', `UID:${key(e).replace(/[^a-z0-9]+/gi, '-')}@resumeforge`, 'DTSTAMP:' + stamp,
        ...(e.from ? ['DTSTART' + at(e, e.from), 'DTEND' + at(e, e.to)] : ['DTSTART;VALUE=DATE:' + d(e.on), 'DTEND;VALUE=DATE:' + d(add(e.on, 1))]),
        'SUMMARY:' + txt(e.title), 'DESCRIPTION:' + txt(e.details), 'CATEGORIES:' + txt(e.section), 'END:VEVENT']),
      'END:VCALENDAR', ''].map(l => l && fold(l)).join('\r\n');
  }
  return { parse, key, timed, ist, add, restDays, place, ics };
})();
if (typeof module != 'undefined') module.exports = Cat;
