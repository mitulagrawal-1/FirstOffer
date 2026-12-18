/* The panel on a LeetCode problem. It starts a practice session by itself when the problem is in the sheet, and completes it when LeetCode says Accepted.
   While a Pomodoro timer is active it shows that too, on every LeetCode page */
const SITE = 'https://firstofferai.vercel.app';
const ask = (m) => chrome.runtime.sendMessage(m).catch(() => ({ error: 'The extension was updated. Reload this page' }));
const host = document.createElement('div'), root = host.attachShadow({ mode: 'closed' });
root.innerHTML = `<style>
:host{all:initial;position:fixed;right:16px;bottom:16px;z-index:2147483000;color-scheme:dark}
*{box-sizing:border-box}[hidden]{display:none!important}
section{width:min(320px,calc(100vw - 32px));max-height:min(480px,calc(100vh - 32px));overflow:auto;display:grid;gap:8px;padding:12px 16px;border:1px solid #3A3733;border-radius:12px;background:#1C1B19;color:#ECE8E1;font:14px/20px system-ui,sans-serif}
header{display:flex;align-items:center;gap:8px}h1{flex:1;min-width:0;margin:0;font-size:15px;line-height:24px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
p{margin:0}#state:empty{display:none}#pomo{display:flex;align-items:center;gap:8px;font-size:13px;color:#968F86}#pomo button{margin-left:auto;height:30px;padding:0 12px;font-size:13px}#pomo b{color:#ECE8E1;font:500 20px/24px ui-monospace,Consolas,monospace}#pomo b:empty{display:none}.m{color:#968F86;font-size:13px}.ok{color:#7CC4A4}.bad{color:#E08A7C}a{color:inherit}
button{height:36px;padding:0 14px;border:1px solid #3A3733;border-radius:8px;background:#262421;color:inherit;font:500 14px/20px system-ui,sans-serif;cursor:pointer}button:hover{background:#2F2D29}
button:disabled{opacity:.4;cursor:default}.p{background:#7CC4A4;border-color:#7CC4A4;color:#161513}.p:hover{background:#8CCBAE}
.g{height:30px;padding:0 10px;border-color:transparent;background:none;color:#ABA59C;font-size:13px;font-weight:400}.open{height:40px;border-radius:12px;background:#1C1B19;color:#ECE8E1}
:focus-visible{outline:2px solid #7CC4A4;outline-offset:2px}
textarea{width:100%;resize:none;padding:8px 10px;border:1px solid #3A3733;border-radius:8px;background:#161513;color:inherit;font:13px/20px system-ui,sans-serif}textarea::placeholder{color:#968F86}
#hints{display:grid;gap:8px}#hints h2{margin:0;font-size:13px;line-height:20px;font-weight:600;color:#7CC4A4}#hints p{white-space:pre-wrap;overflow-wrap:anywhere}
summary{cursor:pointer;color:#968F86;font-size:13px}details div{margin-top:8px}
</style>
<button class=open id=show></button>
<section aria-label=ResumeForge><header><h1></h1><button class=g id=hide>Hide</button></header>
<div id=pomo><span role=timer><span></span> <b></b></span><button id=play></button></div>
<p id=state class=m role=status></p><a id=go target=_blank rel=noopener hidden></a>
<div id=tools><div id=hints aria-live=polite></div><textarea rows=2 maxlength=500 placeholder="What are you stuck on? Optional" aria-label="What are you stuck on? Optional"></textarea></div>
<button class=p id=help></button><button id=check>Check with LeetCode</button></section>`;
const $ = (s) => root.querySelector(s), node = (tag, text, cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });

