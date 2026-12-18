/* Talks to the ResumeForge API for the other scripts, and keeps asking LeetCode (through the API) after a tab is closed.
   The worker is stopped whenever it is idle, so anything it must remember is in chrome.storage and anything it must do later is an alarm */
importScripts('timer.js');
const API = 'https://firstoffer.onrender.com', SITE = 'https://firstofferai.vercel.app';
// content scripts run inside web pages: keep the login and the Gemini key out of their reach
chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });

async function api(method, path, body) {
  const { login } = await chrome.storage.local.get('login');
  if (!login?.token) throw Object.assign(new Error('Log in to ResumeForge to use hints and track this problem'), { code: 'LOGIN' });
  const r = await fetch(API + '/api/' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }, body: body && JSON.stringify(body) })
    .catch(() => { throw Object.assign(new Error('Could not reach ResumeForge'), { code: 'OFFLINE' }); });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) throw Object.assign(new Error('Your ResumeForge login has expired. Log in again'), { code: 'LOGIN' });
  if (!r.ok) throw Object.assign(new Error(j.error || 'ResumeForge could not do that'), { code: j.code || (r.status >= 500 ? 'OFFLINE' : '') });
  return j;
}

/* tell every open sheet and LeetCode tab; tabs without our script in them do not answer */
async function tell(msg) {
  for (const t of await chrome.tabs.query({ url: [SITE + '/*', 'https://leetcode.com/*'] })) chrome.tabs.sendMessage(t.id, msg).catch(() => {});
}
/* LeetCode's list can lag behind the Accepted on screen, and our API holds on to an answer for 20 seconds: these are worth asking again */
const LATER = ['LC_NOT_SOLVED', 'LC_SOLVED_BEFORE_SESSION', 'LC_PROFILE_PRIVATE_OR_EMPTY', 'LC_UNAVAILABLE', 'COOLDOWN', 'OFFLINE'];
/* tries: how many more times to ask, half a minute apart, when it is not confirmed yet */
async function complete(id, tries) {
  try {
    const r = await api('POST', `practice/${id}/complete`);
    await tell({ rf: 'done', slug: r.slug, progress: r.progress });
    return r;
  } catch (e) {
    if (tries > 0 && LATER.includes(e.code)) { e.again = true; await chrome.alarms.create(`check ${id} ${tries - 1}`, { delayInMinutes: 0.5 }); }
    throw e;
  }
}
chrome.alarms.onAlarm.addListener((a) => {
  const [, id, tries] = a.name.split(' ');
  complete(id, +tries).catch((e) => e.again || tell({ rf: 'failed', id, error: e.message }));
});

/* which session each LeetCode tab is on, so closing the tab (or leaving the problem) checks it one last time */
const key = (tab) => 'tab' + tab;
async function leave(tab) {
  const k = key(tab), id = (await chrome.storage.session.get(k))[k];
  if (!id) return;
  await chrome.storage.session.remove(k);
  complete(id, 2).catch(() => {}); // usually just not solved yet: the session stays open
}
chrome.tabs.onRemoved.addListener(leave);

const DO = {
  async login({ login }) { await (login ? chrome.storage.local.set({ login }) : chrome.storage.local.remove('login')); },
  /* from ResumeForge. pending: paused or resumed on LeetCode and not yet written on ResumeForge, which is answered with that timer to write */
  async timer({ timer }) {
    const { timer: was, pending } = await chrome.storage.local.get(['timer', 'pending']);
    if (pending && timer && !timer.room && JSON.stringify(timer) !== JSON.stringify(was)) return was;
    await chrome.storage.local.set({ timer, pending: false }); await tell({ rf: 'timer', timer });
  },
  pomo: async () => (await chrome.storage.local.get('timer')).timer,
  /* from LeetCode; a lobby timer is shared through the API, so it is paused on ResumeForge only */
  async toggle() {
    const { timer } = await chrome.storage.local.get('timer'), f = face(timer, Date.now());
    if (!f?.left || f.room) return timer;
    const next = flip(timer, Date.now());
    await chrome.storage.local.set({ timer: next, pending: true }); await tell({ rf: 'timer', timer: next });
    return next;
  },
  async start({ slug }, tab) {
    const s = await api('POST', 'practice', { slug }), k = key(tab);
    if ((await chrome.storage.session.get(k))[k] !== s.id) await leave(tab); // another problem was open in this tab
    if (!s.done) await chrome.storage.session.set({ [key(tab)]: s.id });
    return s;
  },
  leave: (m, tab) => leave(tab),
  async complete({ id, tries }, tab) {
    const r = await complete(id, tries);
    await chrome.storage.session.remove(key(tab));
    return r;
  },
  async hint({ id, code, statement, note }) {
    const { login } = await chrome.storage.local.get('login');
    if (!login?.ai) throw new Error('Hints use your own Gemini key. Add it under AI settings in ResumeForge, then try again');
    return api('POST', `ai/practice/${id}/hint`, { ...login.ai, code, statement, note });
  },
};
chrome.runtime.onMessage.addListener((m, from, reply) => {
  const site = from.url?.startsWith(SITE + '/');
  if (from.id !== chrome.runtime.id || !Object.hasOwn(DO, m.do) || ['login', 'timer'].includes(m.do) !== site) return;
  DO[m.do](m, from.tab.id).then((ok) => reply({ ok }), (e) => reply({ error: e.message, code: e.code, again: e.again }));
  return true; // the answer comes later
});
chrome.action.onClicked.addListener(() => chrome.tabs.create({ url: SITE + '/sheet.html' }));
