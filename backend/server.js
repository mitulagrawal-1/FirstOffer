const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { Pool, types } = require('pg');
const rooms = require('./rooms');
types.setTypeParser(20, Number); // BIGINT -> number

const { PORT = 3000, JWT_SECRET, DATABASE_URL, FRONTEND_URL = '',
  DATABASE_SSL = 'true' } = process.env;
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
const requireAuth = (req, res, next) => {
  try { req.uid = jwt.verify((req.headers.authorization || '').slice(7), JWT_SECRET).uid; next(); }
  catch { res.status(401).json({ error: 'Session expired, please log in again' }); }
};
const validCreds = (e, p) => typeof e === 'string' && /^\S+@\S+\.\S+$/.test(e) && typeof p === 'string' && p.length >= 8;

app.get('/health', (req, res) => res.json({ ok: true }));

app.post('/api/auth/register', authLimit, ah(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase(), password = req.body.password;
  if (!validCreds(email, password)) return res.status(400).json({ error: 'Enter a valid email and a password of 8+ characters' });
  if ((await pool.query('SELECT 1 FROM users WHERE email=$1', [email])).rowCount) return res.status(409).json({ error: 'Email already registered' });
  const { rows } = await pool.query('INSERT INTO users(email,hash,created) VALUES($1,$2,$3) RETURNING id',
    [email, await bcrypt.hash(password, 10), Date.now()]);
  res.json({ token: sign(rows[0].id, email), email });
}));

