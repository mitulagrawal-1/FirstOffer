const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { Pool, types } = require('pg');
const { randomUUID } = require('crypto');
const fs = require('fs'), path = require('path');
const rooms = require('./rooms');
const leetcode = require('./leetcode');
const practice = require('./practice');
const profile = require('./profile');
const sheets = require('./sheets');
const study = require('./study');
types.setTypeParser(20, Number); // BIGINT -> number

const { PORT = 3000, JWT_SECRET, DATABASE_URL, FRONTEND_URL = '',
  DATABASE_SSL = 'true', ALLOW_PRIOR_SOLVES = 'false' } = process.env;
const [MAX_HINTS, HINT_RATE, GRACE, CODE_TTL] = [['MAX_HINTS_PER_SESSION', 3], ['HINT_RATE_LIMIT_PER_10MIN', 10], ['VERIFY_GRACE_SECONDS', 120], ['VERIFICATION_CODE_TTL_MIN', 30]]
  .map(([k, n]) => Number(process.env[k] || n));
if (!JWT_SECRET || !DATABASE_URL) { console.error('JWT_SECRET and DATABASE_URL are required.'); process.exit(1); }

const pool = new Pool({ connectionString: DATABASE_URL, ssl: DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false } });
const origins = FRONTEND_URL.split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);

const app = express();
app.set('trust proxy', 1); // Render sits behind a proxy
app.use(cors({ origin: (o, cb) => cb(null, !o || origins.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(o)) }));
const json1mb = express.json({ limit: '1mb' }); // /api/ai routes parse their own bodies
app.use((req, res, next) => (req.path.startsWith('/api/ai') ? next() : json1mb(req, res, next)));

const ah = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 40 });
const aiLimit = rateLimit({ windowMs: 60 * 1000, max: 15 });
const sign = (id, email) => jwt.sign({ uid: id, email }, JWT_SECRET, { expiresIn: '30d' });
// Everyone starts again from here: accounts made before this moment are deleted at startup and their logins stop working
const RESET = 1797451835000;
/* a valid token for an account that still exists, issued after its last password change (one key lookup per request).
   A database error is a 500, not a logout */
const expired = (res) => res.status(401).json({ error: 'Session expired, please log in again' });
const requireAuth = (req, res, next) => {
  let t;
  try { t = jwt.verify((req.headers.authorization || '').slice(7), JWT_SECRET) } catch { return expired(res) }
  if (t.iat * 1000 < RESET) return expired(res);
  pool.query('SELECT tokens_after FROM users WHERE id=$1', [t.uid]).then(({ rows }) => {
    if (!rows.length || profile.stale(t.iat, rows[0].tokens_after)) return expired(res);
    req.uid = t.uid; next();
  }, next);
};
const validCreds = (e, p) => typeof e === 'string' && /^\S+@\S+\.\S+$/.test(e) && typeof p === 'string' && p.length >= 8;

app.get('/health', (req, res) => res.json({ ok: true }));

app.post('/api/auth/register', authLimit, ah(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase(), password = req.body.password;
  if (!validCreds(email, password)) return res.status(400).json({ error: 'Enter a valid email and a password of 8+ characters' });
  const { ok: me, error } = profile.read(req.body);
  if (error) return res.status(400).json({ error });
  if ((await pool.query('SELECT 1 FROM users WHERE email=$1', [email])).rowCount) return res.status(409).json({ error: 'Email already registered' });
  const { rows } = await pool.query('INSERT INTO users(email,hash,created,name,dob,goal) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',
    [email, await bcrypt.hash(password, 10), Date.now(), me.name, me.dob, me.goal]);
  res.json({ token: sign(rows[0].id, email), email, name: me.name });
}));

app.post('/api/auth/login', authLimit, ah(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const { rows } = await pool.query('SELECT * FROM users WHERE email=$1', [email]);
  const u = rows[0];
  if (!u || !(await bcrypt.compare(String(req.body.password || ''), u.hash))) return res.status(401).json({ error: 'Wrong email or password' });
  res.json({ token: sign(u.id, u.email), email: u.email, name: u.name });
}));

/* the user's own details, edited on settings.html */
app.get('/api/me', requireAuth, ah(async (req, res) => {
  const { rows } = await pool.query('SELECT name, dob::text, goal FROM users WHERE id=$1', [req.uid]);
  rows.length ? res.json(rows[0]) : res.status(401).json({ error: 'Session expired, please log in again' });
}));

/* the CAT plan's ticks (the activity rows Friends reads) and rest-day changes, so they follow the account to any browser */
app.get('/api/me/cat', requireAuth, ah(async (req, res) => {
  const [t, u, b] = await Promise.all([pool.query("SELECT item, at FROM activity WHERE user_id=$1 AND kind='cat'", [req.uid]),
    pool.query('SELECT cat_rest, cat_track FROM users WHERE id=$1', [req.uid]),
    pool.query("SELECT topic, count(*)::int AS n, string_agg(json->>'dif', '' ORDER BY n) AS dif FROM cat_bank GROUP BY topic")]); // how many questions or sets each topic has, and their difficulty, a letter each: 'EMH…'
  res.json({ done: Object.fromEntries(t.rows.map(r => [r.item, Number(r.at)])), rest: u.rows[0]?.cat_rest || {}, track: u.rows[0]?.cat_track || { topics: {}, mocks: [] }, bank: Object.fromEntries(b.rows.map(r => [r.topic, r.n])), dif: Object.fromEntries(b.rows.map(r => [r.topic, r.dif])) });
}));

app.put('/api/me/cat', requireAuth, ah(async (req, res) => {
  const s = profile.catState(req.body);
  if (!s) return res.status(400).json({ error: 'Bad request' });
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    if (s.rest) await db.query('UPDATE users SET cat_rest=$2 WHERE id=$1', [req.uid, JSON.stringify(s.rest)]);
    // shortcut: the whole tracker is replaced, so two tabs editing at once keep only the last save; add per-mock rows if that bites
    if (s.track) await db.query('UPDATE users SET cat_track=$2 WHERE id=$1', [req.uid, JSON.stringify(s.track)]);
    if (s.ticks.length) await db.query(`INSERT INTO activity(user_id,kind,item,at) SELECT $1,'cat',i,a FROM unnest($2::text[],$3::bigint[]) AS x(i,a)
      ON CONFLICT DO NOTHING`, [req.uid, s.ticks.map(x => x[0]), s.ticks.map(x => x[1])]);
    await db.query('COMMIT');
  } catch (e) { await db.query('ROLLBACK').catch(() => { }); throw e } finally { db.release() }
  res.json({ ok: true });
}));

