/* CAT plan logic without the page: parse cat-2027.md, lay the work out around rest and missed days, write the .ics file. Also loaded by tests/cat.test.js */
const Cat = (() => {
  const COLS = ['date', 'day', 'section', 'phase', 'type', 'title', 'details'];
  // every table row that starts with a date is one item; rows of type rest mark the planned rest days
  const parse = md => md.split(/\r?\n/).filter(l => /^\| *\d{4}-\d\d-\d\d *\|/.test(l)).map((l, i) => {
    const c = l.split('|').slice(1, -1).map(x => x.trim());
    return { i, ...Object.fromEntries(COLS.map((k, n) => [k, c[n] || ''])) };
  });
  const key = e => `${e.date} ${e.title}`; // the planned date, so ticks survive a move
  const ist = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const add = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

  // full papers, mocks, the exam and admin reminders belong to their date; everything else is a day's pair that can slide
  const pinned = e => e.section == 'Full test' || e.type == 'admin';
  /* Where each month's pairs fall: one pair per study day, in order. Adding a rest day slides the later pairs along and
     doubles up at the end of the month; taking one away frees the end of the month */
  function slots(E, off, end) {
    const months = {}, busy = new Set(E.filter(e => e.section == 'Full test').map(e => e.date)), to = {};
    for (const e of E) if (!pinned(e)) (months[e.date.slice(0, 7)] ||= new Set()).add(e.date);
    for (const [m, set] of Object.entries(months)) {
      const free = []; for (let d = m + '-01'; d.slice(0, 7) == m && d <= end; d = add(d, 1)) if (d >= E[0].date && !busy.has(d) && !off(d)) free.push(d);
      const extra = Math.max(0, set.size - free.length), single = free.length - extra;
      [...set].sort().forEach((d, k) => { to[d] = free[k < single ? k : Math.max(0, single) + Math.floor((k - single) / 2)] || free.at(-1) || d });
    }
    return to;
  }
  /* E: items without the rest rows. Unfinished work from past days goes to the next study day.
     Adds on (date), late (missed) and from (the day it was carried from, '' otherwise) */
  function place(E, S, today, planned) {
    const exam = E.find(e => e.type == 'exam'), end = exam ? add(exam.date, -1) : E.at(-1).date, now = today < end ? today : end; // nothing is carried onto exam day
    const off = d => S.rest[d] ?? planned.has(d), next = d => { while (d < end && off(d)) d = add(d, 1); return d }, to = slots(E, off, end);
    return E.map(e => {
      if (e.type == 'exam') return { ...e, on: e.date, late: false, from: '' };
      const due = e.type == 'admin' ? e.date : pinned(e) ? next(e.date) : to[e.date], t = S.done[key(e)];
      if (t) { const on = ist(t) < end ? ist(t) : end; return { ...e, on, late: false, from: due < on ? due : '' } } // done: keep it on the day it was done
      const late = due < now;
      return { ...e, on: late ? next(now) : due, late, from: late ? due : pinned(e) && due != e.date ? e.date : '' };
    }).sort((a, b) => a.on.localeCompare(b.on) || !!a.from - !!b.from || a.i - b.i);
  }

  // days: {date: items done}. Days in a row with something done; a rest day, or today before anything is done, does not break it
  function streak(days, off, today) {
    const first = Object.keys(days).sort()[0]; let n = 0;
    for (let d = today; first && d >= first; d = add(d, -1)) if (days[d]) n++; else if (d != today && !off(d)) break;
    return n;
  }

  /* AI quiz and resources */
  const study = e => e.type != 'admin' && e.type != 'exam'; // reminders and the exam itself have nothing to learn
  // a quiz from the model: only questions that can be shown and marked, or an error
  function quiz(j) {
    const questions = (Array.isArray(j?.questions) ? j.questions : []).filter(q => q && typeof q.q == 'string' && Array.isArray(q.options) && q.options.length == 4 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4)
      .map(q => ({ q: q.q, options: q.options.map(String), answer: q.answer, why: String(q.why || '') }));
    if (questions.length < 3) throw new Error('The model did not write a usable quiz; try again');
    const table = Array.isArray(j.table) ? j.table.filter(Array.isArray).map(r => r.map(String)) : [];
    return { passage: typeof j.passage == 'string' ? j.passage : '', table, questions };
  }
  const best = tries => Math.max(0, ...(tries || []).map(t => t.right / t.total * 100));
  // learning score of a day, 0-100: for each of its items, half for ticking it and half for its best quiz; null with nothing to score
  function score(items, done, tries) {
    const a = items.filter(study);
    return a.length ? Math.round(a.reduce((s, e) => s + (done[key(e)] ? 50 : 0) + best(tries[key(e)]) / 2, 0) / a.length) : null;
  }
  const ytid = u => (String(u).match(/^https?:\/\/(?:(?:www|m)\.)?(?:youtube\.com\/(?:watch\?(?:\S*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})(?![\w-])/) || [])[1] || '';
  // models recall wrong video ids, so the real title has to share a word with the one asked for
  const words = s => new Set(String(s).toLowerCase().match(/[\p{L}\p{N}]{4,}/gu));
  const alike = (a, b) => { const w = words(b); return [...words(a)].some(x => w.has(x)) };

  const txt = s => s.replace(/[\;,]/g, '\\$&').replace(/\n/g, '\\n');
  const fold = l => l.match(/.{1,70}/gu).join('\r\n ');
  // items as returned by place, each an all-day entry
  function ics(items, now = new Date()) {
    const d = s => s.replace(/-/g, ''), stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ResumeForge//CAT 2027//EN', 'CALSCALE:GREGORIAN',
      ...items.flatMap(e => ['BEGIN:VEVENT', `UID:${key(e).replace(/[^a-z0-9]+/gi, '-')}@resumeforge`, 'DTSTAMP:' + stamp,
        'DTSTART;VALUE=DATE:' + d(e.on), 'DTEND;VALUE=DATE:' + d(add(e.on, 1)),
        'SUMMARY:' + txt(e.title), 'DESCRIPTION:' + txt(e.details), 'CATEGORIES:' + txt(e.section), 'END:VEVENT']),
      'END:VCALENDAR', ''].map(l => l && fold(l)).join('\r\n');
  }
  /* what an old browser-only copy adds to the server's state: ticks the server lacks, and its rest days only if the server has none */
  const merge = (local, server) => {
    const done = {}; for (const [k, at] of Object.entries(local?.done || {})) if (!(k in server.done) && Number.isSafeInteger(at)) done[k] = at;
    const r = local?.rest, rest = r && Object.keys(r).length && !Object.keys(server.rest).length ? r : undefined;
    return rest ? { done, rest } : { done };
  };

  /* Topic tracker and mock log. The syllabus: [section, area, topic, subtopics]; a topic's id is its slug, so renaming one drops its ticks */
  const TOPICS = [
    ['QA', 'Foundations', 'Calculation speed', 'Squares to 30, cubes to 15, fraction↔% table, approximation'],
    ['QA', 'Arithmetic', 'Percentages', '% change, successive change, base effect, expenditure, population'],
    ['QA', 'Arithmetic', 'Ratio & Proportion', 'Componendo-dividendo, variation, partnership'],
    ['QA', 'Arithmetic', 'Mixtures & Alligations', 'Weighted average, alligation, replacement'],
    ['QA', 'Arithmetic', 'Averages', 'Weighted averages, add/remove/replace items'],
    ['QA', 'Arithmetic', 'Profit, Loss & Discount', 'CP/SP/MP, successive discounts, false weights'],
    ['QA', 'Arithmetic', 'Simple & Compound Interest', 'CI–SI difference, instalments, effective rate'],
    ['QA', 'Arithmetic', 'Time & Work', 'Work units, efficiency, pipes & cisterns, wages'],
    ['QA', 'Arithmetic', 'Time, Speed & Distance', 'Relative speed, trains, boats, races, circular tracks, clocks'],
    ['QA', 'Number System', 'Factors & divisibility', 'Number, sum and product of factors, HCF/LCM'],
    ['QA', 'Number System', 'Remainders & cyclicity', 'Fermat, Euler, Wilson, unit and last-two digits'],
    ['QA', 'Number System', 'Bases & factorials', 'Base conversion, trailing zeros, highest power in n!'],
    ['QA', 'Algebra', 'Linear & quadratic equations', 'Roots, sum/product, nature of roots'],
    ['QA', 'Algebra', 'Inequalities & modulus', 'Wavy curve, modulus equations and graphs'],
    ['QA', 'Algebra', 'Functions & graphs', 'Domain/range, transformations, f(f(x)), max/min'],
    ['QA', 'Algebra', 'Logarithms, surds & indices', 'Log rules, equations with indices'],
    ['QA', 'Algebra', 'Progressions & series', 'AP, GP, HP, sum of series, AM-GM'],
    ['QA', 'Geometry', 'Lines, angles & triangles', 'Similarity, congruence, centres'],
    ['QA', 'Geometry', 'Triangle areas & polygons', 'Pythagoras, special triangles, quadrilaterals'],
    ['QA', 'Geometry', 'Circles', 'Chords, tangents, cyclic quadrilaterals, alternate segment'],
    ['QA', 'Geometry', 'Mensuration (2D & 3D)', 'Cube, cylinder, cone, sphere, frustum'],
    ['QA', 'Geometry', 'Coordinate geometry & trigonometry', 'Lines, distance, area; heights and distances'],
    ['QA', 'Modern Maths', 'Permutations & combinations', 'Arrangements, selections, distributions'],
    ['QA', 'Modern Maths', 'Probability', 'Basic, conditional, expected value'],
    ['QA', 'Modern Maths', 'Set theory & Venn', '2–3 sets, max/min overlaps'],
    ['VARC', 'Reading', 'Daily reading habit', '25–30 min a day, varied genres'],
    ['VARC', 'RC', 'Main idea & tone', 'One-line summary of every passage'],
    ['VARC', 'RC', 'Inference questions', 'What the author implies, not states'],
    ['VARC', 'RC', 'Detail & vocab-in-context', 'Locate, don’t recall'],
    ['VARC', 'RC', 'Option elimination', 'Extreme words, out-of-scope, half-right options'],
    ['VARC', 'RC', 'Long passages & timing', '900+ words in 7–8 min'],
    ['VARC', 'VA', 'Para summary', 'Core idea vs supporting detail'],
    ['VARC', 'VA', 'Para jumbles (TITA)', 'Opening line, linkers, mandatory pairs'],
    ['VARC', 'VA', 'Odd sentence out', 'Theme vs tangent'],
    ['VARC', 'VA', 'Sentence placement & completion', 'Flow and pronoun references'],
    ['DILR', 'DI', 'Tables & bar charts', ''],
    ['DILR', 'DI', 'Pie charts & line graphs', ''],
    ['DILR', 'DI', 'Caselets', 'Data given in a paragraph'],
    ['DILR', 'DI', 'Mixed graphs', '2–3 charts in one set'],
    ['DILR', 'DI', 'Radar & scatter charts', ''],
    ['DILR', 'LR', 'Linear arrangements', ''],
    ['DILR', 'LR', 'Circular arrangements', ''],
    ['DILR', 'LR', 'Distribution & grouping', 'Matrix sets'],
    ['DILR', 'LR', 'Selection & conditional sets', ''],
    ['DILR', 'LR', 'Venn diagram sets', ''],
    ['DILR', 'LR', 'Games & tournaments', 'Round robin, knockout'],
    ['DILR', 'LR', 'Scheduling & calendars', ''],
    ['DILR', 'LR', 'Quant-based reasoning', 'Max/min type sets'],
    ['DILR', 'LR', 'Binary logic', 'Truth-tellers and liars'],
    ['DILR', 'LR', 'Routes & networks', ''],
    ['DILR', 'LR', 'Ranking & ordering puzzles', ''],
    ['DILR', 'Skill', 'Set selection', 'Pick the best 2 of 4 sets in 3 min'],
    ['DILR', 'PYQs', 'CAT PYQ sets 2017–2026', 'One year a week'],
  ].map(([sec, area, name, sub]) => ({ id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), sec, area, name, sub }));
  const STAGES = ['Concept', 'Practice', 'PYQs', 'Revision 1', 'Revision 2']; // bit i of a topic's s
  const MISTAKES = ['Concept gap', 'Calculation error', 'Misread question', 'Time sink', 'Wrong guess', 'Option elimination', 'Set selection'];
  /* [section, name, when to use it, link] */
  const RESOURCES = [
    ['Quant', 'iQuanta: Arithmetic playlist', 'Learning concepts, Foundations', 'https://www.youtube.com/playlist?list=PL4YW4OWyzRDRk4VPQoeh8T8D3KJ93oUVG'],
    ['Quant', 'Rodha: Quant playlist', 'Learning concepts', 'https://www.youtube.com/playlist?list=PLG4bwc5fquzgfMh4YFDnv7fttM0RIKiUQ'],
    ['Quant', 'MBA Pathshala: Arithmetic', 'Learning concepts', 'https://www.youtube.com/playlist?list=PLLtQdEJkug7sF3btK_VQMe_WziFb78rj_'],
    ['Quant', 'MBA Wallah: Quant playlist', 'Learning concepts', 'https://www.youtube.com/playlist?list=PLlxE9WKuvDj9avhKLnCZaARljwTXywAkV'],
    ['DILR', 'Elites Grid: LRDI playlist', 'One set type a week', 'https://www.youtube.com/playlist?list=PL66qMJTd-VecPbShYM1eJ4uvf_rVaAdG7'],
    ['DILR', 'iQuanta: Master LRDI playlist', 'One set type a week', 'https://www.youtube.com/playlist?list=PL4YW4OWyzRDSKP7fL8Bo2c1PV5-Ew0c3N'],
    ['DILR', 'Rodha: LRDI playlist', 'One set type a week', 'https://www.youtube.com/playlist?list=PLG4bwc5fquzhDp8eqRym2Ma1ut10YF0Ea'],
    ['DILR', 'Aptitude Jab: LRDI playlist', 'One set type a week', 'https://www.youtube.com/playlist?list=PLxht4dVcisIIGMmxx0bTZv9F68dtuD9hY'],
    ['VARC', 'iQuanta: VARC playlist', 'RC and VA theory first, then practice', 'https://www.youtube.com/playlist?list=PL4YW4OWyzRDSyTSuLOVaJzqCDYVuNF-Pi'],
    ['VARC', 'Cracku: VARC playlist', 'RC and VA theory first, then practice', 'https://www.youtube.com/playlist?list=PLSjkMEhzZ_icihE5IwlFH_ETUuzoLs1lh'],
    ['VARC', 'Gejo Sir: VARC playlist', 'RC and VA theory first, then practice', 'https://www.youtube.com/playlist?list=PLYlgAFSHVfLEru3vzdGAQDIBNm1MQqH45'],
    ['VARC', 'MBA Pathshala: VARC', 'RC and VA theory first, then practice', 'https://www.youtube.com/playlist?list=PLLtQdEJkug7tFpnRZyWC9n-dXYTZOPnfI'],
    ['Reading', 'RC99', 'Daily reading and RC practice from day one', 'https://docs.google.com/file/d/0BzAGuwgxcqXBZy1yWWtKNjRtS0k/edit?resourcekey=0-3_ETFps19pU8AjwpcGG9Hg'],
    ['Reading', '100 hardest GMAT RCs (GMAT Club)', 'Once basic RCs feel easy', 'https://gmatclub.com/forum/100-hardest-reading-comprehension-passages-questions-424608.html'],
    ['Reading', 'Aeon Essays', 'Daily reading habit', 'https://aeon.co/'],
    ['Reading', '2IIM curated reading list', 'Daily reading habit', 'https://online.2iim.com/cat-exam/blogs/bharaths-curated-reading-list-for-cat-exam-2-2/'],
    ['Past papers', 'iQuanta: CAT question papers', 'The week you finish each topic', 'https://www.iquanta.in/cat-question-papers'],
    ['Past papers', '2IIM: CAT past papers', 'The week you finish each topic', 'https://online.2iim.com/CAT-question-paper/'],
    ['Past papers', 'Bodhee Prep: past paper PDFs', 'DILR past-paper weeks and revision', 'https://bodheeprep.com/cat-question-paper-previous-years-pdf'],
    ['Past papers', 'Preparoo: past papers by topic', 'Topic-wise practice', 'https://mba.preparoo.app/pyqs'],
    ['Mocks', 'iQuanta free mocks', 'Your first baseline mock, then the mock phases', 'https://www.iquanta.in/cat-mock-test'],
    ['Mocks', 'Rodha free mocks', 'Mock phases', 'https://mocks.rodha.co.in/'],
    ['Mocks', 'Cracku free mocks', 'Mock phases', 'https://cracku.in/cat-mock-test'],
    ['Mocks', 'InsideIIM free daily mocks', 'Short daily practice, any time', 'https://insideiim.com/free-daily-mba-mock-tests-cat-xat-other-mba-exams'],
    ['Community', 'r/CATprep (Reddit)', 'Doubts and motivation', 'https://www.reddit.com/r/CATprep/'],
    ['Community', 'InsideIIM community', 'College research and forms', 'https://insideiim.com/'],
    ['Community', 'Cracku CAT prep groups', 'Study groups', 'https://cracku.in/cat-preparation-groups/'],
  ];
  const total = m => { const a = ['VARC', 'DILR', 'QA'].map(s => m[s]?.s).filter(x => x != null); return a.length ? a.reduce((x, y) => x + y, 0) : null };
  // mistakes still to re-solve whose revisit day (a week after the mock) has come: [{m, x, i, on}], oldest first
  const due = (mocks, today) => mocks.flatMap(m => m.date ? m.mistakes.map((x, i) => ({ m, x, i, on: add(m.date, 7) })) : [])
    .filter(d => !d.x.ok && d.on <= today).sort((a, b) => a.on.localeCompare(b.on));
  /* From a plan task to the tracker: its section's topics (best match first), and the resource sections it draws on */
  const TOPIC_SEC = { QA: 'QA', DILR: 'DILR', RC: 'VARC', VA: 'VARC' };
  const STOP = new Set('set question learn method timed untimed past cat level practice the and for with each one min easy what not from then your write check after wrong answer'.split(' '));
  const stem = s => new Set((String(s).toLowerCase().match(/[a-z]{3,}/g) || []).map(w => w.replace(/(es|s)$/, '')).filter(w => !STOP.has(w)));
  // topics of the task's section, sorted by words shared between the task and the topic; [] for tests, reminders and the exam
  function topicsFor(e) {
    const sec = TOPIC_SEC[e.section]; if (!sec || !study(e)) return [];
    const w = stem(e.title + ' ' + e.details), hits = t => [...stem(t.name + ' ' + t.sub)].filter(x => w.has(x)).length * 2 + [...stem(t.name)].filter(x => w.has(x)).length;
    return TOPICS.filter(t => t.sec == sec).map(t => [t, hits(t)]).sort((a, b) => b[1] - a[1]).map(([t, n]) => ({ ...t, hit: n > 0 }));
  }
  const RES_SEC = { QA: ['Quant'], DILR: ['DILR'], VA: ['VARC'], RC: ['Reading', 'VARC'], 'Full test': ['Mocks'] };
  const resId = r => r[1].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  /* Questions tab: five groups of topics, each with the quiz size of its CAT section (a SIZE key in the page). Reading habit has nothing to quiz */
  const QGROUPS = [['Quant', 'QA', t => t.sec == 'QA'], ['LR', 'DILR', t => t.sec == 'DILR' && t.area != 'DI'], ['DI', 'DILR', t => t.area == 'DI'], ['VA', 'VA', t => t.area == 'VA'], ['RC', 'RC', t => t.area == 'RC']]
    .map(([name, size, f]) => ({ name, size, topics: TOPICS.filter(f) }));
  // suggested confidence from a quiz: 85%+ 5, 70%+ 4, 50%+ 3, 30%+ 2, else 1
  const conf = (right, total) => { const p = right / total; return p >= .85 ? 5 : p >= .7 ? 4 : p >= .5 ? 3 : p >= .3 ? 2 : 1 };
  return { merge, parse, key, ist, add, place, streak, ics, study, quiz, best, score, ytid, alike, TOPICS, STAGES, MISTAKES, RESOURCES, total, due, topicsFor, RES_SEC, resId, QGROUPS, conf };
})();
if (typeof module != 'undefined') module.exports = Cat;
