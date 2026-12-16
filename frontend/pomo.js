/* Pomodoro timer, on every page. State lives in this browser, per account, as {mode, left, end, over, done, day}:
   end is when a running timer finishes (0 when not running), left is what remains while it is not running,
   over is the phase that just finished, done counts the focus sessions finished on day.
   pomodoro.html is the timer itself; on other pages Shell.init adds a strip along the top while a timer is active. */
const Pomo = (() => {
  const MIN = 6e4, LEN = { focus: 25, short: 5, long: 15 }, NAME = { focus: 'Focus', short: 'Short break', long: 'Long break' };
  const dayOf = t => new Date(t).toDateString();
  const fresh = (mode, s) => ({ done: 0, day: '', ...s, mode, left: LEN[mode] * MIN, end: 0, over: '' });
  const left = (s, now) => s.end ? Math.max(0, s.end - now) : s.left;
  const active = s => !!(s.end || s.over || s.left < LEN[s.mode] * MIN);
  const toggle = (s, now) => s.end ? { ...s, left: left(s, now), end: 0 } : { ...s, end: now + s.left, over: '' };
  /* finish a timer whose time has passed and line up the next phase: every 4th focus session earns the long break */
  function settle(s, now) {
    if (s.end && s.end <= now) {
      const over = s.mode, day = dayOf(s.end), done = (s.day == day ? s.done : 0) + (over == 'focus');
      s = { ...fresh(over != 'focus' ? 'focus' : done % 4 ? 'short' : 'long', { done, day }), over: now - s.end < 36e5 ? over : '' };
    }
    return s.day == dayOf(now) ? s : { ...s, day: dayOf(now), done: 0 };
  }
  const clock = ms => { const n = Math.ceil(ms / 1000); return String(n / 60 | 0).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0') };

  /* storage */
  const key = () => 'rf_pomo:' + localStorage.getItem('rf_email');
  function read() {
    try { const s = JSON.parse(localStorage.getItem(key())); if (LEN[s.mode] && s.left >= 0 && s.end >= 0) return s } catch (_) { }
    return fresh('focus');
  }
  const save = s => localStorage.setItem(key(), JSON.stringify(s));

  /* one square per minute, pencilled in as a zigzag; the wobble depends only on the square, so it looks the same on every page */
  function scribble(i) {
    let d = '';
    for (let k = 0; k <= 14; k++) {
      const u = k / 7, w = Math.sin((i + 1) * 12.9 + k * 78.2) * 1.2, [a, b] = u < 1 ? [0, u] : [u - 1, 1], [x, y] = k % 2 ? [b, a] : [a, b];
      d += `${k ? 'L' : 'M'}${(4 + x * 16 + w).toFixed(1)} ${(4 + y * 16 - w).toFixed(1)}`;
    }
    return d;
  }
  const squares = n => Array.from({ length: n }, (_, i) => `<svg viewBox="0 0 24 24" style="view-transition-name:pomo-${i}"><path pathLength=1 d="${scribble(i)}"/></svg>`).join('');

  const $$ = q => document.querySelectorAll(q), text = (q, t) => $$(q).forEach(e => { if (e.textContent != t) e.textContent = t });
  let armed = 0, onpaint = () => { };
  function tick() {
    const now = Date.now(), was = read(), s = settle(was, now);
    if (s != was) { save(s); if (was.end && s.over) chime() }
    // the interval below can be slowed to once a minute in a hidden tab; a single timeout is not
    if (s.end != armed) { armed = s.end; if (armed) setTimeout(tick, armed - now + 20) }
    const ms = left(s, now), on = active(s), gone = LEN[s.mode] - ms / MIN, strip = document.getElementById('pomo');
    document.documentElement.toggleAttribute('data-pomo', on);
    if (strip) strip.hidden = !on;
    text('[data-p=time]', clock(ms));
    text('[data-p=mode]', s.over ? NAME[s.over] + ' done' : NAME[s.mode]);
    text('[data-p=go]', s.end ? 'Pause' : s.over ? s.mode == 'focus' ? 'Start focus' : 'Start break' : on ? 'Resume' : 'Start');
    text('#pomo [data-act=reset]', s.over ? 'Dismiss' : 'End');
    for (const g of $$('.sqs')) {
      if (g.dataset.mode != s.mode) { g.dataset.mode = s.mode; g.innerHTML = squares(LEN[s.mode]) }
      [...g.children].forEach((sq, i) => { const f = Math.min(1, Math.max(0, gone - i)), p = sq.firstChild; p.style.strokeDashoffset = 1 - f; p.style.opacity = f ? 1 : 0 });
    }
    onpaint(s, ms);
  }
  function act(name) {
    const now = Date.now(), s = settle(read(), now);
    save(name == 'toggle' ? toggle(s, now) : fresh(name == 'reset' ? s.mode : name, s));
    tick();
  }
  // two soft notes; stays silent if the browser blocks sound on a page nobody has clicked yet
  function chime() {
    try {
      const c = new AudioContext();
      [660, 880].forEach((f, i) => {
        const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * .25;
        o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.15, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + 1);
        o.connect(g).connect(c.destination); o.start(t); o.stop(t + 1);
      });
    } catch (_) { }
  }

  /* strip: false on the timer page, which shows the timer itself */
  function init(strip) {
    // the squares leave one after another
    document.head.insertAdjacentHTML('beforeend', `<style>${Array.from({ length: 25 }, (_, i) => `::view-transition-group(pomo-${i}){animation-delay:${i * 8}ms}`).join('')}</style>`);
    if (strip) {
      document.getElementById('side').insertAdjacentHTML('afterend', `<aside id=pomo aria-label="Pomodoro timer" hidden>
        <a href="pomodoro.html" title="Open the timer"><span class=pt data-p=time></span><span data-p=mode role=status></span></a>
        <div class=sqs aria-hidden=true></div><span class=sp></span>
        <button class="b s" data-act=toggle data-p=go></button><button class="b g s" data-act=reset></button></aside>`);
      // no page-to-page transitions in this browser: slide the strip in instead
      if (!('onpagereveal' in window) && /\/pomodoro/.test(document.referrer)) document.getElementById('pomo').classList.add('drop');
    }
    document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) act(b.dataset.act) });
    tick(); setInterval(tick, 250);
  }
  return { init, act, tick, settle, toggle, active, left, clock, fresh, LEN, set onpaint(f) { onpaint = f } };
})();
if (typeof module != 'undefined') module.exports = Pomo;
