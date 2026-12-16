/* LeetCode practice, used by sheet.html: the launcher (three steps), the shared tab, and the floating helper.
   LeetCode cannot be put in a frame, so it opens in a tab of its own and the helper floats over it: a Document Picture-in-Picture window in
   Chrome and Edge, a popup elsewhere, a panel in this page when neither opens. All three are drawn and driven from this page.
   Opening a tab, sharing one and opening the helper each need a click of their own: never put an await before them */
const Practice = (() => {
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild };
  let S = null; // the session: { id, slug, title, difficulty, started, hints, maxHints }
  let cb = {};  // from the page: change(), done(result), link()
  const changed = () => { paint(); cb.change() };

  /* the shared tab. A picture is taken only when Help with AI is pressed */
  let track = null;
  const canShare = () => !!navigator.mediaDevices?.getDisplayMedia;
  const sharing = () => track?.readyState == 'live';
  function stop() { track?.stop(); track = null; changed() }
  /* resolves to a warning, or ''; throws with a message for the user */
  async function share() {
    const c = window.CaptureController && new CaptureController();
    let stream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'browser', frameRate: { ideal: 5, max: 10 }, width: { max: 2560 }, height: { max: 1600 } }, audio: false,
        selfBrowserSurface: 'exclude', surfaceSwitching: 'include', monitorTypeSurfaces: 'exclude', ...(c && { controller: c })
      });
    } catch (e) {
      throw new Error(e.name == 'NotAllowedError' ? 'Nothing is shared. Share the LeetCode tab to use AI hints' : e.name == 'InvalidStateError' ? 'Share the tab from the LeetCode sheet page instead' : 'Could not share: ' + e.message);
    }
    try { c?.setFocusBehavior('no-focus-change') } catch (_) { } // stay here for the next step
    track?.stop(); track = stream.getVideoTracks()[0];
    track.onended = () => { if (!sharing()) { track = null; changed() } }; // Stop sharing in the browser's own bar
    const what = track.getSettings().displaySurface;
    changed();
    return what && what != 'browser' ? 'You are sharing a window or screen. Sharing only the LeetCode tab is more private' : '';
  }
  /* RGBA pixels that are all nearly the same shade: a minimised tab often comes out black */
  function blank(px) {
    let lo = 255, hi = 0;
    for (let i = 0; i < px.length; i += 4) { const y = (px[i] + px[i + 1] + px[i + 2]) / 3; lo = Math.min(lo, y); hi = Math.max(hi, y) }
    return hi - lo < 8;
  }
  const fit = (w, h, max = 1600) => { const k = Math.min(1, max / Math.max(w, h)); return [Math.round(w * k), Math.round(h * k)] };
  async function frame() {
    if (window.ImageCapture) return new ImageCapture(track).grabFrame();
    // this page is in the background now, where requestAnimationFrame does not run: wait for the video's own event
    const v = document.createElement('video'); v.muted = v.playsInline = true;
    const ready = new Promise(ok => v.onloadeddata = ok); v.srcObject = new MediaStream([track]);
    await v.play(); await ready; return v;
  }
  async function grab() {
    const f = await Promise.race([frame(), new Promise((_, no) => setTimeout(() => no(new Error('Could not capture the tab. Keep it visible and try again')), 6000))]);
    const c = document.createElement('canvas'); [c.width, c.height] = fit(f.videoWidth || f.width, f.videoHeight || f.height);
    c.getContext('2d').drawImage(f, 0, 0, c.width, c.height);
    if (f.close) f.close(); else f.srcObject = null;
    const s = document.createElement('canvas'), x = s.getContext('2d'); s.width = s.height = 16; x.drawImage(c, 0, 0, 16, 16);
    if (blank(x.getImageData(0, 0, 16, 16).data)) throw new Error('The picture came out blank. Keep the LeetCode tab visible, and check it is the one you shared');
    let q = .85, url; do url = c.toDataURL('image/jpeg', q); while (url.length > 2e6 && (q -= .1) > .4);
    return url;
  }

  /* launcher */
  let dlg, did = {};
  function launcher() {
    dlg ||= document.body.appendChild(el(`<dialog id=pl aria-labelledby=plh><h2 id=plh></h2><ol>
      <li><span><b>Open the problem on LeetCode</b><small>It opens in a new tab. <a target=_blank rel=noopener data-l=link>Plain link</a> if nothing happens</small></span><button class="b p" data-l=open>Open</button></li>
      <li><span><b>Share the LeetCode tab</b><small>So Help with AI can see your code. A picture is taken only when you ask for a hint, shown to you first, then sent to Google Gemini with your key. ResumeForge does not store it. <button class=ln data-l=skip>Skip</button> if you do not want AI hints</small></span><button class=b data-l=share>Share</button></li>
      <li><span><b>Open the floating helper</b><small data-l=best></small></span><button class=b data-l=help>Open</button></li></ol>
      <p role=status></p><div class=dfoot><button class="b g" data-l=close>Close</button></div></dialog>`));
    const $ = k => dlg.querySelector(`[data-l=${k}]`), say = (m, bad) => { const p = dlg.querySelector('p'); p.textContent = m; p.className = bad ? 'err' : '' };
    const draw = () => {
      $('share').disabled = !did.open || !canShare(); $('help').disabled = !did.open || !(did.skip || sharing());
      $('share').textContent = sharing() ? 'Shared' : 'Share';
      for (const [k, on] of [['open', did.open], ['share', sharing()], ['help', !!H]]) $(k).closest('li').classList.toggle('did', !!on);
      const next = !did.open ? 'open' : !(did.skip || sharing()) ? 'share' : 'help';
      for (const k of ['open', 'share', 'help']) $(k).classList.toggle('p', k == next);
    };
    const url = `https://leetcode.com/problems/${S.slug}/`;
    dlg.querySelector('h2').textContent = S.title; $('link').href = url; say(canShare() ? '' : 'This browser cannot share a tab, so AI hints are off');
    if (!canShare()) did.skip = true;
    $('best').textContent = 'It stays on top of LeetCode, with hints and Mark complete' + (window.documentPictureInPicture ? '' : '. Works best in Chrome or Edge; here it is a small window');
    $('link').onclick = () => { did.open = true; draw() };
    $('open').onclick = () => {
      const w = window.open(url, 'lc-' + S.slug); // no noopener: it would hide whether the tab was blocked
      if (!w) return say('The browser blocked the new tab. Allow popups for this site, or use the plain link', 1);
      try { w.opener = null } catch (_) { }
      did.open = true; say(''); draw();
    };
    $('share').onclick = () => share().then(w => { say(w); draw() }, e => { say(e.message, 1); draw() });
    $('skip').onclick = () => { did.skip = true; draw() };
    $('help').onclick = () => openHelper().then(() => dlg.close());
    $('close').onclick = () => dlg.close();
    draw(); if (!dlg.open) dlg.showModal();
  }
  async function start(slug) {
    const s = await Shell.api('POST', 'practice', { slug });
    if (S?.id != s.id) { S = s; did = {}; if (H) mount(H.win) }
    changed(); launcher();
  }
  /* a session the server still has open, after a reload */
  function restore(s) { if (!S && s) { S = s; did = { open: true, skip: true }; cb.change() } }

  /* helper. H: { win, root } while it is open; win is this window when it is a panel in the page */
  let H = null, ui = {};
  const TPL = `<div class=hp>
    <header><h1></h1><span class=dif></span><button class="b g s" data-h=close>Close</button></header>
    <div class="hp-ask" data-h=ask hidden><p>End practice? The session stays open if you only close the helper</p><button class="b s" data-h=hide>Close helper</button><button class="b s" data-h=end>End session</button><button class="b g s" data-h=stay>Keep going</button></div>
    <p class=hp-meta><span data-h=time></span><span data-h=count></span></p>
    <div class=hp-hints data-h=hints tabindex=0 aria-label=Hints aria-live=polite></div>
    <div data-h=shot class=hp-shot hidden><img alt="Picture of the shared tab"><div><button class="b p s" data-h=send>Send to AI</button><button class="b s" data-h=retake>Retake</button><button class="b g s" data-h=cancel>Cancel</button></div></div>
    <textarea rows=2 maxlength=500 placeholder="What are you stuck on? Optional" aria-label="What are you stuck on? Optional"></textarea>
    <label class=hp-chk><input type=checkbox data-h=look>Show me the picture before sending</label>
    <button class=b data-h=help></button>
    <button class="b p" data-h=done></button>
    <p class=hp-msg role=status></p>
    <p class=hp-cap><span class=status data-h=cap></span><button class="b g s" data-h=share></button></p></div>`;
  async function openHelper() {
    if (H && H.win != window) { H.win.focus(); return paint() }
    let win = null;
    if (window.documentPictureInPicture) win = await documentPictureInPicture.requestWindow({ width: 360, height: 560 }).catch(() => null);
    else win = window.open('', 'dsa-helper', 'popup,width=380,height=600');
    mount(win || window);
  }
  function mount(win) {
    if (H) { clearInterval(H.tick); H.win.clearInterval?.(H.tick); if (H.win == window) H.root.remove() }
    ui = {};
    const doc = win.document, root = el(TPL);
    if (win == window) root.classList.add('inpage');
    else {
      doc.head.replaceChildren(...[...document.querySelectorAll('link[rel=stylesheet],style')].map(e => { const n = doc.importNode(e, true); if (e.href) n.href = e.href; return n }));
      doc.title = S.title + ' – ResumeForge'; doc.documentElement.lang = 'en'; doc.body.className = 'hp-win'; doc.body.replaceChildren();
      if (H?.win != win) win.addEventListener('pagehide', () => { if (H?.win == win) { H = null; changed() } });
    }
    doc.body.append(root);
    const $ = k => root.querySelector(`[data-h=${k}]`);
    // the helper's own clock: this page is in the background, where timers are slowed down
    H = { win, root, $, tick: win.setInterval(clock, 1000) };
    root.querySelector('h1').textContent = S.title;
    const d = root.querySelector('.dif'); d.classList.add(S.difficulty); d.textContent = { E: 'Easy', M: 'Medium', H: 'Hard' }[S.difficulty];
    $('look').checked = localStorage.getItem('rf_shot') != 'skip';
    $('look').onchange = e => localStorage.setItem('rf_shot', e.target.checked ? 'show' : 'skip');
    root.onclick = e => { const b = e.target.closest('button[data-h]'); if (b) ACT[b.dataset.h]?.() };
    theme(); changed();
  }
  const theme = () => { if (H && H.win != window) H.win.document.documentElement.dataset.theme = document.documentElement.dataset.theme || 'dark' };
  function closeHelper() { const h = H; H = null; if (h) { h.win.clearInterval(h.tick); h.win == window ? h.root.remove() : h.win.close() } changed() }
  const cooling = () => Math.max(0, Math.ceil(((ui.cool || 0) - Date.now()) / 1000));
  function clock() {
    if (!H || !S) return;
    const n = Math.max(0, Math.floor((Date.now() - S.started) / 1000)), p = x => String(x).padStart(2, '0');
    H.$('time').textContent = (n >= 3600 ? Math.floor(n / 3600) + ':' : '') + p(Math.floor(n / 60) % 60) + ':' + p(n % 60);
    const c = cooling(), b = H.$('done'); b.disabled = !!ui.busy || ui.over || c > 0;
    b.textContent = ui.busy == 'done' ? 'Checking LeetCode' : ui.over == 'ok' ? 'Verified' : c ? `Try again in ${c} s` : ui.cool ? 'Try again' : 'Mark complete';
  }
  function paint() {
    if (!H || !S) return;
    const { $, root } = H, left = S.maxHints - S.hints.length, on = sharing();
    $('count').textContent = `Hints ${S.hints.length}/${S.maxHints}`;
    if (ui.drawn !== S.hints.length) {
      ui.drawn = S.hints.length;
      const [last, ...old] = S.hints.map((h, i) => { const e = el('<div><h2></h2><p></p></div>'); e.firstChild.textContent = 'Hint ' + (i + 1); e.lastChild.textContent = h.text; return e }).reverse();
      $('hints').replaceChildren(last || el('<p class=muted>Stuck? Help with AI gives one hint at a time, never the solution</p>'));
      if (old.length) { const d = el('<details><summary>Earlier hints</summary></details>'); d.append(...old); $('hints').append(d) }
      $('hints').scrollTop = 0;
    }
    $('shot').hidden = !ui.shot; if (ui.shot) root.querySelector('img').src = ui.shot;
    $('help').hidden = !!ui.shot; $('help').disabled = !!ui.busy || ui.over || left < 1 || !canShare();
    $('help').textContent = !canShare() ? 'AI hints need Chrome or Edge' : left < 1 ? 'No hints left' : ui.busy == 'shot' ? 'Capturing' : ui.busy == 'hint' ? 'Thinking' : on ? 'Help with AI' : ui.shared ? 'Share tab again' : 'Share tab to use AI';
    if (on) ui.shared = true;
    $('cap').textContent = on ? 'Sharing a tab' : 'Not sharing'; $('cap').className = 'status' + (on ? ' ok' : '');
    $('share').textContent = on ? 'Stop' : 'Share'; $('share').hidden = !canShare();
    $('ask').hidden = !ui.ask;
    const m = root.querySelector('.hp-msg'); m.textContent = ui.msg || ''; m.className = 'hp-msg' + (ui.bad ? ' err' : '');
    clock();
  }
  const set = o => { Object.assign(ui, o); paint() };
  const say = (msg, bad) => set({ msg, bad });
  /* run one request for the current session, and ignore its answer if the user has moved on to another */
  async function work(busy, fn) {
    if (ui.busy) return;
    const s = S; set({ busy, msg: '', bad: false });
    try { const r = await fn(s); return S == s ? r : undefined }
    catch (e) { if (S == s) { say(e.message, 1); return { failed: e } } }
    finally { if (S == s) set({ busy: '' }) }
  }
  const snap = async () => { set({ shot: null }); const r = await work('shot', grab); if (typeof r != 'string') return; set({ shot: r }); if (!H?.$('look').checked) send() };
  async function send() {
    const A = Shell.ai(), image = ui.shot; if (!A || !image) return;
    set({ shot: null });
    const box = H.root.querySelector('textarea'), r = await work('hint', s => Shell.api('POST', `ai/practice/${s.id}/hint`, { key: A.key, model: A.hint, image, note: box.value.trim() }));
    if (r?.hints) { S.hints = r.hints; box.value = ''; paint() }
  }
  const ACT = {
    close: () => ui.over ? closeHelper() : set({ ask: true }), stay: () => set({ ask: false }), hide: closeHelper,
    end: () => end(), send, retake: snap, cancel: () => set({ shot: null }),
    share: () => sharing() ? stop() : share().then(w => say(w), e => say(e.message, 1)),
    help() {
      if (!sharing()) return ACT.share();
      if (!Shell.ai()) { say('Hints use your own Gemini key. Add it under AI settings in the ResumeForge tab', 1); return Shell.aiSettings('Help with AI needs your own Gemini API key. Add it here first.', 'err') }
      snap();
    },
    async done() {
      const r = await work('done', s => Shell.api('POST', `practice/${s.id}/complete`));
      if (!r) return;
      if (r.failed) return set(r.failed.code == 'SESSION_OVER' ? { over: 'ended' } : { cool: Date.now() + 10e3 });
      const s = S; set({ over: 'ok', shot: null, msg: `${r.alreadyCompleted ? 'Already complete' : 'Verified'}. ${r.progress.completed} of ${r.progress.total} done` });
      track?.stop(); track = null; paint(); cb.done(s, r);
      H?.win.setTimeout(() => { if (S == s) { closeHelper(); S = null; changed() } }, 3000);
      if (!H) S = null; // closed while LeetCode was being checked
      cb.change();
    }
  };
  /* give up on the session and stop sharing */
  async function end() {
    const s = S; if (!s) return;
    try { if (!ui.over) await Shell.api('DELETE', 'practice/' + s.id) } catch (e) { say(e.message, 1); throw e }
    track?.stop(); track = null; S = null; closeHelper();
  }
  function init(c) { cb = c; addEventListener('themechange', theme); addEventListener('pagehide', () => { if (H && H.win != window) H.win.close() }) }
  return { init, start, restore, resume: launcher, end, blank, fit, session: () => S };
})();
if (typeof module != 'undefined') module.exports = Practice;
