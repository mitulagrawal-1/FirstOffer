/* Shared app shell: sidebar, theme toggle, Ctrl/Cmd+K command palette.
   Usage: Shell.init('home'|'sheet'|'cat'|'study'|'pomo'|'friends'|'resume'|'welcome'|'settings', () => [{label, hint, run}]) after <body class=shell> starts. */
const Shell = (() => {
  const I = {
    home: 'M4 11l8-7 8 7M6 9.5V20h12V9.5', cal: 'M5 6h14v14H5zM5 10h14M9 3v5M15 3v5', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2', sheet: 'M11 7h9M11 17h9M4 7l1.5 1.5L8 5.5M4 17l1.5 1.5L8 15.5', file: 'M14 3H6v18h12V7zM14 3v4h4',
    find: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4', moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
    people: 'M9 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM3 20c0-3.5 2.5-5.5 6-5.5s6 2 6 5.5M16 5.5a3 3 0 0 1 0 6M18 14.8c2 .8 3 2.6 3 5.2',
    play: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM10 8.5v7l5.5-3.5z', out: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10', key: 'M14.5 9.5a5 5 0 1 1-7 7 5 5 0 0 1 7-7zm0 0L21 3m-3 3 3 3', menu: 'M4 7h16M4 12h16M4 17h16', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', folder: 'M3 6h6l2 2h10v11H3z'
  };
  const ic = n => `<svg class=ic viewBox="0 0 24 24" aria-hidden=true><path d="${I[n]}"/></svg>`;
  const mac = /Mac|iPhone|iPad/.test(navigator.platform), mod = mac ? '⌘' : 'Ctrl';
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let extra = () => [];

  function theme() {
    const r = document.documentElement, d = r.dataset.theme == 'light' ? 'dark' : 'light';
    if (d == 'light') r.dataset.theme = 'light'; else delete r.dataset.theme;
    localStorage.setItem('rf_theme', d);
    dispatchEvent(new Event('themechange'));
  }

  function init(page, cmds) {
    if (cmds) extra = cmds;
    const nav = (href, k, icon, label) => `<a class="nv${page == k ? ' on' : ''}" href="${href}"${page == k ? ' aria-current=page' : ''}>${ic(icon)}${label}${k == 'friends' ? '<span class=n id=frn title="Friend requests and lobby invites"></span>' : ''}</a>`;
    document.body.insertAdjacentHTML('afterbegin', `<a class=skip href="#main">Skip to content</a><nav id=side aria-label=Main>
      <a class=wm href="./">ResumeForge</a>
      <button class="b g i" id=mnu aria-label=Menu aria-expanded=false aria-controls=side>${ic('menu')}</button>
      ${nav('./', 'home', 'home', 'Today')}${nav('sheet.html', 'sheet', 'sheet', 'LeetCode sheets')}${nav('cat.html', 'cat', 'cal', 'CAT 2027 plan')}${nav('study.html', 'study', 'folder', 'Study folders')}${nav('pomodoro.html', 'pomo', 'clock', 'Focus timer')}${nav('resume.html', 'resume', 'file', 'Resume')}${nav('friends.html', 'friends', 'people', 'Friends')}
      <span class=side-sp></span>
      <button class=nv id=palb>${ic('find')}Search<kbd>${mod} K</kbd></button>
      ${nav('welcome.html', 'welcome', 'play', 'Help and guides')}
      ${nav('settings.html', 'settings', 'gear', 'Settings')}
      <button class=nv id=theme>${ic('moon')}Theme</button>
      <button class=nv id=lo>${ic('out')}Log out</button>
      <div class=side-who id=who></div></nav>
      <dialog id=pal aria-label=Search><input id=palq placeholder="Search pages and sheets, or run a command" aria-label=Search role=combobox aria-expanded=true aria-controls=pall aria-autocomplete=list autocomplete=off spellcheck=false><ul id=pall role=listbox aria-label=Results></ul></dialog>`);
    document.getElementById('who').textContent = localStorage.getItem('rf_email') || '';
    document.getElementById('theme').onclick = theme;
    document.getElementById('palb').onclick = palette;
    document.getElementById('lo').onclick = () => logout();
    const side = document.getElementById('side'), mnu = document.getElementById('mnu');
    const menu = on => mnu.setAttribute('aria-expanded', side.classList.toggle('open', on));
    mnu.onclick = () => menu(!side.classList.contains('open'));
    addEventListener('keydown', e => { if (e.key == 'Escape' && side.classList.contains('open')) { menu(false); mnu.focus() } });
    document.addEventListener('click', e => { if (!side.contains(e.target)) menu(false) });
    Pomo.init(page != 'pomo');
    // keeps the Friends count current; the Friends page asks more often itself
    if (page != 'friends') {
      const look = () => { if (!document.hidden && localStorage.getItem('rf_token')) friends().catch(() => { }) };
      look(); setInterval(look, 60000);
    }
  }

  async function api(method, path, body) {
    const r = await fetch((window.API_URL || '') + '/api/' + path, { method, keepalive: path == 'activity', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('rf_token') }, body: body && JSON.stringify(body) })
      .catch(() => { throw new Error('Could not reach the server') });
    const j = await r.json().catch(() => ({}));
    if (r.status == 401) logout();
    if (!r.ok) throw Object.assign(new Error(j.error || 'Request failed'), { status: r.status, code: j.code });
    return j;
  }
  /* the one logout: leaves the lobby first (needs the token), keeps the AI key, theme and timer lengths for next time */
  async function logout() {
    await Promise.race([Pomo.leave(), new Promise(r => setTimeout(r, 3000))]); // a sleeping free server can take a minute to answer
    localStorage.removeItem('rf_token'); localStorage.removeItem('rf_email');
    location.replace('./');
  }
  /* friends, requests, and what everyone finished since midnight here */
  async function friends() {
    const d = await api('GET', 'friends?since=' + new Date().setHours(0, 0, 0, 0)), e = document.getElementById('frn');
    const n = d.friends.filter(f => f.ok ? f.lobby?.state == 'invite' : !f.mine).length;
    e.innerHTML = n ? `${n}<span class=vh> waiting</span>` : '';
    return d;
  }
  /* tell the server a CAT task or focus session was finished (POST) or unticked (DELETE), for friends to see.
     shortcut: not sent again if it fails, so friends can miss one; add a queue if that matters */
  const done = (method, body) => { if (localStorage.getItem('rf_token')) api(method, 'activity', body).catch(() => { }) };

  /* palette */
  let items = [], sel = 0, loaded = null; // the sheets, fetched when the palette first opens
  function all() {
    const go = h => () => { location.href = h };
    const base = [
      { label: 'Today', hint: 'Page', run: go('./') }, { label: 'LeetCode sheets', hint: 'Page', run: go('sheet.html') },
      { label: 'CAT 2027 plan', hint: 'Page', run: go('cat.html') }, { label: 'Study folders', hint: 'Page', run: go('study.html') }, { label: 'Focus timer', hint: 'Page', run: go('pomodoro.html') }, { label: 'Resume', hint: 'Page', run: go('resume.html') }, { label: 'Friends', hint: 'Page', run: go('friends.html') }, { label: 'Help and guides', hint: 'Page', run: go('welcome.html') }, { label: 'Settings', hint: 'Page', run: go('settings.html') }, { label: 'AI settings', hint: 'Command', run: () => aiSettings() }, { label: 'Toggle light / dark theme', hint: 'Command', run: theme }
    ];
    return [...extra(), ...base, ...(loaded || []).map(s => ({ label: s.name, hint: s.kind == 'number' ? 'LeetCode numbers' : 'Sheet', run: go('sheet.html?s=' + s.id) }))];
  }
  // how each page works and the glossary (help.js), offered once something is typed
  const helpItems = () => typeof HELP == 'undefined' ? [] : [
    ...Object.entries(HELP).filter(([id]) => id != 'welcome').map(([id, h]) => ({ label: 'How ' + h.name + ' works', hint: 'Help', run: () => { location.href = 'welcome.html#h-' + id } })),
    ...Object.entries(GLOSSARY).map(([id, g]) => ({ label: g.term, hint: 'Glossary', run: () => { location.href = 'welcome.html#g-' + id } }))];
  function draw() {
    const q = document.getElementById('palq').value.trim().toLowerCase();
    items = [...all(), ...(q ? helpItems() : [])].filter(x => !q || x.label.toLowerCase().includes(q) || x.hint?.toLowerCase().includes(q)).slice(0, 50);
    sel = Math.min(sel, Math.max(0, items.length - 1));
    document.getElementById('pall').innerHTML = items.map((x, i) => `<li role=option id=pal-${i} data-i=${i} aria-selected=${i == sel}${i == sel ? ' class=on' : ''}>${esc(x.label)}<small>${esc(x.hint || '')}</small></li>`).join('') || '<li class=none>No matches</li>';
    document.querySelector('#pall .on')?.scrollIntoView({ block: 'nearest' });
    document.getElementById('palq').setAttribute('aria-activedescendant', items.length ? 'pal-' + sel : '');
  }
  function palette() {
    const d = document.getElementById('pal'), q = document.getElementById('palq');
    if (d.open) return d.close();
    if (!localStorage.getItem('rf_token')) return; // signed out: only the sign-in form is reachable
    q.value = ''; sel = 0; draw(); d.showModal(); q.focus();
    if (!loaded && localStorage.getItem('rf_token')) api('GET', 'sheet').then(d => { loaded = d.sheets; draw() }, () => { });
    if (typeof HELP == 'undefined' && !document.querySelector('script[src="help.js"]')) document.head.append(Object.assign(document.createElement('script'), { src: 'help.js', onload: draw }));
  }
  function pick(i) { const x = items[i]; if (!x) return; document.getElementById('pal').close(); x.run() }
  document.addEventListener('input', e => { if (e.target.id == 'palq') { sel = 0; draw() } });
  document.addEventListener('click', e => { const li = e.target.closest('#pall [data-i]'); if (li) pick(+li.dataset.i); if (e.target.id == 'pal') e.target.close() });
  addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() == 'k') { e.preventDefault(); e.stopPropagation(); palette(); return }
    if (e.target.id != 'palq') return;
    if (e.key == 'ArrowDown' || e.key == 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key == 'ArrowDown' ? 1 : -1) + items.length) % Math.max(1, items.length); draw() }
    else if (e.key == 'Enter') { e.preventDefault(); pick(sel) }
  }, true);

  /* true while the user is typing somewhere, so single-letter shortcuts stay off */
  const typing = e => !!e.target.closest?.('input,textarea,select,[contenteditable]') || e.ctrlKey || e.metaKey || e.altKey;

  /* one resume line from what GET /api/solved returns; '' when nothing is solved */
  function solvedLine(done) {
    if (!done.length) return '';
    const by = d => done.filter(p => p.difficulty == d).length, tc = {}; done.forEach(p => tc[p.topic] = (tc[p.topic] || 0) + 1);
    const tops = Object.entries(tc).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const mix = [['E', 'easy'], ['M', 'medium'], ['H', 'hard']].filter(([d]) => by(d)).map(([d, n]) => by(d) + ' ' + n).join(', ');
    return `Solved ${done.length} data structures and algorithms problem${done.length > 1 ? 's' : ''} on LeetCode (${mix}) across ${tops.length} topic${tops.length > 1 ? 's' : ''}, including ${tops.slice(0, 2).join(' and ')}`;
  }
  const ago = t => { const s = (Date.now() - t) / 1000, f = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }); for (const [u, n] of [['year', 31536e3], ['month', 2592e3], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]]) if (s >= n) return f.format(-Math.floor(s / n), u); return 'just now' };
  /* AI settings: one Gemini key and a model per feature, saved per account in this browser. Pages read Shell.ai() and listen for 'aichange' */
  const USES = [['quick', 'Quick fixes', 'Rewriting one resume line'], ['deep', 'Analysis', 'ATS check, job match and resume import'], ['hint', 'LeetCode hints', 'Help with AI in the LeetCode extension'], ['res', 'CAT resources', 'AI resources and their chat on a CAT task'], ['quiz', 'CAT quiz', 'Writing the AI quiz for a CAT task'], ['qwrite', 'CAT question writer', 'Writes Questions-tab quizzes on the CAT page'], ['qparse', 'CAT question parser', 'Turns a written quiz into questions the page can show'], ['study', 'Study folders', 'Notes and questions from your documents']];
  // picked when the key has it, and assumed for keys saved before the feature existed
  const PREFER = { hint: 'gemini-2.5-flash', res: 'gemini-3.5-flash-lite', quiz: 'gemini-4-hydrogen', qwrite: 'gemini-3.8-flash', qparse: 'gemini-3.5-flash-lite' };
  const aiStore = () => 'rf_ai_' + localStorage.getItem('rf_email');
  const aiForget = () => { localStorage.removeItem(aiStore()); dispatchEvent(new Event('aichange')) };
  function ai() {
    let c; try { c = JSON.parse(localStorage.getItem(aiStore())) } catch (_) { }
    if (c && !c.quick) c = c.provider == 'google' && c.model ? { key: c.key, quick: c.model, deep: c.model } : null; // keys saved before Gemini-only
    return c?.key ? { ...PREFER, ...c } : null;
  }
  // Auto-pick per feature: PREFER first, else Flash-Lite for quick fixes and resources, Pro for analysis, Flash for hints and quizzes (Pro needs a paid key); newest stable first
  const mrank = (m, u) => {
    if (/tts|image|audio|live|embed|vision|robotics|computer|learnlm|gemma|aqa/i.test(m)) return -1;
    const v = parseFloat((m.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1]) || 0;
    const f = /pro/.test(m) ? (u == 'deep' ? 3 : 0) : /lite/.test(m) ? (u == 'quick' || u == 'res' || u == 'qparse' ? 3 : 0) : /flash/.test(m) ? (u == 'deep' ? 1 : u == 'hint' || u == 'quiz' || u == 'qwrite' || u == 'study' ? 3 : 2) : 0;
    return f * 100 + v * 10 + (/preview|exp/.test(m) ? 0 : 1);
  };
  let MODELS = [], loadedFor = '';
  const best = u => MODELS.includes(PREFER[u]) ? PREFER[u] : MODELS.reduce((b, m) => mrank(m, u) > mrank(b, u) ? m : b, MODELS[0] || '');
  const $i = id => document.getElementById(id), ar = (m, c) => { $i('aires').textContent = m; $i('aires').className = c || '' };
  function fillModels(cur) {
    const o = MODELS.map(m => `<option>${esc(m)}</option>`).join('');
    for (const [u] of USES) { const s = $i('ai-' + u); s.innerHTML = o; s.value = MODELS.includes(cur?.[u]) ? cur[u] : best(u) }
  }
  const picked = () => Object.fromEntries(USES.map(([u]) => [u, $i('ai-' + u).value]));
  async function loadModels() {
    const key = $i('aik').value.trim(); if (!key) { ar('Paste your API key first', 'err'); return false }
    ar('Checking your key with Google…');
    try {
      const cur = picked(), r = await fetch((window.API_URL || '') + '/api/ai/models', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('rf_token') }, body: JSON.stringify({ key }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Could not check the key');
      MODELS = j.models.sort().reverse(); if (!MODELS.length) throw new Error('This key has no Gemini models available');
      loadedFor = key; fillModels(cur); ar(`Key works · ${MODELS.length} Gemini models available`, 'ok'); return true;
    } catch (e) { ar(e.message, 'err'); return false }
  }
  function aiSettings(msg, cls) {
    if (!$i('aid')) {
      document.body.insertAdjacentHTML('beforeend', `<dialog id=aid aria-labelledby=aih><form id=aif novalidate>
 <h2 id=aih>AI settings</h2>
 <p class=byok>AI features use only the Gemini API key you enter here, and every request runs on your own Google account. There is no built-in or shared key. Without a key, AI stays off.</p>
 <div class=krow><label>Your Gemini API key<input id=aik type=password autocomplete=off spellcheck=false placeholder="Paste your API key"></label><button type=button class="b" id=aishow aria-label="Show key">Show</button></div>
 <p class=hint>No key yet? <a id=aiget href="https://aistudio.google.com/apikey" target=_blank rel="noopener noreferrer">Get an API key from Google AI Studio</a></p>
 <button type=button class="b" id=aitest>Load my models</button>
 <div id=aires role=status></div>
 ${USES.map(([u, n, d]) => `<label>${n}<small>${d}</small><select id=ai-${u}></select></label>`).join('')}
 <p class=hint>Every Gemini model your key can use is listed, with a sensible one picked for each feature; change any of them.</p>
 <p class=hint>Your key is saved only in this browser, for this ResumeForge account. Each AI request sends it through this app's server straight to Google; the server never stores or logs it.</p>
 <div class=dfoot><button type=button class="b g d" id=airm>Remove key</button><span class=sp></span><button type=button class=b id=aicancel>Cancel</button><button class="b p">Save</button></div>
</form></dialog>`);
      $i('aishow').onclick = () => { const k = $i('aik'), s = k.type == 'password'; k.type = s ? 'text' : 'password'; $i('aishow').textContent = s ? 'Hide' : 'Show' };
      $i('aicancel').onclick = () => $i('aid').close();
      $i('aitest').onclick = loadModels;
      $i('aif').onsubmit = async e => {
        e.preventDefault(); const key = $i('aik').value.trim();
        if (loadedFor != key && !await loadModels()) return;
        localStorage.setItem(aiStore(), JSON.stringify({ key, ...picked() })); $i('aid').close(); dispatchEvent(new Event('aichange'));
      };
      $i('airm').onclick = () => { aiForget(); $i('aid').close() };
    }
    const c = ai();
    $i('aik').value = c?.key || ''; $i('aik').type = 'password'; $i('aishow').textContent = 'Show'; ar(msg || '', cls);
    MODELS = c ? [...new Set(USES.map(([u]) => c[u]))] : []; loadedFor = ''; fillModels(c); $i('airm').hidden = !c;
    $i('aid').showModal(); if (c) loadModels();
  }
  /* tally strip (the signature): one tick per day for 26 weeks, today on the right; 1/2/3+ solved = 16/28/40px. Hovering a tick puts its date in the summary slot */
  const dkey = t => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() };
  const days = done => { const m = {}; for (const p of done) { const k = dkey(p.at); m[k] = (m[k] || 0) + 1 } return m };
  const streak = m => { let n = 0; const d = new Date(); if (!m[dkey(d)]) d.setDate(d.getDate() - 1); while (m[dkey(d)]) { n++; d.setDate(d.getDate() - 1) } return n };
  function tally(ticks, sum, m, summary) {
    const fmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }), d = new Date(); let h = ''; d.setDate(d.getDate() - 181);
    for (let i = 0; i < 182; i++, d.setDate(d.getDate() + 1)) { const n = m[dkey(d)] || 0; h += `<i${n ? ` class=n style="height:${Math.min(n, 3) * 12 + 4}px"` : ''} data-t="${fmt.format(d)}, ${n} solved"></i>` }
    ticks.innerHTML = h; sum.textContent = summary;
    ticks.onmouseover = e => { if (e.target.dataset.t) sum.textContent = e.target.dataset.t };
    ticks.onmouseleave = () => sum.textContent = summary;
  }

  /* Shell.confirm({title, body, ok, danger, cancel}) → Promise<boolean>. Replaces confirm() and alert() (cancel:false).
     Focus starts on Cancel, so Enter never deletes by accident; Esc cancels */
  function confirm({ title, body = '', ok = 'Delete', danger = true, cancel = true }) {
    let d = $i('cfm');
    if (!d) {
      document.body.insertAdjacentHTML('beforeend', '<dialog id=cfm aria-labelledby=cfmh aria-describedby=cfmb><form method=dialog><h2 id=cfmh></h2><p id=cfmb></p><div class=dfoot><button class=b value="">Cancel</button><button class=b value=ok></button></div></form></dialog>');
      d = $i('cfm');
    }
    const [no, yes] = d.querySelectorAll('.dfoot .b');
    $i('cfmh').textContent = title; $i('cfmb').textContent = body; $i('cfmb').hidden = !body;
    yes.textContent = ok; yes.className = 'b ' + (danger ? 'dd' : 'p'); no.hidden = !cancel;
    d.returnValue = ''; d.showModal(); (cancel ? no : yes).focus();
    return new Promise(res => d.addEventListener('close', () => res(d.returnValue == 'ok'), { once: true }));
  }
  /* Shell.status(box, text, kind): a message beside the control that caused it. kind 'busy' | 'ok' | 'err'; it stays until the next call */
  function status(box, text, kind = '') {
    box.textContent = text; box.className = 'status ' + kind; box.setAttribute('role', kind == 'err' ? 'alert' : 'status');
  }
  /* Shell.term(id, label?) → HTML: a term that opens its explanation from GLOSSARY (help.js). Unknown ids give plain text */
  let tn = 0;
  function term(id, label) {
    const g = typeof GLOSSARY != 'undefined' && GLOSSARY[id]; // help.js; a top-level const is not on window
    if (!g) return esc(label || id);
    const n = 'tip' + ++tn;
    return `<button type=button class=term popovertarget=${n}>${esc(label || g.term)}</button><span popover id=${n} class=tip role=tooltip><b>${esc(g.term)}</b>${esc(g.def)}</span>`;
  }
  // a term's explanation opens next to it, kept inside the window
  document.addEventListener('toggle', e => {
    const p = e.target; if (!p.classList?.contains('tip') || e.newState != 'open') return;
    const b = document.querySelector(`[popovertarget="${p.id}"]`).getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
    p.style.left = Math.max(16, Math.min(b.left, innerWidth - w - 16)) + 'px';
    p.style.top = (b.bottom + 8 + h > innerHeight ? b.top - h - 8 : b.bottom + 8) + 'px';
  }, true);
  /* Shell.tabs(root): [role=tablist] > button[role=tab][aria-controls], each controlling a [role=tabpanel].
     Arrow keys, Home and End move between tabs; only the selected tab is in the Tab order. Fires 'tabchange' on root */
  function tabs(root) {
    const all = [...root.querySelectorAll('[role=tab]')];
    const pick = (t, focus) => {
      for (const x of all) { const on = x == t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; $i(x.getAttribute('aria-controls')).hidden = !on }
      if (focus) t.focus(); root.dispatchEvent(new CustomEvent('tabchange', { detail: t }));
    };
    root.addEventListener('click', e => { const t = e.target.closest('[role=tab]'); if (t) pick(t) });
    root.addEventListener('keydown', e => {
      const i = all.indexOf(e.target.closest('[role=tab]')); if (i < 0) return;
      const j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[e.key]; if (j == null) return;
      e.preventDefault(); pick(all[(j + all.length) % all.length], true);
    });
    pick(all.find(t => t.getAttribute('aria-selected') == 'true') || all[0]);
    return pick;
  }

  return { init, api, logout, confirm, status, term, tabs, friends, done, typing, solvedLine, ago, days, streak, tally, mod, theme, ai, aiSettings, aiForget };
})();