/* change password: every other login (other browsers, the extension) stops working; this browser gets a fresh token */
const meLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, keyGenerator: (req) => String(req.uid), message: { error: 'Too many tries, wait a few minutes' } });
const passwordOk = async (uid, password) => {
  const { rows } = await pool.query('SELECT hash, email FROM users WHERE id=$1', [uid]);
  return rows[0] && await bcrypt.compare(String(password || ''), rows[0].hash) ? rows[0] : null;
};
app.put('/api/me/password', requireAuth, meLimit, ah(async (req, res) => {
  const { current, next } = req.body;
  if (typeof next !== 'string' || next.length < 8) return res.status(400).json({ error: 'The new password needs at least 8 characters' });
  const u = await passwordOk(req.uid, current);
  if (!u) return res.status(403).json({ error: 'Your current password is wrong' });
  const now = Math.floor(Date.now() / 1000) * 1000; // whole seconds, like a token's issue time, so the fresh token counts
  await pool.query('UPDATE users SET hash=$2, tokens_after=$3 WHERE id=$1', [req.uid, await bcrypt.hash(next, 10), now]);
  res.json({ token: sign(req.uid, u.email) });
}));

/* delete the account and everything in it (the tables cascade), and take the user out of any lobby */
app.delete('/api/me', requireAuth, meLimit, ah(async (req, res) => {
  if (!await passwordOk(req.uid, req.body.password)) return res.status(403).json({ error: 'Your password is wrong' });
  await pool.query('DELETE FROM users WHERE id=$1', [req.uid]);
  rooms.forget(req.uid);
  res.json({ ok: true });
}));

app.put('/api/me', requireAuth, ah(async (req, res) => {
  const { ok: me, error } = profile.read(req.body);
  if (error) return res.status(400).json({ error });
  await pool.query('UPDATE users SET name=$2, dob=$3, goal=$4 WHERE id=$1', [req.uid, me.name, me.dob, me.goal]);
  res.json(me);
}));

app.get('/api/resumes', requireAuth, ah(async (req, res) => {
  const { rows } = await pool.query('SELECT id,title,json,updated FROM resumes WHERE user_id=$1 ORDER BY updated DESC', [req.uid]);
  res.json(rows);
}));

app.put('/api/resumes/:id', requireAuth, ah(async (req, res) => {
  const { title, json } = req.body;
  if (typeof json !== 'string' || !/^[\w-]{1,40}$/.test(req.params.id)) return res.status(400).json({ error: 'Bad request' });
  const updated = Date.now();
  await pool.query(`INSERT INTO resumes(id,user_id,title,json,updated) VALUES($1,$2,$3,$4,$5)
    ON CONFLICT(id,user_id) DO UPDATE SET title=EXCLUDED.title, json=EXCLUDED.json, updated=EXCLUDED.updated`,
    [req.params.id, req.uid, String(title || 'Untitled').slice(0, 120), json, updated]);
  res.json({ ok: true, updated });
}));

/* What each person finished, for the Friends page: one row per solved problem, ticked CAT task or focus session */
const finished = (uid, kind, item, at, db = pool) => db.query(`INSERT INTO activity(user_id,kind,item,at) VALUES($1,$2,$3,$4)
  ON CONFLICT(user_id,kind,item) DO UPDATE SET at=EXCLUDED.at`, [uid, kind, item, Math.min(at, Date.now())]);
const unfinished = (uid, kind, item) => pool.query('DELETE FROM activity WHERE user_id=$1 AND kind=$2 AND item=$3', [uid, kind, item]);
const CAT_ID = profile.CAT_ID; // date and title

/* what the user solved, newest first, for Home and the resume line. The rows Friends reads, so every page agrees */
app.get('/api/solved', requireAuth, ah(async (req, res) => {
  const { rows } = await pool.query(`SELECT p.slug, p.title, p.difficulty, p.topic, l.at FROM activity l JOIN problems p ON p.slug=l.item
    WHERE l.user_id=$1 AND l.kind='dsa' ORDER BY l.at DESC`, [req.uid]);
  res.json(rows);
}));

/* CAT tracker AI content: one row per task (id: date and title) with its resources and chat, read when the task is opened. Older rows also hold a quiz and its scores */
app.get('/api/cat/:id', requireAuth, ah(async (req, res) => {
  const { rows } = await pool.query('SELECT json FROM cat_ai WHERE user_id=$1 AND id=$2', [req.uid, req.params.id]);
  res.json(rows[0]?.json || {});
}));

app.put('/api/cat/:id', requireAuth, ah(async (req, res) => {
  const { data } = req.body;
  const json = data && typeof data === 'object' && !Array.isArray(data) ? JSON.stringify(data).replace(/\\u0000/g, '') : '';
  if (!json || json.length > 300000 || !CAT_ID.test(req.params.id)) return res.status(400).json({ error: 'Bad request' });
  await pool.query(`INSERT INTO cat_ai(user_id,id,json,updated) VALUES($1,$2,$3,$4)
    ON CONFLICT(user_id,id) DO UPDATE SET json=EXCLUDED.json, updated=EXCLUDED.updated`, [req.uid, req.params.id, json, Date.now()]);
  res.json({ ok: true });
}));

/* The question bank of the Questions tab, the same for everyone; no AI key needed. Read only when someone presses Start:
   k random entries (a question, or a set with its questions), those in skip (seen before) only when nothing else is left */
app.get('/api/cat-questions/:topic', requireAuth, ah(async (req, res) => {
  const k = Math.min(5, Math.max(1, parseInt(req.query.k, 10) || 1));
  const skip = String(req.query.skip || '').split(',').filter((x) => /^\d{1,4}$/.test(x)).slice(0, 200).map(Number);
  const { rows } = /^\d{1,4}$/.test(req.query.n) ? await pool.query('SELECT n, json FROM cat_bank WHERE topic=$1 AND n=$2', [req.params.topic, +req.query.n]) // one to come back to, or a set picked from the list
    : await pool.query(`SELECT n, json FROM cat_bank WHERE topic=$1 ORDER BY (n = ANY($2::int[])), random() LIMIT $3`, [req.params.topic, skip, k]);
  if (!rows.length) return res.status(404).json({ error: 'No ready questions for this topic yet' });
  res.json(rows.map((r) => ({ n: r.n, ...r.json })));
}));

