/* On ResumeForge: hands the login and the Gemini key saved in this browser to the extension, and tells the page when a problem was completed */
document.documentElement.dataset.rfExt = '1'; // the sheet page looks for this
let was;
function sync() {
  if (!chrome.runtime?.id) return clearInterval(timer); // the extension was updated or removed; a reload brings in the new one
  const token = localStorage.getItem('rf_token'), email = localStorage.getItem('rf_email');
  let ai; try { ai = JSON.parse(localStorage.getItem('rf_ai_' + email)); } catch { /* none saved */ }
  // the same defaults as Shell.ai() in shell.js
  const login = token ? { token, ai: ai?.key ? { key: ai.key, model: ai.hint || 'gemini-2.5-flash' } : null } : null, now = JSON.stringify(login);
  if (now !== was) { was = now; chrome.runtime.sendMessage({ do: 'login', login }).catch(() => { was = undefined; }); }
}
const timer = setInterval(sync, 2000); // logging in or out does not reload the page
sync();
chrome.runtime.onMessage.addListener((m) => { if (m.rf === 'done') postMessage({ rf: 'done', slug: m.slug }, location.origin); });
