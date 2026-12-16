/* Every request to LeetCode goes through this file. LeetCode has no official API: these GraphQL queries are the ones its own site uses
   and can change without notice. When one does, the answer no longer fits the check beside its query, the raw answer is logged and
   the user is told LeetCode is unavailable. To repair it, look at the requests leetcode.com makes in the browser's network tab.
   shortcut: the request queue and cache are per process; move them to a shared store when the API runs on more than one instance */
const { LEETCODE_GRAPHQL_URL = 'https://leetcode.com/graphql', LEETCODE_OUTBOUND_RPS = 2 } = process.env;

const down = (m) => Object.assign(new Error(m), { code: 'LC_UNAVAILABLE' });
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
let next = 0;
const turn = () => { const now = Date.now(), at = Math.max(now, next); next = at + 1000 / LEETCODE_OUTBOUND_RPS; return wait(at - now); };

async function send(body, retry = true) {
  await turn();
  let r, text;
  try {
    r = await fetch(LEETCODE_GRAPHQL_URL, { method: 'POST', body, signal: AbortSignal.timeout(8000),
      headers: { 'content-type': 'application/json', referer: 'https://leetcode.com', 'user-agent': 'ResumeForge/1.0' } });
    text = await r.text();
  } catch (e) { r = { ok: false, status: e.name }; }
  if (r.ok) return text;
  if (retry && !(r.status < 500)) { await wait(500); return send(body, false); } // network errors and 5xx
  throw down(`LeetCode answered ${r.status}`);
}

/* field: the one field the query asks for; fits: whether its value has the expected shape (null is always allowed) */
async function ask(query, variables, field, fits) {
  const text = await send(JSON.stringify({ query, variables }));
  let d; try { d = JSON.parse(text); } catch { /* reported below */ }
  const v = d?.data?.[field], missing = d?.errors?.every((e) => /does not exist/i.test(e.message));
  if (v === undefined || (d.errors && !missing) || (v !== null && !fits(v))) {
    console.error('LeetCode changed its answer for', field, text.slice(0, 2048));
    throw down('LeetCode sent an answer in a new shape');
  }
  return v;
}

const str = (s) => typeof s === 'string';
/* the last 20 or so accepted submissions, newest first: [{ titleSlug, timestamp }], timestamp in unix seconds. Empty when the profile hides them */
const cache = new Map();
function recentAccepted(username) {
  const k = username.toLowerCase(), now = Date.now();
  for (const [key, c] of cache) if (now - c.at > 20e3) cache.delete(key);
  if (!cache.has(k)) {
    const list = ask(`query recentAc($username: String!, $limit: Int!) { recentAcSubmissionList(username: $username, limit: $limit) { titleSlug timestamp } }`,
      { username, limit: 20 }, 'recentAcSubmissionList', (v) => Array.isArray(v) && v.every((x) => str(x?.titleSlug) && Number(x.timestamp) > 0))
      .then((v) => (v || []).map((x) => ({ titleSlug: x.titleSlug, timestamp: Number(x.timestamp) })));
    cache.set(k, { at: now, list });
    list.catch(() => cache.delete(k));
  }
  return cache.get(k).list;
}
/* { username, about } as LeetCode spells it, or null when there is no such user. Not cached: people verify right after editing their profile */
const profile = async (username) => {
  const u = await ask(`query userProfile($username: String!) { matchedUser(username: $username) { username profile { aboutMe } } }`,
    { username }, 'matchedUser', (v) => str(v.username) && (v.profile?.aboutMe === null || str(v.profile?.aboutMe)));
  return u && { username: u.username, about: u.profile.aboutMe || '' };
};
/* { title, difficulty, isPaidOnly } or null; used by validate-slugs.js */
const question = (titleSlug) => ask(`query q($titleSlug: String!) { question(titleSlug: $titleSlug) { title difficulty isPaidOnly } }`,
  { titleSlug }, 'question', (v) => str(v.title) && str(v.difficulty) && typeof v.isPaidOnly === 'boolean');

module.exports = { recentAccepted, profile, question };
