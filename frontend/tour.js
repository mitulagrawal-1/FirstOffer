/* The animated demos on welcome.html: small films drawn in SVG, in the app's own colours, so there are no video files to load or re-record.
   A scene is { len, art, go, mouse, say }, times in ms. art is drawn in 640 x 360 units with data-i names on the parts that change.
   go: [part, effect, at, value?, duration?]; mouse: [at, x, y, click?]; say: [at, caption].
   play(stage, scene) runs it on the Web Animations API, which gives pausing and scrubbing for free */
const Tour = (() => {
  const R = (x, y, w, h, c = 's', r = 8) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${c}"/>`;
  const T = (x, y, s, c = '') => `<text x="${x}" y="${y}" class="${c}">${s}</text>`;
  const G = (i, ...k) => `<g data-i="${i}">${k.join('')}</g>`;
  const B = (x, y, w, s, c = '') => `<g class="bt ${c}"><rect x="${x}" y="${y}" width="${w}" height="28" rx="8"/><text x="${x + w / 2}" y="${y + 19}" text-anchor="middle">${s}</text></g>`;
  const TICK = (x, y, c = 'ok') => `<path class="ln ${c}" d="M${x} ${y}l4 4 8-9"/>`;
  const O = (x, y) => `<circle class="ring" cx="${x}" cy="${y}" r="8"/>`;
  const DONE = (i, x, y) => G(i, `<circle class="fa" cx="${x}" cy="${y}" r="8"/><path class="ln inv" d="M${x - 4} ${y}l3 3 5-6"/>`);
  const WIN = (title) => R(20, 16, 600, 328, 's', 12) + `<path class="hr" d="M20 48H620"/><circle class="f3" cx="38" cy="32" r="4"/><circle class="f3" cx="52" cy="32" r="4"/><circle class="f3" cx="66" cy="32" r="4"/>` + T(320, 37, title, 'm s2 mid');
  const BAR = (i, x, y, w, c = 'fa') => R(x, y, w, 6, 'f3', 3) + G(i, R(x, y, w, 6, c, 3));

  const SCENES = {
    all: {
      len: 9000, art: WIN('One solved problem') +
        R(40, 68, 270, 116, 'q') + T(56, 94, 'Two Sum', 'h') + T(56, 116, 'Easy, Arrays', 'm') + O(284, 90) + DONE('done', 284, 90) + B(56, 138, 90, 'Submit', 'pri') +
        R(330, 68, 270, 116, 'q') + T(346, 94, '4-day streak', 'h') + G('five', R(344, 78, 140, 22, 'q0', 0), T(346, 94, '5-day streak', 'h ac')) +
        [14, 0, 26, 14, 38, 14, 26, 14, 0, 14, 26, 14, 14, 26, 38, 14, 14, 26, 14].map((h, i) => R(348 + i * 12, 168 - (h || 3), 4, h || 3, h ? 'fa' : 'f3', 1)).join('') + G('day', R(576, 140, 4, 28, 'fa', 1)) +
        R(40, 204, 560, 120, 'q') + T(56, 230, 'Your resume', 'h') + R(56, 246, 380, 8, 'f3', 4) + R(56, 264, 300, 8, 'f3', 4) +
        G('line', R(48, 282, 544, 30, 'glow'), T(60, 302, 'Solved 48 core data structures and algorithms problems', 'm1')),
      mouse: [[0, 500, 330], [1300, 100, 152, 1], [9000, 100, 152]],
      go: [['done', 'pop', 1700], ['five', 'in', 3400], ['day', 'rise', 3700], ['line', 'in', 5800]],
      say: [[0, 'Solve a problem here or on LeetCode'], [3200, 'Your streak and progress update'], [5600, 'And it becomes a line on your resume']]
    },
    dsa: {
      len: 11000, art: WIN('DSA: practise in the browser') + '<path class="hr" d="M250 48V344"/>' +
        T(40, 78, 'Two Sum', 'h') + T(40, 98, 'Easy', 'm') + R(40, 114, 180, 7, 'f3', 4) + R(40, 130, 150, 7, 'f3', 4) + R(40, 146, 170, 7, 'f3', 4) +
        G('hint', R(40, 176, 190, 62, 'glow'), T(52, 200, 'What have you already', 'm1'), T(52, 220, 'seen that would help?', 'm1')) + B(40, 300, 70, 'Hint') + G('solved', B(120, 300, 80, 'Solved', 'on')) +
        T(270, 84, 'def twoSum(self, nums, target):', 'c') + G('a', T(290, 108, 'seen = {}', 'c')) + G('b', T(290, 132, 'for i, n in enumerate(nums):', 'c')) + G('c', T(310, 156, 'if target - n in seen:', 'c')) + G('d', T(330, 180, 'return [seen[target - n], i]', 'c')) + G('e', T(310, 204, 'seen[n] = i', 'c')) +
        '<path class="hr" d="M250 228H620"/>' + B(440, 238, 70, 'Run') + B(520, 238, 80, 'Submit', 'pri') +
        [0, 1, 2].map(i => G('t' + i, TICK(266 + i * 57, 254), T(282 + i * 57, 258, 'Test ' + (i + 1), 'm1'))).join('') + G('acc', T(270, 306, 'Accepted', 'h ac'), T(346, 306, 'All tests passed', 'm')),
      mouse: [[0, 400, 320], [1000, 75, 315, 1], [3000, 420, 215], [5600, 475, 253, 1], [7600, 560, 253, 1], [11000, 560, 290]],
      go: [['hint', 'in', 1500], ['a', 'in', 2800], ['b', 'in', 3300], ['c', 'in', 3800], ['d', 'in', 4300], ['e', 'in', 4800], ['t0', 'in', 6100], ['t1', 'in', 6350], ['t2', 'in', 6600], ['acc', 'in', 8200], ['solved', 'pop', 8800]],
      say: [[0, 'Stuck? Hint gives a nudge, never the answer'], [2700, 'Write JavaScript or Python, right in the page'], [5300, 'Run checks the examples'], [7300, 'Submit checks every test and marks it solved']]
    },
    ext: {
      len: 13000, art: WIN('chrome://extensions') +
        T(40, 80, 'Extensions', 'h') + T(490, 80, 'Developer mode', 'm1') + R(590, 68, 20, 14, 'f3', 7) + G('on', R(590, 68, 20, 14, 'fa', 7)) + G('knob', '<circle class="fw" cx="597" cy="75" r="5"/>') +
        G('load', B(40, 98, 130, 'Load unpacked')) +
        G('pick', R(150, 120, 340, 180, 'q', 12), T(170, 148, 'Select the extension folder', 'h'), R(166, 162, 308, 28, 's2f', 6), T(180, 181, 'FirstOffer-main', 'm1'), G('sel', R(166, 196, 308, 28, 'glow', 6)), T(196, 215, 'extension', 'm1'), T(196, 247, 'frontend', 'm'), B(374, 258, 100, 'Select', 'pri')) +
        G('card', R(40, 144, 270, 110, 'q', 12), R(56, 162, 32, 32, 'fa'), `<path class="ln inv" d="M65 178l5 5 10-11"/>`, T(100, 176, 'ResumeForge for LeetCode', 'h'), T(100, 196, 'On', 'm ac'), T(56, 230, 'Ready on every LeetCode problem', 'm')),
      mouse: [[0, 320, 320], [1500, 600, 76, 1], [3800, 105, 113, 1], [6200, 240, 211, 1], [8000, 424, 273, 1], [13000, 424, 310]],
      go: [['on', 'in', 1800], ['knob', 'move', 1800, [6, 0]], ['load', 'in', 2300], ['pick', 'in', 4200], ['sel', 'in', 6500], ['pick', 'out', 8400], ['card', 'in', 8900]],
      say: [[0, 'Download the ZIP and extract it first'], [1200, 'Turn on Developer mode'], [3300, 'Press Load unpacked'], [5500, 'Choose the folder called extension'], [8700, 'Done. Reload LeetCode and the panel appears']]
    },
    leet: {
      len: 14000, art: G('lc', WIN('leetcode.com') + T(40, 80, '1. Two Sum', 'h') + R(40, 96, 160, 7, 'f3', 4) + R(40, 112, 180, 7, 'f3', 4) + R(40, 128, 140, 7, 'f3', 4) + '<path class="hr" d="M250 48V344"/>' + B(530, 58, 74, 'Submit', 'on') +
        T(270, 112, 'seen = {}', 'c') + T(270, 134, 'for i, n in enumerate(nums):', 'c') + T(290, 156, 'if n in seen:', 'c') + G('fix', R(288, 142, 220, 20, 's0', 0), T(290, 156, 'if target - n in seen:', 'c ac')) + G('acc', T(40, 176, 'Accepted', 'h ac'), T(40, 196, 'Runtime 41 ms', 'm')),
        R(390, 188, 216, 142, 'pan', 12), T(406, 212, 'Two Sum', 'h'), G('hint', T(406, 236, 'Your check looks for n itself.', 'm1'), T(406, 254, 'Which number completes it?', 'm1')), G('ask', B(406, 286, 184, 'Help with AI', 'pri')), G('ok', R(400, 220, 196, 100, 'panf', 0), TICK(408, 250), T(428, 254, 'Done. 8 of 94 in your sheet', 'm1 ac'))) +
        G('sheet', WIN('LeetCode sheet'), T(40, 80, '7 of 94 completed', 'h'), G('n8', R(38, 66, 160, 20, 's0', 0), T(40, 80, '8 of 94 completed', 'h')), BAR('bar', 40, 94, 560), ...['Contains Duplicate', 'Two Sum', 'Valid Anagram'].map((n, i) => `<path class="hr" d="M40 ${124 + i * 50}H600"/>` + O(54, 149 + i * 50) + T(76, 154 + i * 50, n, 'm1') + B(530, 135 + i * 50, 70, i ? 'Solve' : 'Again')), DONE('d0', 54, 149), DONE('d1', 54, 199)),
      mouse: [[0, 320, 330], [1300, 498, 300, 1], [4200, 380, 160], [6000, 567, 72, 1], [9200, 604, 32, 1], [14000, 560, 330]],
      go: [['hint', 'in', 2200], ['fix', 'in', 4600], ['acc', 'in', 6700], ['ask', 'out', 7200], ['ok', 'in', 7300], ['lc', 'out', 9600], ['sheet', 'in', 9900], ['d1', 'pop', 11000], ['n8', 'in', 11000], ['bar', 'grow', 11000, [.075, .085]]],
      say: [[0, 'On LeetCode, the panel gives hints from your own code'], [4000, 'Fix it yourself and submit'], [6500, 'LeetCode says Accepted, and it is marked done'], [9000, 'Close the page. Your sheet is already up to date']]
    },
    ai: {
      len: 11500, art: G('g', WIN('aistudio.google.com'), T(40, 82, 'API keys', 'h'), B(480, 64, 120, 'Create API key', 'pri'), G('key', R(40, 110, 560, 56, 'q'), T(58, 144, 'AIza••••••••••••••••', 'c'), B(520, 124, 64, 'Copy'))) +
        G('rf', WIN('ResumeForge: AI settings'), T(160, 86, 'Your Gemini API key', 'm1'), R(160, 98, 320, 34, 'q'), G('paste', T(174, 120, '••••••••••••••••••••', 'c')), G('works', T(160, 158, 'Key works', 'm1 ac')), ...['DSA and LeetCode hints', 'Resume fixes and job match', 'CAT resources and quiz'].map((n, i) => T(190, 196 + i * 28, n, 'm1') + G('f' + i, TICK(162, 192 + i * 28))), B(400, 286, 80, 'Save', 'pri')),
      mouse: [[0, 320, 330], [1300, 540, 78, 1], [3200, 552, 138, 1], [5400, 320, 115, 1], [8600, 440, 300, 1], [11500, 470, 325]],
      go: [['key', 'in', 1700], ['g', 'out', 4000], ['rf', 'in', 4200], ['paste', 'in', 5800], ['works', 'in', 6800], ['f0', 'pop', 9100], ['f1', 'pop', 9400], ['f2', 'pop', 9700]],
      say: [[0, 'Create a key in Google AI Studio'], [2900, 'Copy it'], [4100, 'Paste it under AI settings'], [8300, 'Save. Every AI feature is now on']]
    },
    cat: {
      len: 10500, art: WIN('CAT 2027: two things a day') + ['Mon', 'Tue', 'Wed', 'Thu'].map((d, i) => R(40 + i * 142, 66, 132, 190, 'q') + T(54 + i * 142, 90, d, 'h')).join('') +
        [['RC passage', 'med', 0, 0], ['Percentages', 'blue', 0, 1], ['Verbal', 'rose', 1, 0], ['RC passage', 'med', 2, 0], ['DILR set', 'fa', 2, 1], ['Mock test', 'bad', 3, 0]].map(([n, c, x, y]) => R(50 + x * 142, 104 + y * 40, 112, 30, 's2f', 6) + `<circle class="${c}" cx="${62 + x * 142}" cy="${119 + y * 40}" r="4"/>` + T(72 + x * 142, 124 + y * 40, n, 'm1')).join('') +
        G('late', R(192, 144, 112, 30, 's2f', 6), '<circle class="blue" cx="204" cy="159" r="4"/>', T(214, 164, 'Ratios', 'm1')) + G('t0', TICK(146, 118)) + G('t1', TICK(146, 158)) + G('t2', TICK(288, 118)) +
        T(40, 292, 'Learning score', 'm1') + BAR('score', 150, 285, 360) + G('num', T(530, 293, '86/100', 'm1 ac')) + G('quiz', R(40, 306, 560, 28, 'glow', 6), T(56, 325, 'AI quiz: 7 of 8 right in 9 minutes', 'm1')),
      mouse: [[0, 320, 330], [1200, 152, 118, 1], [2200, 152, 158, 1], [3400, 294, 118, 1], [6000, 250, 175], [10500, 320, 330]],
      go: [['t0', 'pop', 1500], ['t1', 'pop', 2500], ['t2', 'pop', 3700], ['late', 'move', 5000, [142, 40], 900], ['quiz', 'in', 7200], ['score', 'grow', 7900, [0, .86], 900], ['num', 'in', 8600]],
      say: [[0, 'Tick off two things a day'], [4600, 'Miss one, and it moves to the next study day'], [7000, 'A short AI quiz turns the day into a score']]
    },
    team: {
      len: 10500, art: WIN('Pomodoro and Friends') + G('clock', T(180, 110, '25:00', 'big mid')) + G('clock2', R(90, 70, 180, 52, 's0', 0), T(180, 110, '15:00', 'big mid')) +
        Array.from({ length: 20 }, (_, i) => R(72 + i % 5 * 44, 132 + (i / 5 | 0) * 40, 34, 30, 'cell', 7) + (i < 8 ? G('s' + i, R(75 + i % 5 * 44, 135 + (i / 5 | 0) * 40, 28, 24, 'fa', 5)) : '')).join('') + B(130, 302, 100, 'Start', 'pri') + '<path class="hr" d="M330 48V344"/>' +
        T(356, 82, 'Lobby K7QF2M', 'h') + '<circle class="fa" cx="368" cy="108" r="8"/>' + T(384, 113, 'You', 'm1') + G('ravi', '<circle class="med" cx="448" cy="108" r="8"/>', T(464, 113, 'Ravi joined', 'm1')) +
        G('cmp', T(356, 168, 'Today', 'h'), T(356, 196, 'You', 'm1'), BAR('me', 400, 189, 170), T(356, 222, 'Ravi', 'm1'), BAR('him', 400, 215, 170, 'f2'), T(356, 262, 'Ravi solved Coin Change', 'm'), T(356, 284, 'You finished a focus session', 'm')),
      mouse: [[0, 320, 330], [1100, 180, 316, 1], [10500, 230, 335]],
      go: [...Array.from({ length: 8 }, (_, i) => ['s' + i, 'pop', 1600 + i * 260]), ['clock2', 'in', 2600], ['ravi', 'in', 4300], ['cmp', 'in', 6200], ['me', 'grow', 6600, [0, .8], 800], ['him', 'grow', 6800, [0, .6], 800]],
      say: [[0, 'Focus for 25 minutes, then take a break'], [4000, 'Share a code to run one timer with friends'], [6000, 'Add friends by email to compare your day']]
    },
    cv: {
      len: 11000, art: WIN('Resume') + '<path class="hr" d="M300 48V344"/>' + R(330, 62, 250, 270, 'paper', 4) + '<text x="455" y="88" class="ink mid b">Asha Rao</text>' + [104, 150, 166, 182, 250, 266, 282, 298].map((y, i) => R(346, y, [218, 200, 218, 170, 218, 190, 205, 150][i], 5, 'inkf', 2)).join('') + '<text x="346" y="138" class="ink b">Experience</text><text x="346" y="238" class="ink b">Projects</text>' +
        T(40, 80, 'ATS check', 'h') + BAR('ats', 40, 94, 240) + G('lo', T(40, 122, '62 of 100', 'm1')) + G('hi', R(38, 108, 120, 20, 's0', 0), T(40, 122, '88 of 100', 'm1 ac')) +
        R(40, 138, 240, 112, 'q') + G('old', T(54, 164, '“Worked on the website”', 'm1'), T(54, 186, 'Says nothing about the result', 'm')) + G('new', T(54, 164, '“Cut page load time by 40%', 'm1 ac'), T(54, 184, 'by compressing images”', 'm1 ac')) + B(54, 208, 110, 'Fix with AI', 'pri') +
        G('mark', R(342, 144, 226, 48, 'hl', 4)) + B(40, 296, 110, 'Export PDF') + G('pdf', TICK(166, 312), T(186, 316, 'Saved', 'm1 ac')),
      mouse: [[0, 250, 330], [2600, 109, 223, 1], [7600, 95, 311, 1], [11000, 140, 335]],
      go: [['ats', 'grow', 600, [0, .62], 800], ['old', 'out', 3400], ['new', 'in', 3800], ['mark', 'in', 4500], ['hi', 'in', 5400], ['ats2', 'grow', 5400], ['pdf', 'in', 8100]],
      say: [[0, 'Paste a job description to see what is weak'], [2400, 'Fix with AI rewrites one line at a time'], [4400, 'The page on the right updates as you go'], [7300, 'Export a clean, one-page PDF']]
    }
  };
  // the score bar grows twice; its second half is a bar of its own on top of the first
  SCENES.cv.art = SCENES.cv.art.replace(G('lo', T(40, 122, '62 of 100', 'm1')), m => G('ats2', R(40, 94, 211, 6, 'fa', 3)) + m);
  SCENES.cv.go.find(g => g[0] == 'ats2')[3] = [.705, 1];

  const ease = 'cubic-bezier(.2,0,0,1)';
  /* effect: [keyframes, duration, fill]. Effects that start from how the part already looks must not reach back before their start */
  const FX = {
    in: () => [[{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], 350, 'both'],
    out: () => [[{ opacity: 1 }, { opacity: 0 }], 250, 'forwards'],
    pop: () => [[{ opacity: 0, transform: 'scale(.5)' }, { opacity: 1, transform: 'none' }], 250, 'both'],
    rise: () => [[{ transform: 'scaleY(0)' }, { transform: 'none' }], 450, 'both'],
    grow: ([a, b] = [0, 1]) => [[{ transform: `scaleX(${a})` }, { transform: `scaleX(${b})` }], 600, 'both'],
    move: ([x, y]) => [[{ transform: 'none' }, { transform: `translate(${x}px,${y}px)` }], 250, 'forwards']
  };
  const caption = (s, t) => s.say.filter(([at]) => at <= t).pop()[1];

  /* draws a scene and returns its controls; ontime(ms, playing) is called while it runs */
  function play(stage, s, ontime) {
    stage.innerHTML = `<svg viewBox="0 0 640 360" role="img" aria-label="${s.say.map(x => x[1]).join('. ')}">${s.art}<g data-i="mouse"><circle class="clk" r="14"/><path class="cur" d="M0 0v17l4.5-4 3 7 3-1.3-3-6.7h6z"/></g></svg>`;
    const $ = i => stage.querySelector(`[data-i="${i}"]`), run = (e, k, o) => { const a = e.animate(k, o); a.pause(); return a };
    const all = s.go.map(([i, fx, at, v, dur]) => { const [k, d, fill] = FX[fx](v); $(i).style.transformOrigin = { grow: 'left', rise: 'bottom' }[fx] || ''; return run($(i), k, { delay: at, duration: dur || d, fill, easing: ease }) });
    // the pointer arrives 100 ms before it clicks, and rests on the way
    const at = []; s.mouse.forEach(([t, x, y], n) => { const p = { transform: `translate(${x}px,${y}px)`, easing: 'cubic-bezier(.4,0,.2,1)' }, was = s.mouse[n - 1]; if (was) at.push({ ...at.at(-1), offset: Math.max(was[0], t - 900) / s.len }); at.push({ ...p, offset: Math.max(0, t - 100) / s.len }) });
    const clock = run($('mouse'), [...at, { ...at.at(-1), offset: 1 }], { duration: s.len, fill: 'both' }); all.push(clock);
    for (const [t, , , click] of s.mouse) if (click) all.push(run(stage.querySelector('.clk'), [{ opacity: .6, transform: 'scale(.2)' }, { opacity: 0, transform: 'scale(1.3)' }], { delay: t, duration: 450 }));
    let raf;
    const now = () => Math.min(s.len, +clock.currentTime || 0), playing = () => clock.playState == 'running';
    const tick = () => { ontime(now(), playing()); if (playing()) raf = requestAnimationFrame(tick) };
    const seek = t => { all.forEach(a => a.currentTime = t); ontime(t, playing()) };
    const pause = () => { const t = now(); all.forEach(a => a.pause()); seek(t) };
    const start = () => { const t = now() >= s.len ? 0 : now(); all.forEach(a => { a.currentTime = t; a.play() }); cancelAnimationFrame(raf); tick() };
    clock.onfinish = () => ontime(s.len, false);
    seek(0);
    return { start, pause, seek, now, playing, toggle: () => playing() ? pause() : start(), stop() { cancelAnimationFrame(raf); all.forEach(a => a.cancel()); ontime = () => { } } };
  }
  return { SCENES, FX, caption, play };
})();
if (typeof module != 'undefined') module.exports = Tour;