/* Study folders: documents (as text chunks with embeddings) and the notes and question sets made from them */
const folderOf = async (id, uid) => /^\d{1,9}$/.test(id) ? (await pool.query('SELECT id, name FROM study_folders WHERE id=$1 AND user_id=$2', [id, uid])).rows[0] : undefined;
const noFolder = (res) => res.status(404).json({ error: 'Folder not found' });
// $1 and every folder under it; parents are only set at creation, so there are no cycles
const TREE = 'WITH RECURSIVE t(id) AS (SELECT $1::int UNION ALL SELECT f.id FROM study_folders f JOIN t ON f.parent=t.id)';
app.get('/api/study', requireAuth, ah(async (req, res) => {
  const { rows } = await pool.query(`SELECT f.id, f.name, f.parent, (SELECT count(*)::int FROM study_docs d WHERE d.folder_id=f.id) AS docs,
    (SELECT count(*)::int FROM study_items i WHERE i.folder_id=f.id) AS items FROM study_folders f WHERE f.user_id=$1 ORDER BY f.created DESC`, [req.uid]);
  res.json(rows);
}));
app.post('/api/study', requireAuth, ah(async (req, res) => {
  const name = typeof req.body.name == 'string' ? req.body.name.trim() : '';
  if (!name || name.length > 100) return res.status(400).json({ error: 'Give the folder a name (up to 100 characters)' });
  const parent = req.body.parent == null ? null : await folderOf(String(req.body.parent), req.uid);
  if (parent === undefined) return noFolder(res);
  const { rows } = await pool.query('INSERT INTO study_folders(user_id, name, parent, created) VALUES($1,$2,$3,$4) RETURNING id, name, parent',
    [req.uid, name, parent?.id ?? null, Date.now()]);
  res.json(rows[0]);
}));
// rename ({name}) and move ({parent}: a folder id, or null for the top level)
app.patch('/api/study/:id', requireAuth, ah(async (req, res) => {
  const f = await folderOf(req.params.id, req.uid);
  if (!f) return noFolder(res);
  const { name, parent } = req.body;
  if (name !== undefined) {
    const n = typeof name == 'string' ? name.trim() : '';
    if (!n || n.length > 100) return res.status(400).json({ error: 'Give the folder a name (up to 100 characters)' });
    await pool.query('UPDATE study_folders SET name=$1 WHERE id=$2', [n, f.id]);
  }
  if (parent !== undefined) {
    const p = parent === null ? null : await folderOf(String(parent), req.uid);
    if (p === undefined) return noFolder(res);
    // shortcut: two moves at the same moment could still make a loop; fine for one person's folders, lock the user's rows if that changes
    if (p && (await pool.query(`${TREE} SELECT 1 FROM t WHERE id=$2`, [f.id, p.id])).rowCount)
      return res.status(400).json({ error: 'A folder cannot go inside itself or one of its subfolders' });
    await pool.query('UPDATE study_folders SET parent=$1 WHERE id=$2', [p?.id ?? null, f.id]);
  }
  res.json({ ok: true });
}));
app.delete('/api/study/:id', requireAuth, ah(async (req, res) => {
  if (!(await folderOf(req.params.id, req.uid))) return noFolder(res);
  await pool.query('DELETE FROM study_folders WHERE id=$1', [req.params.id]);
  res.json({ ok: true });
}));
app.get('/api/study/:id', requireAuth, ah(async (req, res) => {
  const f = await folderOf(req.params.id, req.uid);
  if (!f) return noFolder(res);
  // documents of this folder and its subfolders, which Make uses too
  const docs = (await pool.query(`${TREE} SELECT d.id, d.name, d.total, d.folder_id AS folder, (SELECT count(*)::int FROM study_chunks c WHERE c.doc_id=d.id) AS done
    FROM study_docs d JOIN t ON t.id=d.folder_id ORDER BY d.created`, [f.id])).rows;
  const items = (await pool.query('SELECT id, kind, json, created FROM study_items WHERE folder_id=$1 ORDER BY created DESC', [f.id])).rows;
  res.json({ ...f, docs, items });
}));
app.delete('/api/study/:id/docs/:doc', requireAuth, ah(async (req, res) => {
  if (!(await folderOf(req.params.id, req.uid))) return noFolder(res);
  await pool.query(`${TREE} DELETE FROM study_docs WHERE id=$2 AND folder_id IN (SELECT id FROM t)`, [req.params.id, req.params.doc]);
  res.json({ ok: true });
}));
app.delete('/api/study/:id/items/:item', requireAuth, ah(async (req, res) => {
  if (!(await folderOf(req.params.id, req.uid)) || !/^\d{1,9}$/.test(req.params.item)) return noFolder(res);
  await pool.query('DELETE FROM study_items WHERE id=$1 AND folder_id=$2', [req.params.item, req.params.id]);
  res.json({ ok: true });
}));

app.delete('/api/resumes/:id', requireAuth, ah(async (req, res) => {
  await pool.query('DELETE FROM resumes WHERE id=$1 AND user_id=$2', [req.params.id, req.uid]);
  res.json({ ok: true });
}));

/* Pomodoro lobbies (rooms.js). Members poll the room every few seconds, which also shows them as present */
const roomLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, keyGenerator: (req) => String(req.uid), message: { error: 'Too many lobbies opened or joined, try again in a few minutes' } });
const noRoom = (res) => res.status(404).json({ error: 'No lobby with that code' });

app.post('/api/rooms', requireAuth, roomLimit, (req, res) => {
  const r = rooms.create(req.uid, req.body.name, req.body.timer, Date.now());
  r ? res.json(r) : res.status(400).json({ error: 'Bad request' });
});

app.post('/api/rooms/:code/join', requireAuth, roomLimit, (req, res) => {
  const r = rooms.join(req.params.code.toUpperCase(), req.uid, req.body.name, Date.now());
  if (r === 'full') return res.status(403).json({ error: 'That lobby is full' });
  r ? res.json(r) : noRoom(res);
});

app.get('/api/rooms/:code', requireAuth, (req, res) => {
  const r = rooms.view(req.params.code, req.uid, Date.now());
  r ? res.json(r) : noRoom(res);
});

app.put('/api/rooms/:code', requireAuth, (req, res) => {
  const r = rooms.change(req.params.code, req.uid, req.body.v, req.body.timer, Date.now());
  if (r === 'bad') return res.status(400).json({ error: 'Bad request' });
  r ? res.status(r.ok ? 200 : 409).json(r.room) : noRoom(res);
});

app.delete('/api/rooms/:code', requireAuth, (req, res) => {
  rooms.leave(req.params.code, req.uid);
  res.json({ ok: true });
});

/* Friends. A row in friends is a request from a to b until b accepts it (ok). Only accepted friends see each other's day */
const friendLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, keyGenerator: (req) => String(req.uid), message: { error: 'Too many friend requests, try again in a few minutes' } });
const isId = (n) => Number.isInteger(n) && n > 0 && n < 2 ** 31;
app.param('friend', (req, res, next, v) => { req.friend = Number(v); isId(req.friend) ? next() : res.status(400).json({ error: 'Bad request' }); });

/* since: the start of the reader's day. Capped, so nobody can page through a friend's history */
app.get('/api/friends', requireAuth, ah(async (req, res) => {
  const now = Date.now(), since = Math.max(Number(req.query.since) || 0, now - 26 * 36e5);
  const { rows } = await pool.query(`SELECT u.id, u.email, CASE WHEN f.ok THEN u.name END AS name, f.ok, f.a=$1 AS mine FROM friends f JOIN users u ON u.id = CASE WHEN f.a=$1 THEN f.b ELSE f.a END
    WHERE f.a=$1 OR f.b=$1 ORDER BY u.email`, [req.uid]);
  const done = await pool.query(`SELECT l.user_id AS uid, l.kind, COALESCE(p.title, l.item) AS title, l.at FROM activity l
    LEFT JOIN problems p ON l.kind='dsa' AND p.slug=l.item WHERE l.user_id = ANY($1::int[]) AND l.at >= $2 ORDER BY l.at DESC`,
    [[req.uid, ...rows.filter((f) => f.ok).map((f) => f.id)], Math.floor(since)]);
  res.json({ me: req.uid, friends: rows.map((f) => ({ ...f, lobby: f.ok ? rooms.between(req.uid, f.id, now) : null })), done: done.rows });
}));

