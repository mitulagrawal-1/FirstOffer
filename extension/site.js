/* On ResumeForge: hands the login, the Gemini key and the Pomodoro timer saved in this browser to the extension, takes back a timer paused or resumed on LeetCode, and tells the page when a problem was completed */
document.documentElement.dataset.rfExt = '1'; // the sheet page looks for this
let was, wasTimer;
function sync() {
  if (!chrome.runtime?.id) return clearInterval(every); // the extension was updated or removed; a reload brings in the new one
  const token = localStorage.getItem('rf_token'), email = localStorage.getItem('rf_email');
  let ai; try { ai = JSON.parse(localStorage.getItem('rf_ai_' + email)); } catch { /* none saved */ }
  // the same defaults as Shell.ai() in shell.js
  const login = token ? { token, ai: ai?.key ? { key: ai.key, model: ai.hint || 'gemini-2.5-flash' } : null } : null, now = JSON.stringify(login);
  if (now !== was) { was = now; chrome.runtime.sendMessage({ do: 'login', login }).catch(() => { was = undefined; }); }
  // where pomo.js keeps the timer: a lobby has its own
  const room = !!localStorage.getItem('rf_room:' + email), key = 'rf_pomo:' + email + (room ? ':room' : '');
  let t; try { t = token && JSON.parse(localStorage.getItem(key)); } catch { /* none saved */ }
  const timer = t?.total && (t.end || t.over || t.left < t.total) ? { mode: t.mode, total: t.total, left: t.left, end: t.end, over: t.over, room } : null, nowTimer = JSON.stringify(timer);
  if (nowTimer === wasTimer) return;
  wasTimer = nowTimer;
  chrome.runtime.sendMessage({ do: 'timer', timer }).then((r) => {
    // paused or resumed on LeetCode since: pomo.js reads the timer from here every moment, so writing it is enough
    if (!r?.ok || !token || room) return;
    const { mode, total, left, end, over } = r.ok;
    localStorage.setItem(key, JSON.stringify({ ...t, mode, total, left, end, over }));
    wasTimer = undefined; sync(); // tells the extension it has arrived
  }, () => { wasTimer = undefined; });
}
const every = setInterval(sync, 2000); // logging in or out, or starting the timer, does not reload the page
sync();
chrome.runtime.onMessage.addListener((m) => {
  if (m.rf === 'done') postMessage({ rf: 'done', slug: m.slug }, location.origin);
  if (m.rf === 'timer') sync();
});
