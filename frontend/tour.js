/* The animated demos on welcome.html: short films drawn in SVG, in the app's own colours, so there are no video files to load or re-record.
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
    solve: {
      len: 10500, art: WIN('Practise here, or on LeetCode') + '<path class="hr" d="M320 48V244M20 244H620"/>' +
        T(40, 76, 'In the app: Two Sum', 'h') + G('a', T(40, 104, 'seen = {}', 'c')) + G('b', T(40, 126, 'for i, n in enumerate(nums):', 'c')) + G('c', T(56, 148, 'if target - n in seen:', 'c')) + G('d', T(72, 170, 'return [seen[target-n], i]', 'c')) +
        B(40, 200, 70, 'Hint') + B(120, 200, 80, 'Submit', 'pri') + G('acc', TICK(216, 214), T(234, 219, 'Accepted', 'm1 ac')) +
        T(340, 76, 'On LeetCode: Coin Change', 'h') + R(340, 90, 260, 138, 'pan', 12) + G('hint', T(356, 118, 'What is the fewest coins for', 'm1'), T(356, 138, 'each smaller amount first?', 'm1')) + G('ask', B(356, 184, 228, 'Help with AI', 'pri')) + G('ok', R(350, 100, 240, 118, 'panf', 0), TICK(358, 154), T(378, 158, 'Accepted, and marked done', 'm1 ac')) +
        T(40, 276, 'Your progress', 'h') + G('n0', T(600, 276, '46 of 94 solved', 'm1 end')) + G('n1', T(600, 276, '47 of 94 solved', 'm1 end')) + G('n2', T(600, 276, '48 of 94 solved', 'm1 end ac')) + BAR('bar', 40, 288, 560) + G('streak', TICK(42, 317), T(60, 321, '5-day streak', 'm1 ac')),
      mouse: [[0, 250, 300], [2700, 160, 214, 1], [4700, 470, 198, 1], [10500, 500, 320]],
      go: [['a', 'in', 400], ['b', 'in', 800], ['c', 'in', 1200], ['d', 'in', 1600], ['acc', 'in', 3000], ['n0', 'out', 3200], ['n1', 'in', 3300], ['hint', 'in', 5100], ['ask', 'out', 7300], ['ok', 'in', 7400], ['n1', 'out', 7800], ['n2', 'in', 7900], ['bar', 'grow', 7900, [.49, .51]], ['streak', 'in', 8600]],
      say: [[0, 'Solve in the app, with tests on the page'], [4000, 'Or on LeetCode, with hints from your own code'], [7200, 'Both count towards your progress and streak']]
    },
    plan: {
      len: 10500, art: WIN('Plan, focus and friends') + '<path class="hr" d="M330 48V344"/>' + T(40, 76, 'CAT 2027', 'h') + ['Mon', 'Tue'].map((d, i) => R(40 + i * 138, 90, 130, 168, 'q') + T(54 + i * 138, 113, d, 'h')).join('') +
        [['RC passage', 'med', 0], ['Verbal', 'rose', 1]].map(([n, c, x]) => R(48 + x * 138, 126, 114, 30, 's2f', 6) + `<circle class="${c}" cx="${60 + x * 138}" cy="141" r="4"/>` + T(70 + x * 138, 146, n, 'm1')).join('') + G('t0', TICK(145, 140)) +
        G('late', R(48, 166, 114, 30, 's2f', 6), '<circle class="blue" cx="60" cy="181" r="4"/>', T(70, 186, 'Ratios', 'm1')) + T(40, 292, 'Learning score', 'm1') + G('num', T(308, 292, '86/100', 'm1 end ac')) + BAR('score', 40, 304, 268) +
        G('c0', T(475, 100, '25:00', 'big mid')) + G('c1', T(475, 100, '12:30', 'big mid')) + Array.from({ length: 10 }, (_, i) => R(367 + i % 5 * 44, 118 + (i / 5 | 0) * 40, 34, 30, 'cell', 7) + (i < 5 ? G('s' + i, R(370 + i * 44, 121, 28, 24, 'fa', 5)) : '')).join('') +
        G('cmp', T(356, 228, 'Today, with friends', 'h'), T(356, 258, 'You', 'm1'), BAR('me', 400, 251, 190), T(356, 284, 'Ravi', 'm1'), BAR('him', 400, 277, 190, 'f2'), T(356, 318, 'Ravi solved Coin Change', 'm')),
      mouse: [[0, 250, 330], [1000, 151, 140, 1], [2600, 120, 230], [10500, 320, 330]],
      go: [['t0', 'pop', 1200], ['late', 'move', 2400, [138, 0], 800], ['score', 'grow', 3200, [0, .86], 600], ['num', 'in', 3700], ...Array.from({ length: 5 }, (_, i) => ['s' + i, 'pop', 4600 + i * 300]), ['c0', 'out', 5300], ['c1', 'in', 5500], ['cmp', 'in', 7300], ['me', 'grow', 7600, [0, .8], 800], ['him', 'grow', 7800, [0, .6], 800]],
      say: [[0, 'Two CAT tasks a day. Missed ones move on'], [4200, 'A focus timer that follows you to every page'], [7000, 'Compare your day, or share one timer']]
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
    ai: {
      len: 11500, art: G('g', WIN('aistudio.google.com'), T(40, 82, 'API keys', 'h'), B(480, 64, 120, 'Create API key', 'pri'), G('key', R(40, 110, 560, 56, 'q'), T(58, 144, 'AIza••••••••••••••••', 'c'), B(520, 124, 64, 'Copy'))) +
        G('rf', WIN('ResumeForge: AI settings'), T(160, 86, 'Your Gemini API key', 'm1'), R(160, 98, 320, 34, 'q'), G('paste', T(174, 120, '••••••••••••••••••••', 'c')), G('works', T(160, 158, 'Key works', 'm1 ac')), ...['DSA and LeetCode hints', 'Resume fixes and job match', 'CAT resources and quiz'].map((n, i) => T(190, 196 + i * 28, n, 'm1') + G('f' + i, TICK(162, 192 + i * 28))), B(400, 286, 80, 'Save', 'pri')),
      mouse: [[0, 320, 330], [1300, 540, 78, 1], [3200, 552, 138, 1], [5400, 320, 115, 1], [8600, 440, 300, 1], [11500, 470, 325]],
      go: [['key', 'in', 1700], ['g', 'out', 4000], ['rf', 'in', 4200], ['paste', 'in', 5800], ['works', 'in', 6800], ['f0', 'pop', 9100], ['f1', 'pop', 9400], ['f2', 'pop', 9700]],
      say: [[0, 'Create a key in Google AI Studio'], [2900, 'Copy it'], [4100, 'Paste it under AI settings'], [8300, 'Save. Every AI feature is now on']]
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