app.post('/api/friends', requireAuth, friendLimit, ah(async (req, res) => {
  const { rows } = await pool.query('SELECT id FROM users WHERE email=$1', [String(req.body.email || '').trim().toLowerCase()]);
  if (!rows.length) return res.status(404).json({ error: 'No account with that email' });
  if (rows[0].id === req.uid) return res.status(400).json({ error: 'That is your own email' });
  // one row per pair: asking someone who already asked you accepts their request
  await pool.query(`INSERT INTO friends(a,b) VALUES($1,$2) ON CONFLICT (LEAST(a,b), GREATEST(a,b)) DO UPDATE SET ok=TRUE WHERE friends.a=EXCLUDED.b`, [req.uid, rows[0].id]);
  res.json({ ok: true });
}));

app.put('/api/friends/:friend', requireAuth, ah(async (req, res) => {
  const { rowCount } = await pool.query('UPDATE friends SET ok=TRUE WHERE a=$1 AND b=$2', [req.friend, req.uid]);
  rowCount ? res.json({ ok: true }) : res.status(404).json({ error: 'That request was withdrawn' });
}));

/* decline, withdraw or unfriend */
app.delete('/api/friends/:friend', requireAuth, ah(async (req, res) => {
  await pool.query('DELETE FROM friends WHERE (a=$1 AND b=$2) OR (a=$2 AND b=$1)', [req.friend, req.uid]);
  res.json({ ok: true });
}));

app.post('/api/rooms/:code/invite', requireAuth, ah(async (req, res) => {
  const to = req.body.id;
  if (!isId(to) || !(await pool.query('SELECT 1 FROM friends WHERE ok AND ((a=$1 AND b=$2) OR (a=$2 AND b=$1))', [req.uid, to])).rowCount) return res.status(403).json({ error: 'You can only invite friends' });
  rooms.invite(req.params.code, req.uid, to, Date.now()) ? res.json({ ok: true }) : noRoom(res);
}));

/* CAT ticks and focus sessions live in the browser, which reports them here. Solved problems are recorded when LeetCode confirms them, below */
app.post('/api/activity', requireAuth, ah(async (req, res) => {
  const { kind, item, at } = req.body;
  if (typeof item !== 'string' || !Number.isSafeInteger(at) || !(kind === 'cat' ? CAT_ID.test(item) : kind === 'focus' && /^\d{1,12}$/.test(item))) return res.status(400).json({ error: 'Bad request' });
  await finished(req.uid, kind, item, at);
  res.json({ ok: true });
}));

app.delete('/api/activity', requireAuth, ah(async (req, res) => {
  await unfinished(req.uid, 'cat', String(req.body.item));
  res.json({ ok: true });
}));

/* LeetCode practice (sheet.html). The sheets are in sheets.js, their questions in the problems table. Progress is per problem, so one solved problem
   counts in every sheet it is in. A problem is complete only when LeetCode shows an accepted submission made during
   a practice session, so nothing here takes the browser's word for it. Errors carry a code, which the page uses to choose what to offer next */
const fail = (res, status, code, error) => res.status(status).json({ error, code });
const lcLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, keyGenerator: (req) => String(req.uid), message: { error: 'Too many tries, wait a few minutes', code: 'RATE_LIMIT' } });
const SESSION = 6 * 36e5; // pressing Solve again within this time goes on with the same session
const account = async (uid) => (await pool.query('SELECT * FROM leetcode_accounts WHERE user_id=$1', [uid])).rows[0];
const sessionOf = async (id, uid) => (await pool.query(`SELECT s.*, p.title, p.difficulty, p.topic, EXISTS(SELECT 1 FROM completions c WHERE c.user_id=s.user_id AND c.slug=s.slug) AS done
  FROM practice_sessions s JOIN problems p ON p.slug=s.slug
  WHERE s.id=$1 AND s.user_id=$2`, [id, uid])).rows[0];
const sessionView = (s) => s && { id: s.id, slug: s.slug, title: s.title, difficulty: s.difficulty, started: s.started, done: !!s.done, hints: s.hints, maxHints: MAX_HINTS };
const noSession = (res) => fail(res, 404, 'SESSION_OVER', 'This practice session has ended. Press Solve to start a new one');
const tx = async (fn) => {
  const db = await pool.connect();
  try { await db.query('BEGIN'); const r = await fn(db); await db.query('COMMIT'); return r; }
  catch (e) { await db.query('ROLLBACK').catch(() => {}); throw e; }
  finally { db.release(); }
};

const solved = async (uid) => new Set((await pool.query("SELECT item FROM activity WHERE user_id=$1 AND kind='dsa'", [uid])).rows.map((r) => r.item));
const followed = async (uid) => sheets.find((await pool.query('SELECT sheet FROM users WHERE id=$1', [uid])).rows[0]?.sheet);
/* what both sheet pages show around their list */
const desk = async (uid) => {
  const [a, f, s] = await Promise.all([account(uid), followed(uid),
    pool.query(`SELECT s.*, p.title, p.difficulty FROM practice_sessions s JOIN problems p ON p.slug=s.slug
      WHERE s.user_id=$1 AND s.status='active' AND s.started>$2 AND NOT EXISTS (SELECT 1 FROM completions c WHERE c.user_id=$1 AND c.slug=s.slug) ORDER BY s.started DESC LIMIT 1`, [uid, Date.now() - SESSION])]);
  return { account: a ? { username: a.username, verified: a.verified, code: a.code, expires: a.expires } : null, followed: f?.id || null, active: sessionView(s.rows[0]) || null };
};

app.get('/api/sheet', requireAuth, ah(async (req, res) => {
  const [d, done] = await Promise.all([desk(req.uid), solved(req.uid)]);
  res.json({ ...d, sheets: sheets.SHEETS.map((s) => ({ id: s.id, name: s.name, kind: s.kind, about: s.about, ...sheets.progress(s, done) })) });
}));

/* one sheet with its questions; 'mine' is the one the user follows, null when there is none */
app.get('/api/sheet/:id', requireAuth, ah(async (req, res) => {
  const d = await desk(req.uid), s = sheets.find(req.params.id === 'mine' ? d.followed : req.params.id);
  if (!s && req.params.id !== 'mine') return fail(res, 404, 'NO_SHEET', 'There is no such sheet');
  if (!s) return res.json({ ...d, sheet: null, questions: [] });
  const { rows } = await pool.query(`SELECT p.slug, p.num, p.title, p.difficulty, l.at AS done, c.hints FROM problems p
    LEFT JOIN activity l ON l.kind='dsa' AND l.item=p.slug AND l.user_id=$1
    LEFT JOIN completions c ON c.slug=p.slug AND c.user_id=$1 WHERE p.slug = ANY($2)`, [req.uid, sheets.slugs(s)]);
  const by = new Map(rows.map((p) => [p.slug, p]));
  res.json({ ...d, sheet: { id: s.id, name: s.name, about: s.about }, questions: s.groups.flatMap(([group, a]) => a.filter((x) => by.has(x)).map((x) => ({ ...by.get(x), group }))) });
}));