app.post('/api/auth/login', authLimit, ah(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const { rows } = await pool.query('SELECT * FROM users WHERE email=$1', [email]);
  const u = rows[0];
  if (!u || !(await bcrypt.compare(String(req.body.password || ''), u.hash))) return res.status(401).json({ error: 'Wrong email or password' });
  res.json({ token: sign(u.id, u.email), email: u.email });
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

/* DSA prep questions: the whole problems table, read by dsa.html on load. Not secret (tests included), so no login needed. */
app.get('/api/problems', ah(async (req, res) => {
  const { rows } = await pool.query('SELECT slug,title,difficulty,topic,judge FROM problems ORDER BY ord, slug');
  res.set('Cache-Control', 'public, max-age=60').json(rows);
}));

/* DSA prep progress: one row per problem (status, notes, saved code), opaque JSON like resumes */
app.get('/api/dsa', requireAuth, ah(async (req, res) => {
  const { rows } = await pool.query('SELECT slug,json FROM dsa WHERE user_id=$1', [req.uid]);
  res.json(rows);
}));

app.put('/api/dsa/:slug', requireAuth, ah(async (req, res) => {
  const { json } = req.body;
  if (typeof json !== 'string' || json.length > 200000 || !/^[a-z0-9-]{1,100}$/.test(req.params.slug)) return res.status(400).json({ error: 'Bad request' });
  await pool.query(`INSERT INTO dsa(user_id,slug,json,updated) VALUES($1,$2,$3,$4)
    ON CONFLICT(user_id,slug) DO UPDATE SET json=EXCLUDED.json, updated=EXCLUDED.updated`, [req.uid, req.params.slug, json, Date.now()]);
  res.json({ ok: true });
}));

/* CAT tracker AI content: one row per task (id: date and title) with its resources, chat, last quiz and quiz scores.
   The list has only the scores; a task's full row is read when it is opened */
app.get('/api/cat', requireAuth, ah(async (req, res) => {
  const { rows } = await pool.query("SELECT id, json->'tries' AS tries FROM cat_ai WHERE user_id=$1", [req.uid]);
  res.json(rows);
}));

app.get('/api/cat/:id', requireAuth, ah(async (req, res) => {
  const { rows } = await pool.query('SELECT json FROM cat_ai WHERE user_id=$1 AND id=$2', [req.uid, req.params.id]);
  res.json(rows[0]?.json || {});
}));

app.put('/api/cat/:id', requireAuth, ah(async (req, res) => {
  const { data } = req.body;
  const json = data && typeof data === 'object' && !Array.isArray(data) ? JSON.stringify(data).replace(/\\u0000/g, '') : '';
  if (!json || json.length > 300000 || !/^\d{4}-\d\d-\d\d .{1,200}$/.test(req.params.id)) return res.status(400).json({ error: 'Bad request' });
  await pool.query(`INSERT INTO cat_ai(user_id,id,json,updated) VALUES($1,$2,$3,$4)
    ON CONFLICT(user_id,id) DO UPDATE SET json=EXCLUDED.json, updated=EXCLUDED.updated`, [req.uid, req.params.id, json, Date.now()]);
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

/* AI: bring-your-own-key, Google Gemini only. The server has no AI key of its own; each request carries
   the user's key, which is forwarded to Google and never stored or logged here. */
const GOOGLE = 'https://generativelanguage.googleapis.com/v1beta/models';
const bad = (m) => Object.assign(new Error(m), { bad: true });
const userKey = (b) => {
  if (typeof b.key !== 'string' || !/^[\x21-\x7e]{8,300}$/.test(b.key)) throw bad('Add your Gemini API key in AI settings');
  return b.key;
};
// 503 means the model is overloaded, usually for a moment: wait 1 s, then 3 s, before giving up
const gemini = async (url, key, body, waits = [1000, 3000]) => {
  const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: body && JSON.stringify(body) });
  if (r.status === 503 && waits.length) {
    await new Promise((ok) => setTimeout(ok, waits[0]));
    return gemini(url, key, body, waits.slice(1));
  }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error?.message || `Google rejected the request (HTTP ${r.status})`), { busy: r.status === 503 });
  return d;
};
// Provider failures map to 502, never 401, so a bad AI key doesn't log the user out of ResumeForge.
const aiError = (res, e) => res.status(e.bad ? 400 : 502).json({ error: e.bad ? e.message : 'AI error: ' + e.message });

app.post('/api/ai/models', requireAuth, aiLimit, express.json(), async (req, res) => {
  try {
    const d = await gemini(`${GOOGLE}?pageSize=1000`, userKey(req.body));
    res.json({ models: (d.models || []).filter((m) => m.supportedGenerationMethods?.includes('generateContent')).map((m) => m.name.replace(/^models\//, '')) });
  } catch (e) { aiError(res, e); }
});

// Larger body limit only here, after auth, so a job-description PDF (max ~7 MB) fits.
app.post('/api/ai', requireAuth, aiLimit, express.json({ limit: '10mb' }), async (req, res) => {
  const { prompt, json, model, pdf, search } = req.body;
  try {
    const key = userKey(req.body);
    if (typeof prompt !== 'string' || !prompt || prompt.length > 40000) throw bad('Bad prompt');
    if (typeof model !== 'string' || !/^[\w.:-]{1,100}$/.test(model)) throw bad('Choose a model in AI settings');
    if (pdf !== undefined && (typeof pdf !== 'string' || pdf.length > 10e6 || !/^[A-Za-z0-9+/]+=*$/.test(pdf))) throw bad('That PDF could not be read');
    const parts = [...(pdf ? [{ inlineData: { mimeType: 'application/pdf', data: pdf } }] : []), { text: prompt }];
    const ask = (web) => gemini(`${GOOGLE}/${encodeURIComponent(model)}:generateContent`, key, {
      systemInstruction: { parts: [{ text: json ? 'Return only one valid JSON object, exactly in the requested shape.' : 'Follow the instructions exactly and output only what is asked.' }] },
      contents: [{ role: 'user', parts }],
      ...(web ? { tools: [{ google_search: {} }] } : json && { generationConfig: { responseMimeType: 'application/json' } }),
    });
    // Google Search is refused on free keys; answer without it then. `grounded` tells the page whether links came from a real search.
    const d = search === true ? await ask(true).catch((e) => { if (e.busy) throw e; return ask(false); }) : await ask(false);
    const text = (d.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');
    if (!text) throw new Error('Gemini returned no answer' + (d.promptFeedback?.blockReason ? ` (${d.promptFeedback.blockReason})` : ''));
    const m = json && text.match(/\{[\s\S]*\}/);
    if (json && !m) throw new Error('The model did not return the expected format; try again');
    res.json({ result: json ? JSON.parse(m[0]) : text, grounded: !!d.candidates[0].groundingMetadata?.webSearchQueries?.length });
  } catch (e) { aiError(res, e); }
});

app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'Server error' }); });

(async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users(id SERIAL PRIMARY KEY, email TEXT UNIQUE NOT NULL, hash TEXT NOT NULL, created BIGINT);
    CREATE TABLE IF NOT EXISTS resumes(id TEXT NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT, json TEXT NOT NULL, updated BIGINT, PRIMARY KEY(id, user_id));
    CREATE TABLE IF NOT EXISTS dsa(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, slug TEXT NOT NULL,
      json TEXT NOT NULL, updated BIGINT, PRIMARY KEY(user_id, slug));
    CREATE TABLE IF NOT EXISTS cat_ai(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, id TEXT NOT NULL,
      json JSONB NOT NULL, updated BIGINT, PRIMARY KEY(user_id, id));
    CREATE TABLE IF NOT EXISTS problems(slug TEXT PRIMARY KEY, ord INTEGER NOT NULL DEFAULT 0, title TEXT NOT NULL,
      difficulty CHAR(1) NOT NULL CHECK (difficulty IN ('E','M','H')), topic TEXT NOT NULL, judge JSONB);`);
  // Seed questions from problems.json: inserts missing slugs and fills in judge data where a row has none.
  // Existing values are never overwritten, so edits made in the database are kept.
  await pool.query(`INSERT INTO problems(slug,ord,title,difficulty,topic,judge)
    SELECT slug,ord,title,difficulty,topic,judge FROM jsonb_to_recordset($1::jsonb)
      AS x(slug TEXT, ord INTEGER, title TEXT, difficulty TEXT, topic TEXT, judge JSONB)
    ON CONFLICT(slug) DO UPDATE SET judge=EXCLUDED.judge WHERE problems.judge IS NULL`, [JSON.stringify(require('./problems.json'))]);
  app.listen(PORT, () => console.log(`API listening on ${PORT}`));
})().catch((e) => { console.error('Startup failed:', e.message); process.exit(1); });
