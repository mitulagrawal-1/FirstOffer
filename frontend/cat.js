/* CAT logic without the page: the daily log, topics, mocks and the question bank's groups. Also loaded by index.html and tests/cat.test.js */
const Cat = (() => {
  const START = '2026-12-21', EXAM = '2027-11-28'; // the activity map's first day, and CAT 2027
  const ist = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const add = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

  // the log of someone who used the question bank before there was one: their scores, by day
  const seed = topics => { const log = {}; for (const v of Object.values(topics)) for (const x of v.q || []) { const l = log[ist(x.at)] ||= { a: 0 }; l.a += x.n } return log };
  /* questions a day: {date: {a: in the question bank, o: elsewhere, m: in mocks, n: all}}, only days with some.
     A day's log is {a, e: [{t: topic id or '', w: 'o' or 'm', n: questions, r: right or null}]}; o and m on it are totals from before entries had topics.
     A day's mock questions are its entries, or what the mock log says was attempted if that is more */
  function counts({ log, topics, mocks }) {
    const out = {}, day = d => out[d] ||= { a: 0, o: 0, m: 0 };
    for (const m of mocks) if (m.date) day(m.date).m += ['VARC', 'DILR', 'QA'].reduce((s, k) => s + (m[k].a || 0), 0);
    for (const [d, l] of Object.entries(log || seed(topics))) {
      const x = day(d), sum = k => (l[k] || 0) + (l.e || []).reduce((s, e) => s + (e.w == k ? e.n : 0), 0);
      x.a = l.a || 0; x.o = sum('o'); x.m = Math.max(x.m, sum('m'));
    }
    for (const [d, x] of Object.entries(out)) if (!(x.n = x.a + x.o + x.m)) delete out[d];
    return out;
  }
  // days: {date: anything}. Days in a row up to today; today before anything is done does not break it
  function streak(days, today) { let n = 0; for (let d = days[today] ? today : add(today, -1); days[d]; d = add(d, -1)) n++; return n }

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
  /* How far along each topic is: {topic id: {p: percent, right, mock, open}}. Right answers fill 50% (25 of them, here or elsewhere),
     right answers in mocks 20% (5 of them) and confidence 30%; each mock mistake not re-solved takes 5% off. An entry without its right answers counts as half right */
  function progress({ topics, mocks, log }) {
    const P = {}, byName = {};
    for (const t of TOPICS) byName[t.name.toLowerCase()] = P[t.id] = { right: (topics[t.id]?.q || []).reduce((s, x) => s + x.r, 0), mock: 0, open: 0 };
    for (const l of Object.values(log || {})) for (const e of l.e || []) if (P[e.t]) P[e.t][e.w == 'm' ? 'mock' : 'right'] += e.r ?? e.n / 2;
    for (const m of mocks) for (const x of m.mistakes) { const y = !x.ok && byName[x.topic.trim().toLowerCase()]; if (y) y.open++ }
    for (const [id, x] of Object.entries(P)) x.p = Math.max(0, Math.round(Math.min(1, x.right / 25) * 50 + Math.min(1, x.mock / 5) * 20 + (topics[id]?.c || 0) * 6 - x.open * 5));
    return P;
  }
  const resId = r => r[1].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  /* Questions tab: five groups of topics. Reading habit has nothing to quiz */
  const QGROUPS = [['Quant', t => t.sec == 'QA'], ['LR', t => t.sec == 'DILR' && t.area != 'DI'], ['DI', t => t.area == 'DI'], ['VA', t => t.area == 'VA'], ['RC', t => t.area == 'RC']]
    .map(([name, f]) => ({ name, topics: TOPICS.filter(f) }));
  // suggested confidence from a quiz: 85%+ 5, 70%+ 4, 50%+ 3, 30%+ 2, else 1
  const conf = (right, total) => { const p = right / total; return p >= .85 ? 5 : p >= .7 ? 4 : p >= .5 ? 3 : p >= .3 ? 2 : 1 };
  // the latest scores, back to at least 10 answers: {r: right, n: answers}
  const recent = q => { const x = { r: 0, n: 0 }; for (let i = (q || []).length; i-- && x.n < 10;) { x.r += q[i].r; x.n += q[i].n } return x };
  // confidence those suggest; 0 until there are 3 answers
  const suggest = q => { const { r, n } = recent(q); return n < 3 ? 0 : conf(r, n) };
  // palette state of question i: a answered, m marked, am both, n seen but not answered, '' not seen yet. picks went through JSON, so a gap is null
  const qstat = ({ picks, marks, seen }, i) => (picks[i] != null ? 'a' : '') + (marks[i] ? 'm' : '') || (seen[i] ? 'n' : '');
  // the next number not done after n, going round to 1; undefined when all are done
  const nextN = (total, done, n) => Array.from({ length: total }, (_, i) => (n + i) % total + 1).find(x => !done.includes(x));
  return { START, EXAM, ist, add, seed, counts, progress, streak, TOPICS, STAGES, MISTAKES, RESOURCES, total, due, resId, QGROUPS, conf, recent, suggest, qstat, nextN };
})();
if (typeof module != 'undefined') module.exports = Cat;
