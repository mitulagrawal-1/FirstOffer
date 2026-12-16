/* Pomodoro timer, on every page. State lives in this browser, per account, as {mode, left, total, end, over, done, day, len}:
   end is when a running timer finishes (0 when not running), left is what remains while it is not running,
   total is the full length of this phase, over is the phase that just finished, done counts the focus sessions finished on day,
   len holds the chosen minutes per mode. pomodoro.html is the timer itself; other pages show it in their header while it is active.
   In a lobby the timer is a separate one shared through the API (backend/rooms.js); it has room set, and the user's own waits until they leave. */
const Pomo = (() => {
  const MIN = 6e4, LEN = { focus: 25, short: 5, long: 15 }, NAME = { focus: 'Focus', short: 'Short break', long: 'Long break' };
  const dayOf = t => new Date(t).toDateString();
  const fresh = (mode, s) => ({ done: 0, day: '', len: LEN, ...s, mode, left: (s?.len || LEN)[mode] * MIN, total: (s?.len || LEN)[mode] * MIN, end: 0, over: '' });
  const left = (s, now) => s.end ? Math.max(0, s.end - now) : s.left;
  const active = s => !!(s.end || s.over || s.left < s.total);
  const toggle = (s, now) => s.end ? { ...s, left: left(s, now), end: 0 } : { ...s, end: now + s.left, over: '' };
  /* new lengths: a timer already under way keeps its own */
  const setLen = (s, len) => s.end || s.left < s.total ? { ...s, len } : { ...fresh(s.mode, { ...s, len }), over: s.over };
  /* finish a timer whose time has passed and line up the next phase: every 4th focus session earns the long break */
  function settle(s, now) {
    if (s.end && s.end <= now) {
      // a lobby counts its own sessions: members in different time zones must agree on when the long break comes
      const over = s.mode, day = s.room ? '' : dayOf(s.end), done = (s.day == day ? s.done : 0) + (over == 'focus');
      s = { ...fresh(over != 'focus' ? 'focus' : done % 4 ? 'short' : 'long', { ...s, done, day }), over: now - s.end < 36e5 ? over : '' };
    }
    return s.room || s.day == dayOf(now) ? s : { ...s, day: dayOf(now), done: 0 };
  }
  const clock = ms => { const n = Math.ceil(ms / 1000); return String(n / 60 | 0).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0') };

  /* storage */
  const rkey = () => 'rf_room:' + localStorage.getItem('rf_email');
  function room() { try { return JSON.parse(localStorage.getItem(rkey())) } catch (_) { return null } }
  const key = () => 'rf_pomo:' + localStorage.getItem('rf_email') + (room() ? ':room' : '');
  function read() {
    try { const s = JSON.parse(localStorage.getItem(key())); if (LEN[s.mode] && s.left >= 0 && s.end >= 0) return { len: LEN, total: LEN[s.mode] * MIN, ...s } } catch (_) { }
    return fresh('focus');
  }
  const save = s => localStorage.setItem(key(), JSON.stringify(s));

  /* lobby. The timer travels as time left, not as an end time, so members' clocks need not agree */
  const wire = (s, now) => ({ mode: s.mode, total: s.total, left: left(s, now), run: !!s.end, over: s.over, done: s.done, len: s.len });
  const unwire = (t, now) => ({ ...t, room: 1, day: '', left: Math.max(0, t.left), end: t.run ? now + t.left : 0 });
  let err = '';
  async function api(method, path, body) {
    const r = await fetch((window.API_URL || '') + '/api/rooms' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('rf_token') }, body: body && JSON.stringify(body) })
      .catch(() => { throw new Error('Could not reach the server') });
    const j = await r.json().catch(() => ({}));
    // 409: somebody else changed the timer first; the answer is the room as it is now
    if (!r.ok && r.status != 409) throw Object.assign(new Error(j.error || 'Could not reach the lobby'), { status: r.status });
    return j;
  }
  function adopt(j, entering) {
    const r = room();
    if (!entering && (r?.code != j.code || j.v < r.v)) return; // left meanwhile, or an answer that arrived late
    localStorage.setItem(rkey(), JSON.stringify({ code: j.code, v: j.v, members: j.members }));
    if (entering || j.v > r.v) save(unwire(j.timer, Date.now()));
    err = ''; tick();
  }
  /* fetch the room, or send it a new timer */
  async function talk(s) {
    const r = room(); if (!r || !localStorage.getItem('rf_token')) return;
    try { adopt(await (s ? api('PUT', '/' + r.code, { v: r.v, timer: wire(s, Date.now()) }) : api('GET', '/' + r.code))) }
    catch (e) {
      if (room()?.code != r.code) return;
      err = e.message;
      if (e.status == 404) {
        // the server restarted: a timer that is running goes on as the user's own
        const { mode, left, total, end } = settle(read(), Date.now());
        localStorage.removeItem(rkey()); err = 'The lobby has closed';
        if (end) save({ ...read(), mode, left, total, end, over: '' });
      }
      tick();
    }
  }
  const put = s => { if (room()) talk(s); else { save(s); tick() } };
  /* join the lobby with this code, or open a new one; throws with a message to show */
  async function enter(name, code) {
    const j = await api('POST', code ? '/' + encodeURIComponent(code) + '/join' : '', { name, timer: code ? undefined : wire(fresh('focus', { len: read().len }), 0) }), old = room();
    if (old && old.code != j.code) api('DELETE', '/' + old.code).catch(() => { });
    localStorage.removeItem(rkey());
    const now = Date.now(), own = settle(read(), now); if (own.end) save(toggle(own, now)); // their own timer pauses
    adopt(j, true);
  }
  function leave() { const r = room(); localStorage.removeItem(rkey()); err = ''; tick(); if (r) api('DELETE', '/' + r.code).catch(() => { }) }

  /* at most 30 squares: one a minute up to 30 minutes, one every 2 up to 60, every 3 up to 90 */
  const count = s => { const n = s.total / MIN; return Math.ceil(n / Math.ceil(n / 30)) };
  const squares = (from, to) => Array.from({ length: Math.max(0, to - from) }, (_, i) => `<i style="view-transition-name:pomo-${from + i}"></i>`).join('');
  /* show n squares: the ones that stay glide to their new place and size, extra ones pop in one by one, surplus ones leave last first */
  function resize(g, n) {
    const still = !g.dataset.n || !g.offsetWidth || matchMedia('(prefers-reduced-motion:reduce)').matches;
    g.querySelectorAll('.out').forEach(e => e.remove());
    const old = [...g.children], was = old.map(e => e.getBoundingClientRect()), step = Math.min(30, 300 / Math.abs(n - old.length));
    const move = (e, frames, delay) => e.animate(frames, { duration: 320, delay, easing: 'cubic-bezier(.2,0,0,1)', fill: 'both' });
    old.forEach(e => e.getAnimations().forEach(a => a.cancel())); // changed again midway: go on from where they are
    g.dataset.n = n; g.style.setProperty('--n', Math.min(n, Math.max(5, Math.ceil(Math.sqrt(n)))));
    old.slice(n).forEach(e => still ? e.remove() : e.classList.add('out'));
    g.insertAdjacentHTML('beforeend', squares(old.length, n));
    if (still) return;
    const box = g.getBoundingClientRect(), now = [...g.children].map(e => e.getBoundingClientRect());
    [...g.children].forEach((e, i) => {
      const a = was[i], b = now[i];
      if (i >= old.length) move(e, [{ opacity: 0, transform: 'scale(.6)' }, {}], (i - old.length) * step);
      else if (i < n) move(e, [{ transformOrigin: '0 0', transform: `translate(${a.x - b.x}px,${a.y - b.y}px) scale(${a.width / b.width})` }, { transformOrigin: '0 0', transform: 'none' }], n < old.length ? (old.length - 1 - n) * step + 120 : 0); // not into the ones still leaving
      else {
        Object.assign(e.style, { left: a.x - box.x + 'px', top: a.y - box.y + 'px', width: a.width + 'px', height: a.height + 'px' });
        move(e, [{}, { opacity: 0, transform: 'scale(.6)' }], (old.length - 1 - i) * step).onfinish = () => e.remove();
      }
    });
  }

  const $$ = q => document.querySelectorAll(q), text = (q, t) => $$(q).forEach(e => { if (e.textContent != t) e.textContent = t });
  let armed = 0, el, onpaint = () => { };
  function tick() {
    const now = Date.now(), was = read(), s = settle(was, now), r = room();
    if (s != was) {
      save(s); if (was.end && s.over) chime();
      // named by its minute, so the same session on two of the user's devices counts once
      if (was.end && was.mode == 'focus') Shell.done('POST', { kind: 'focus', item: String(Math.round(was.end / MIN)), at: was.end });
    }
    // the interval below can be slowed to once a minute in a hidden tab; a single timeout is not
    if (s.end != armed) { armed = s.end; if (armed) setTimeout(tick, armed - now + 20) }
    const ms = left(s, now), on = active(s), n = count(s), gone = (1 - ms / s.total) * n;
    document.documentElement.toggleAttribute('data-pomo', on);
    if (el) el.hidden = !on;
    text('[data-p=time]', clock(ms));
    text('[data-p=mode]', (s.over ? NAME[s.over] + ' done' : NAME[s.mode]) + (r ? err ? ', lobby offline' : `, ${r.members.length} in lobby` : ''));
    text('[data-p=go]', s.end ? 'Pause' : s.over ? s.mode == 'focus' ? 'Start focus' : 'Start break' : on ? 'Resume' : 'Start');
    text('#pomo [data-act=reset]', s.over ? 'Dismiss' : 'End');
    for (const g of $$('.sqs')) {
      g.dataset.mode = s.mode;
      if (g.dataset.n != n) resize(g, n);
      [...g.children].forEach((sq, i) => sq.style.setProperty('--f', Math.min(1, Math.max(0, gone - i))));
    }
    onpaint(s, ms, r, err);
  }
  function lengths(len) { put(setLen(settle(read(), Date.now()), len)) }
  function act(name) {
    const now = Date.now(), s = settle(read(), now);
    put(name == 'toggle' ? toggle(s, now) : fresh(name == 'reset' ? s.mode : name, s));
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

  /* put the header timer where this view has room: beside the page title, in the editor's toolbar on a DSA problem, in the top bar on phones.
     Pages call it right after their header, before the first paint, so the flight has somewhere to land */
  const narrow = typeof matchMedia != 'undefined' && matchMedia('(max-width:899px)');
  function place() {
    document.querySelector(narrow.matches ? '.wm' : document.querySelector('#ide:not([hidden])') ? '#fz' : '.bar h1').after(el);
    tick();
  }
  /* header: false on the timer page, which shows the timer itself */
  function init(header) {
    // the squares leave one after another
    document.head.insertAdjacentHTML('beforeend', `<style>${Array.from({ length: 30 }, (_, i) => `::view-transition-group(pomo-${i}){animation-delay:${i * 8}ms}`).join('')}</style>`);
    if (header) {
      const t = document.createElement('template');
      t.innerHTML = `<div id=pomo role=group aria-label="Pomodoro timer" hidden>
        <a href="pomodoro.html" title="Open the timer"><span class=pt data-p=time></span><span data-p=mode role=status></span></a>
        <div class=sqs aria-hidden=true></div>
        <button class="b s" data-act=toggle data-p=go></button><button class="b g s" data-act=reset></button></div>`;
      el = t.content.firstChild; narrow.onchange = place;
      // no page-to-page transitions in this browser: slide it in instead
      if (!('onpagereveal' in window) && /\/pomodoro/.test(document.referrer)) el.classList.add('drop');
    }
    document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) act(b.dataset.act) });
    tick(); setInterval(tick, 250);
    talk(); setInterval(talk, 3000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) talk() });
  }
  return { init, place, room, enter, leave, wire, unwire, lengths, setLen, count, act, read, tick, settle, toggle, active, left, clock, fresh, LEN, set onpaint(f) { onpaint = f } };
})();
if (typeof module != 'undefined') module.exports = Pomo;