/* follow a sheet, or none with id null */
app.put('/api/sheet', requireAuth, ah(async (req, res) => {
  const id = req.body.id ?? null;
  if (id !== null && !sheets.find(id)) return fail(res, 404, 'NO_SHEET', 'There is no such sheet');
  await pool.query('UPDATE users SET sheet=$2 WHERE id=$1', [req.uid, id]);
  res.json({ followed: id });
}));

/* linking: the user puts a code in their LeetCode profile, which only the owner of the account can do */
const taken = (res) => fail(res, 409, 'LC_USERNAME_TAKEN', 'Another ResumeForge account has already linked that LeetCode username');
app.post('/api/leetcode', requireAuth, lcLimit, ah(async (req, res) => {
  const name = practice.username(req.body.username);
  if (!name) return fail(res, 400, 'BAD_USERNAME', 'Enter a LeetCode username or a link to your profile');
  const u = await leetcode.profile(name);
  if (!u) return fail(res, 404, 'LC_USER_NOT_FOUND', `LeetCode has no user called ${name}`);
  if ((await pool.query('SELECT 1 FROM leetcode_accounts WHERE verified AND lower(username)=lower($1) AND user_id<>$2', [u.username, req.uid])).rowCount) return taken(res);
  const code = practice.newCode(), expires = Date.now() + CODE_TTL * 6e4;
  await pool.query(`INSERT INTO leetcode_accounts(user_id,username,code,expires) VALUES($1,$2,$3,$4)
    ON CONFLICT(user_id) DO UPDATE SET username=EXCLUDED.username, verified=FALSE, code=EXCLUDED.code, expires=EXCLUDED.expires`, [req.uid, u.username, code, expires]);
  res.json({ username: u.username, verified: false, code, expires });
}));

app.post('/api/leetcode/verify', requireAuth, lcLimit, ah(async (req, res) => {
  const a = await account(req.uid);
  if (a?.verified) return res.json({ username: a.username, verified: true });
  if (!a) return fail(res, 404, 'LC_NOT_LINKED', 'Enter your LeetCode username first');
  if (a.expires < Date.now()) return fail(res, 410, 'LC_CODE_EXPIRED', 'That code has expired. Get a new one');
  const u = await leetcode.profile(a.username);
  if (!u?.about.toLowerCase().includes(a.code)) return fail(res, 400, 'LC_CODE_NOT_FOUND', 'The code is not in your LeetCode summary yet. Save your profile, wait about 30 seconds and try again');
  try {
    await pool.query('UPDATE leetcode_accounts SET verified=TRUE, code=NULL, expires=NULL WHERE user_id=$1 AND code=$2', [req.uid, a.code]);
  } catch (e) { if (e.code === '23505') return taken(res); throw e; } // someone else verified it in the meantime
  res.json({ username: a.username, verified: true });
}));

app.delete('/api/leetcode', requireAuth, ah(async (req, res) => {
  await pool.query('DELETE FROM leetcode_accounts WHERE user_id=$1', [req.uid]);
  res.json({ ok: true });
}));

const notLinked = (res) => fail(res, 403, 'LC_NOT_LINKED', 'Link your LeetCode account first');
app.post('/api/practice', requireAuth, ah(async (req, res) => {
  const slug = String(req.body.slug), now = Date.now();
  if (!(await account(req.uid))?.verified) return notLinked(res);
  if (!(await pool.query('SELECT 1 FROM problems WHERE slug=$1 AND premium IS NOT TRUE', [slug])).rowCount) return fail(res, 404, 'NOT_IN_SHEET', 'This problem is not in any sheet');
  await pool.query("UPDATE practice_sessions SET status='abandoned', ended=$3 WHERE user_id=$1 AND slug=$2 AND status='active' AND started<=$4", [req.uid, slug, now, now - SESSION]);
  let id = (await pool.query("SELECT id FROM practice_sessions WHERE user_id=$1 AND slug=$2 AND status='active' ORDER BY started DESC", [req.uid, slug])).rows[0]?.id;
  if (!id) await pool.query('INSERT INTO practice_sessions(id,user_id,slug,started) VALUES($1,$2,$3,$4)', [id = randomUUID(), req.uid, slug, now]);
  res.json(sessionView(await sessionOf(id, req.uid)));
}));

app.delete('/api/practice/:id', requireAuth, ah(async (req, res) => {
  // every open session of that problem: the sheet and the extension can each have opened one at the same moment
  await pool.query(`UPDATE practice_sessions SET status='abandoned', ended=$3 WHERE user_id=$2 AND status='active'
    AND slug=(SELECT slug FROM practice_sessions WHERE id=$1 AND user_id=$2)`, [req.params.id, req.uid, Date.now()]);
  res.json({ ok: true });
}));

const WHY = {
  LC_NOT_SOLVED: (s, u) => `No accepted submission for ${s.title} among the last 20 on ${u}. The result must say Accepted after Submit, not only after Run. If you solved many others since, submit it again`,
  LC_SOLVED_BEFORE_SESSION: () => 'You solved this before starting this session. Submit it again now to count it',
  LC_PROFILE_PRIVATE_OR_EMPTY: (s, u) => `LeetCode shows no recent submissions for ${u}. If you have submitted, make recent submissions visible in your LeetCode privacy settings`,
};
app.post('/api/practice/:id/complete', requireAuth, ah(async (req, res) => {
  const s = await sessionOf(req.params.id, req.uid), now = Date.now();
  if (!s) return noSession(res);
  // counted in the sheet they follow; without one, over every problem
  const reply = async (extra) => {
    const [f, done] = await Promise.all([followed(req.uid), solved(req.uid)]);
    res.json({ ...extra, slug: s.slug, progress: f ? sheets.progress(f, done) : { completed: done.size, total: require('./problems.json').length } });
  };
  if ((await pool.query('SELECT 1 FROM completions WHERE user_id=$1 AND slug=$2', [req.uid, s.slug])).rowCount) {
    await pool.query("UPDATE practice_sessions SET status='completed', ended=$2 WHERE id=$1 AND status='active'", [s.id, now]);
    return reply({ alreadyCompleted: true });
  }
  if (s.status !== 'active') return noSession(res);
  const a = await account(req.uid);
  if (!a?.verified) return notLinked(res);
  if (!(await pool.query('UPDATE practice_sessions SET checked=$2 WHERE id=$1 AND checked<=$3', [s.id, now, now - 10e3])).rowCount) return fail(res, 429, 'COOLDOWN', 'Wait 10 seconds between checks');
  const { ts, code } = practice.check(await leetcode.recentAccepted(a.username), s.slug, s.started, { grace: GRACE, prior: ALLOW_PRIOR_SOLVES === 'true' });
  if (code) return fail(res, 422, code, WHY[code](s, a.username));
  await tx(async (db) => {
    const { rowCount } = await db.query(`INSERT INTO completions(user_id,slug,session_id,lc_ts,hints,at)
      SELECT user_id, slug, id, $2, jsonb_array_length(hints), $3 FROM practice_sessions WHERE id=$1 ON CONFLICT DO NOTHING`, [s.id, ts, now]);
    await db.query("UPDATE practice_sessions SET status='completed', ended=$2 WHERE id=$1", [s.id, now]);
    if (!rowCount) return;
    await finished(req.uid, 'dsa', s.slug, now, db); // solved on the Home and Friends pages too
  });
  await reply({ verified: true });
}));