let slug = '', S = null, busy = '', small = false, timer = null; // S: the session, or { error, code } when there is none
const say = (text, cls = 'm') => { $('#state').textContent = text; $('#state').className = cls; };
function paint() {
  const on = !!S && S.code !== 'NOT_IN_SHEET', live = on && !S.error;
  if (!on && !face(timer, Date.now())) return host.remove();
  if (!host.isConnected) document.documentElement.append(host);
  $('section').hidden = small; $('#show').hidden = !small; $('#state').hidden = !on; time();
  $('h1').textContent = on && S.title || 'ResumeForge';
  const go = { LOGIN: ['', 'Open ResumeForge'], LC_NOT_LINKED: ['/sheet.html', 'Link LeetCode'], OFFLINE: 0 }[on && S.code];
  $('#go').hidden = !go; if (go) { $('#go').href = SITE + go[0]; $('#go').textContent = go[1]; }
  const out = live && S.hints.length >= S.maxHints;
  $('#tools').hidden = !live || S.done && !S.hints.length; $('#help').hidden = $('#check').hidden = !live || S.done;
  if (!live) return;
  $('#help').textContent = busy === 'hint' ? 'Thinking' : out ? 'No hints left' : `Help with AI (${S.hints.length}/${S.maxHints} used)`;
  $('#help').disabled = !!busy || out; $('#check').disabled = !!busy; $('textarea').hidden = out || S.done;
  const [last, ...old] = S.hints.map((h, i) => { const d = node('div', ''); d.append(node('h2', `Hint ${i + 1}`), node('p', h.text)); return d; }).reverse();
  $('#hints').replaceChildren(...(last ? [last] : []));
  if (old.length) { const d = document.createElement('details'); d.append(node('summary', 'Earlier hints'), ...old); $('#hints').append(d); }
}
function time() {
  const f = face(timer, Date.now()), [name, left] = $('#pomo [role=timer]').children;
  $('#pomo').hidden = !f;
  $('#show').textContent = f ? `${f.name} ${f.left || ''}` : S?.done ? 'ResumeForge: done' : 'ResumeForge';
  if (f) { name.textContent = f.name; left.textContent = f.left || ''; $('#play').hidden = !f.left || f.room; $('#play').textContent = f.run ? 'Pause' : 'Resume'; }
  else if (timer) { timer = null; paint(); } // finished long ago: the panel may have nothing left to show
}
const finished = (p) => { S.done = true; busy = ''; say(`Done. ${p.completed} of ${p.total} in your sheet`, 'ok'); paint(); };

/* LeetCode changes problems without loading a new page, so the address is looked at every second */
async function open() {
  const now = location.pathname.match(/^\/problems\/([a-z0-9-]+)/)?.[1] || '';
  if (now === slug) return;
  slug = now; S = null; busy = ''; $('textarea').value = ''; paint();
  if (!now) return ask({ do: 'leave' });
  const r = await ask({ do: 'start', slug: now });
  if (slug !== now) return;
  S = r.ok || r;
  say(r.error || (S.done ? 'Already done in your sheet' : 'Submit your solution. It is marked complete here by itself'), r.error && r.code !== 'LOGIN' && r.code !== 'LC_NOT_LINKED' ? 'bad' : S.done ? 'ok' : 'm');
  paint();
}
/* back from logging in or linking in another tab: try again */
document.addEventListener('visibilitychange', () => { if (!document.hidden && S?.error) { slug = ''; open(); } });

async function check(tries) {
  if (!S?.id || S.done) return;
  const s = S; busy = 'check'; say(tries > 1 ? 'Accepted. Confirming with LeetCode' : 'Checking with LeetCode'); paint();
  const r = await ask({ do: 'complete', id: s.id, tries });
  if (S !== s || s.done) return;
  busy = '';
  if (r.ok) return finished(r.ok.progress);
  if (r.again) say('Accepted. LeetCode has not listed it yet, trying again by itself. You can close this page'); else say(r.error, 'bad');
  paint();
}
// LeetCode lists a submission a moment after accepting it
document.addEventListener('rf-accepted', () => { const s = S; setTimeout(() => { if (S === s) check(4); }, 2000); });
chrome.runtime.onMessage.addListener((m) => {
  if (m.rf === 'timer') { timer = m.timer; paint(); }
  if (m.rf === 'done' && S?.id && m.slug === slug && !S.done) finished(m.progress);
  if (m.rf === 'failed' && m.id === S?.id && !S.done) say(m.error, 'bad');
});

function code() {
  let c = ''; const got = (e) => { c = String(e.detail); };
  document.addEventListener('rf-code', got); document.dispatchEvent(new CustomEvent('rf-ask')); document.removeEventListener('rf-code', got);
  return c;
}
$('#help').onclick = async () => {
  const s = S; busy = 'hint'; say(''); paint();
  const r = await ask({ do: 'hint', id: s.id, code: code(), note: $('textarea').value.trim(), statement: document.querySelector('[data-track-load="description_content"]')?.innerText || '' });
  if (S !== s) return;
  busy = '';
  if (r.ok) { s.hints = r.ok.hints; $('textarea').value = ''; } else say(r.error, 'bad');
  paint();
};
$('#check').onclick = () => check(0);
$('#play').onclick = async () => { const r = await ask({ do: 'toggle' }); if (r.ok !== undefined) { timer = r.ok; time(); } };
$('#hide').onclick = () => { small = true; paint(); $('#show').focus(); };
$('#show').onclick = () => { small = false; paint(); $('#hide').focus(); };
// typing in the panel must not trigger LeetCode's own shortcuts
for (const t of ['keydown', 'keypress', 'keyup']) host.addEventListener(t, (e) => e.stopPropagation());
ask({ do: 'pomo' }).then((r) => { timer = r.ok || null; paint(); });
open(); setInterval(open, 1000); setInterval(() => timer && time(), 250);