/* AI: bring-your-own-key, Google Gemini only. The server has no AI key of its own; each request carries
   the user's key, which is forwarded to Google and never stored or logged here. */
const GOOGLE = 'https://generativelanguage.googleapis.com/v1beta/models';
const bad = (m) => Object.assign(new Error(m), { bad: true });
const userKey = (b) => {
  if (typeof b.key !== 'string' || !/^[\x21-\x7e]{8,300}$/.test(b.key)) throw bad('Add your Gemini API key in AI settings');
  return b.key;
};
// 503 means the model is overloaded, usually for a moment: wait 1 s, then 3 s, before giving up. onBusy(ms) hears about each wait
const gemini = async (url, key, body, waits = [1000, 3000], signal, onBusy) => {
  const r = await fetch(url, { signal, method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: body && JSON.stringify(body) });
  if (r.status === 503 && waits.length) {
    onBusy?.(waits[0]);
    await new Promise((ok) => setTimeout(ok, waits[0]));
    return gemini(url, key, body, waits.slice(1), signal, onBusy);
  }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error?.message || `Google rejected the request (HTTP ${r.status})`), { busy: r.status === 503, status: r.status });
  return d;
};
const modelName = (m) => {
  if (typeof m !== 'string' || !/^[\w.:-]{1,100}$/.test(m)) throw bad('Choose a model in AI settings');
  return encodeURIComponent(m);
};
const answer = (d) => {
  const text = (d.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');
  if (!text) throw new Error('Gemini returned no answer' + (d.promptFeedback?.blockReason ? ` (${d.promptFeedback.blockReason})` : ''));
  return text;
};
// Provider failures map to 502, never 401, so a bad AI key doesn't log the user out of ResumeForge.
// 429 is Google's free-tier rate limit: the study page waits and sends the same request again
const aiError = (res, e) => res.status(e.bad ? 400 : e.status === 429 ? 429 : 502).json({ error: e.bad ? e.message : 'AI error: ' + e.message, ...(e.status === 429 && { code: 'RATE_LIMIT' }), ...(e.log && { log: e.log }) });

app.post('/api/ai/models', requireAuth, aiLimit, express.json(), async (req, res) => {
  try {
    const d = await gemini(`${GOOGLE}?pageSize=1000`, userKey(req.body));
    res.json({ models: (d.models || []).filter((m) => m.supportedGenerationMethods?.includes('generateContent')).map((m) => m.name.replace(/^models\//, '')) });
  } catch (e) { aiError(res, e); }
});

// Larger body limit only here, after auth, so a job-description PDF (max ~7 MB) fits.
app.post('/api/ai', requireAuth, aiLimit, express.json({ limit: '10mb' }), async (req, res) => {
  const { prompt, json, model, pdf, search, fallback = [] } = req.body;
  try {
    const key = userKey(req.body);
    if (typeof prompt !== 'string' || !prompt || prompt.length > 40000) throw bad('Bad prompt');
    if (!Array.isArray(fallback) || fallback.length > 3) throw bad('Bad fallback models');
    const names = [...new Set([model, ...fallback])].map(modelName);
    if (pdf !== undefined && (typeof pdf !== 'string' || pdf.length > 10e6 || !/^[A-Za-z0-9+/]+=*$/.test(pdf))) throw bad('That PDF could not be read');
    const parts = [...(pdf ? [{ inlineData: { mimeType: 'application/pdf', data: pdf } }] : []), { text: prompt }];
    const log = [], say = (name, t) => log.push(`${decodeURIComponent(name)}: ${t}`); // what happened with Google, shown on the page while it generates
    const ask = (name, web, waits) => gemini(`${GOOGLE}/${name}:generateContent`, key, {
      systemInstruction: { parts: [{ text: json ? 'Return only one valid JSON object, exactly in the requested shape.' : 'Follow the instructions exactly and output only what is asked.' }] },
      contents: [{ role: 'user', parts }],
      ...(web ? { tools: [{ google_search: {} }] } : json && { generationConfig: { responseMimeType: 'application/json' } }),
    }, waits, undefined, (ms) => say(name, `busy (HTTP 503), trying again in ${ms / 1000} s`));
    // Google Search is refused on free keys; answer without it then. `grounded` tells the page whether links came from a real search.
    const once = (name, waits) => search === true ? ask(name, true, waits).catch((e) => { if (e.busy || e.status === 429) throw e; return ask(name, false, waits); }) : ask(name, false, waits);
    // a busy (503) or rate-limited (429) model hands over at once to the next one the page named (from the user's own AI settings):
    // no waiting and no retries, since each attempt counts against the person's limited quota
    let d, used;
    for (const [i, name] of names.entries()) {
      try { d = await once(name, []); used = name; break; }
      catch (e) {
        const next = e.busy || e.status === 429;
        say(name, (e.busy ? 'busy (HTTP 503)' : e.status === 429 ? 'limit reached (HTTP 429)' : 'failed: ' + e.message) + (next && i < names.length - 1 ? `, switching to ${decodeURIComponent(names[i + 1])}` : ''));
        e.log = log;
        if (next && i == names.length - 1 && names.length > 1) e.message = `Every model is busy or out of requests right now (tried ${names.map(decodeURIComponent).join(', ')}). Try again in a minute, or pick another model in AI settings`;
        if (!next || i == names.length - 1) throw e;
      }
    }
    const text = answer(d);
    const m = json && text.match(/\{[\s\S]*\}/);
    if (json && !m) throw Object.assign(new Error('The model did not return the expected format; try again'), { log });
    say(used, `answered, ${text.length} characters`);
    res.json({ result: json ? JSON.parse(m[0]) : text, grounded: !!d.candidates[0].groundingMetadata?.webSearchQueries?.length, model: decodeURIComponent(used), log });
  } catch (e) { aiError(res, e); }
});

/* One hint for a practice session, from the code in the LeetCode editor, which the browser extension reads. The code goes to Google with the request; only the hint is saved */
const hintLimit = rateLimit({ windowMs: 10 * 60 * 1000, max: HINT_RATE, keyGenerator: (req) => String(req.uid), message: { error: 'Too many hints asked for, wait a few minutes', code: 'RATE_LIMIT' } });
app.post('/api/ai/practice/:id/hint', requireAuth, hintLimit, express.json({ limit: '300kb' }), async (req, res) => {
  try {
    const key = userKey(req.body), name = modelName(req.body.model), clip = (v, n) => String(v ?? '').slice(0, n);
    const s = await sessionOf(req.params.id, req.uid);
    if (s?.status !== 'active') return noSession(res);
    const n = s.hints.length;
    if (n >= MAX_HINTS) return fail(res, 429, 'HINT_LIMIT_REACHED', `You have used all ${MAX_HINTS} hints. Try a bit more, or look at the editorial`);
    const seen = { statement: clip(req.body.statement, 10000), code: clip(req.body.code, 20000), note: clip(req.body.note, 500) };
    const h = await practice.hint(async (text) => {
      const d = await gemini(`${GOOGLE}/${name}:generateContent`, key, {
        systemInstruction: { parts: [{ text: practice.SYSTEM }] }, generationConfig: { temperature: 0.3 },
        contents: [{ role: 'user', parts: [{ text }] }],
      }, undefined, AbortSignal.timeout(20e3));
      console.log(`Hint: ${d.usageMetadata?.totalTokenCount} tokens`);
      return answer(d);
    }, practice.prompt(s, n + 1, MAX_HINTS, s.hints, seen), n + 1);
    // counted only now, so a failed request costs nothing; two at once cannot both take the same step
    const { rowCount } = await pool.query("UPDATE practice_sessions SET hints = hints || $2::jsonb WHERE id=$1 AND status='active' AND jsonb_array_length(hints)=$3", [s.id, JSON.stringify([{ ...h, at: Date.now() }]), n]);
    if (!rowCount) return fail(res, 409, 'HINT_RACE', 'Another hint was already on its way. Reload the page to see it');
    res.json({ hints: [...s.hints, h] });
  } catch (e) { aiError(res, e.name === 'TimeoutError' ? new Error('Gemini took too long, try again') : e); }
});

/* Study folders, the AI part. Upload: the browser pulls the text out of a file, cuts it into chunks and sends them
   in batches; each batch is embedded with the user's key and stored. Make: the closest chunks (or an even spread) go to Gemini */
const EMBED = 'gemini-embedding-001', MAX_CHUNKS = 3000; // per user, so the free database (1 GB) holds many users
const embed = async (key, texts, taskType) => (await gemini(`${GOOGLE}/${EMBED}:batchEmbedContents`, key, {
  requests: texts.map((text) => ({ model: `models/${EMBED}`, content: { parts: [{ text }] }, taskType, outputDimensionality: study.DIM })),
})).embeddings.map((e) => e.values);
const studyLimit = rateLimit({ windowMs: 60 * 1000, max: 60, keyGenerator: (req) => String(req.uid), message: { error: 'Too many requests, wait a minute' } });
app.post('/api/ai/study/:id/chunks', requireAuth, studyLimit, express.json({ limit: '200kb' }), async (req, res) => {
  const { doc, name, total, start, texts } = req.body;
  try {
    const key = userKey(req.body);
    if (typeof doc !== 'string' || !/^[\w-]{8,64}$/.test(doc) || typeof name !== 'string' || !name || name.length > 200
      || !Number.isInteger(total) || total < 1 || total > 600 || !Number.isInteger(start) || start < 0
      || !Array.isArray(texts) || !texts.length || texts.length > 40 || start + texts.length > total
      || texts.some((t) => typeof t !== 'string' || !t.trim() || t.length > 2000)) throw bad('Bad upload');
    const f = await folderOf(req.params.id, req.uid);
    if (!f) return noFolder(res);
    const { rows: [{ n }] } = await pool.query(`SELECT count(*)::int AS n FROM study_chunks c JOIN study_docs d ON d.id=c.doc_id
      JOIN study_folders f ON f.id=d.folder_id WHERE f.user_id=$1`, [req.uid]);
    if (n + texts.length > MAX_CHUNKS) throw bad('Your folders are full (about 3 million characters). Delete a document to make room');
    await pool.query('INSERT INTO study_docs(id, folder_id, name, total, created) VALUES($1,$2,$3,$4,$5) ON CONFLICT(id) DO NOTHING', [doc, f.id, name, total, Date.now()]);
    if ((await pool.query('SELECT folder_id FROM study_docs WHERE id=$1', [doc])).rows[0].folder_id !== f.id) throw bad('Bad upload');
    const clean = texts.map((t) => t.replace(/\u0000/g, ''));
    const vecs = await embed(key, clean, 'RETRIEVAL_DOCUMENT');
    await pool.query(`INSERT INTO study_chunks(doc_id, i, text, emb) SELECT $1, * FROM unnest($2::int[], $3::text[], $4::bytea[]) ON CONFLICT DO NOTHING`,
      [doc, clean.map((_, j) => start + j), clean, vecs.map(study.toBuf)]);
    res.json({ ok: true });
  } catch (e) { aiError(res, e); }
});
app.post('/api/ai/study/:id/make', requireAuth, aiLimit, express.json(), async (req, res) => {
  const { kind, topic = '', count, docs } = req.body;
  try {
    const key = userKey(req.body), name = modelName(req.body.model), q = typeof topic === 'string' ? topic.trim() : '';
    if (!Object.hasOwn(study.FIELD, kind) || typeof topic !== 'string' || q.length > 300 || (kind === 'answer' && q.length < 3)
      || (kind !== 'answer' && (!Number.isInteger(count) || count < 1 || count > 15)) // answers have no count
      // checked before any query, so a malformed id never reaches Postgres
      || (docs !== undefined && (!Array.isArray(docs) || !docs.length || docs.length > 3000 || docs.some((x) => typeof x !== 'string' || !/^[\w-]{8,64}$/.test(x))))) throw bad('Bad request');
    const f = await folderOf(req.params.id, req.uid);
    if (!f) return noFolder(res);
    // the folder filter keeps every request inside this user's folder; ids from anywhere else match nothing
    const { rows } = await pool.query(`${TREE} SELECT c.doc_id, c.text, c.emb, d.name FROM study_chunks c JOIN study_docs d ON d.id=c.doc_id
      JOIN t ON t.id=d.folder_id ${docs ? 'WHERE d.id = ANY($2::text[])' : ''} ORDER BY d.created, c.i`, docs ? [f.id, docs] : [f.id]);
    if (!rows.length) throw bad(docs ? 'The chosen documents have no text yet' : 'Upload a document to this folder first');
    const chunks = q ? study.top(rows, (await embed(key, [q], 'RETRIEVAL_QUERY'))[0], 12) : study.spread(rows, 12);
    const d = await gemini(`${GOOGLE}/${name}:generateContent`, key, {
      systemInstruction: { parts: [{ text: 'Return only one valid JSON object, exactly in the requested shape.' }] },
      contents: [{ role: 'user', parts: [{ text: study.prompt(kind, count, q, chunks) }] }],
      generationConfig: { responseMimeType: 'application/json' },
    });
    const m = answer(d).match(/\{[\s\S]*\}/), out = m && JSON.parse(m[0]);
    if (!Array.isArray(out?.[study.FIELD[kind]])) throw new Error('The model did not return the expected format; try again');
    const json = { ...out, title: String((kind === 'answer' ? q : out.title) || q || f.name).slice(0, 200), topic: q, sources: chunks.map((c) => ({ name: c.name, text: c.text })) };
    const { rows: [item] } = await pool.query('INSERT INTO study_items(folder_id, kind, json, created) VALUES($1,$2,$3,$4) RETURNING id, kind, json, created',
      [f.id, kind, JSON.stringify(json).replace(/\\u0000/g, ''), Date.now()]);
    res.json(item);
  } catch (e) { aiError(res, e); }
});

app.use((err, req, res, next) => {
  if (err.code === 'LC_UNAVAILABLE') { console.error(err.message); return fail(res, 503, err.code, 'Could not reach LeetCode, try again in a minute'); }
  console.error(err); 
  res.status(500).json({ error: 'Server error' });
});

(async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users(id SERIAL PRIMARY KEY, email TEXT UNIQUE NOT NULL, hash TEXT NOT NULL, created BIGINT);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS name TEXT, ADD COLUMN IF NOT EXISTS dob DATE, ADD COLUMN IF NOT EXISTS goal TEXT,
      ADD COLUMN IF NOT EXISTS sheet TEXT, ADD COLUMN IF NOT EXISTS cat_rest JSONB, ADD COLUMN IF NOT EXISTS tokens_after BIGINT,
      ADD COLUMN IF NOT EXISTS cat_track JSONB;
    CREATE TABLE IF NOT EXISTS resumes(id TEXT NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT, json TEXT NOT NULL, updated BIGINT, PRIMARY KEY(id, user_id));
    CREATE TABLE IF NOT EXISTS cat_ai(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, id TEXT NOT NULL,
      json JSONB NOT NULL, updated BIGINT, PRIMARY KEY(user_id, id));
    DROP TABLE IF EXISTS cat_questions; -- replaced by cat_bank; held only a copy of the seed file
    CREATE TABLE IF NOT EXISTS cat_bank(topic TEXT NOT NULL, n INTEGER NOT NULL, json JSONB NOT NULL, PRIMARY KEY(topic, n));
    CREATE TABLE IF NOT EXISTS friends(a INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, b INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      ok BOOLEAN NOT NULL DEFAULT FALSE, PRIMARY KEY(a, b));
    CREATE UNIQUE INDEX IF NOT EXISTS friends_pair ON friends(LEAST(a,b), GREATEST(a,b));
    CREATE INDEX IF NOT EXISTS friends_b ON friends(b);
    CREATE TABLE IF NOT EXISTS activity(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, item TEXT NOT NULL,
      at BIGINT NOT NULL, PRIMARY KEY(user_id, kind, item));
    CREATE TABLE IF NOT EXISTS problems(slug TEXT PRIMARY KEY, title TEXT NOT NULL,
      difficulty CHAR(1) NOT NULL CHECK (difficulty IN ('E','M','H')), topic TEXT NOT NULL);
    ALTER TABLE problems ADD COLUMN IF NOT EXISTS premium BOOLEAN, -- true on questions from when the sheets had LeetCode Premium ones
      ADD COLUMN IF NOT EXISTS num INTEGER;
    CREATE TABLE IF NOT EXISTS leetcode_accounts(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, username TEXT NOT NULL,
      verified BOOLEAN NOT NULL DEFAULT FALSE, code TEXT, expires BIGINT);
    CREATE UNIQUE INDEX IF NOT EXISTS leetcode_accounts_name ON leetcode_accounts(lower(username)) WHERE verified;
    CREATE TABLE IF NOT EXISTS practice_sessions(id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, slug TEXT NOT NULL,
      started BIGINT NOT NULL, ended BIGINT, checked BIGINT NOT NULL DEFAULT 0, hints JSONB NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','abandoned')));
    CREATE INDEX IF NOT EXISTS practice_sessions_user ON practice_sessions(user_id, slug);
    CREATE TABLE IF NOT EXISTS completions(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, slug TEXT NOT NULL,
      session_id TEXT REFERENCES practice_sessions(id), lc_ts BIGINT NOT NULL, hints INTEGER NOT NULL, at BIGINT NOT NULL, PRIMARY KEY(user_id, slug));
    CREATE TABLE IF NOT EXISTS study_folders(id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, created BIGINT NOT NULL);
    CREATE INDEX IF NOT EXISTS study_folders_user ON study_folders(user_id);
    ALTER TABLE study_folders ADD COLUMN IF NOT EXISTS parent INTEGER REFERENCES study_folders(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS study_folders_parent ON study_folders(parent);
    CREATE TABLE IF NOT EXISTS study_docs(id TEXT PRIMARY KEY, folder_id INTEGER NOT NULL REFERENCES study_folders(id) ON DELETE CASCADE,
      name TEXT NOT NULL, total INTEGER NOT NULL, created BIGINT NOT NULL);
    CREATE INDEX IF NOT EXISTS study_docs_folder ON study_docs(folder_id);
    CREATE TABLE IF NOT EXISTS study_chunks(doc_id TEXT NOT NULL REFERENCES study_docs(id) ON DELETE CASCADE, i INTEGER NOT NULL,
      text TEXT NOT NULL, emb BYTEA NOT NULL, PRIMARY KEY(doc_id, i));
    CREATE TABLE IF NOT EXISTS study_items(id SERIAL PRIMARY KEY, folder_id INTEGER NOT NULL REFERENCES study_folders(id) ON DELETE CASCADE,
      kind TEXT NOT NULL, json JSONB NOT NULL, created BIGINT NOT NULL);
    CREATE INDEX IF NOT EXISTS study_items_folder ON study_items(folder_id);`);
  await pool.query('DELETE FROM users WHERE created IS NULL OR created < $1', [RESET]); // their data goes with them; questions are not tied to users
  // Seed questions from problems.json: inserts missing slugs and fills in num where a row has none.
  // Existing values are never overwritten, so edits made in the database are kept.
  await pool.query(`INSERT INTO problems(slug,num,title,difficulty,topic)
    SELECT slug,num,title,difficulty,topic FROM jsonb_to_recordset($1::jsonb)
      AS x(slug TEXT, num INTEGER, title TEXT, difficulty TEXT, topic TEXT)
    ON CONFLICT(slug) DO UPDATE SET num=EXCLUDED.num WHERE problems.num IS NULL`, [JSON.stringify(require('./problems.json'))]);
  // The CAT question bank: the files are the source (one per topic, an entry's place, from 1, is its n), so corrections there replace what is stored.
  // One file at a time, and unchanged entries are not rewritten, to keep the start light
  const bank = path.join(__dirname, 'cat-questions');
  for (const f of fs.readdirSync(bank)) {
    const json = fs.readFileSync(path.join(bank, f), 'utf8'), topic = f.replace(/\.json$/, '');
    await pool.query(`INSERT INTO cat_bank(topic,n,json) SELECT $1,i,v FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY AS x(v,i)
      ON CONFLICT(topic,n) DO UPDATE SET json=EXCLUDED.json WHERE cat_bank.json IS DISTINCT FROM EXCLUDED.json`, [topic, json]);
    await pool.query('DELETE FROM cat_bank WHERE topic=$1 AND n > jsonb_array_length($2::jsonb)', [topic, json]);
  }
  app.listen(PORT, () => console.log(`API listening on ${PORT}`));
})().catch((e) => { console.error('Startup failed:', e.message); process.exit(1); });
