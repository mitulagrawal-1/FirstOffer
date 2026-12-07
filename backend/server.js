const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { Pool, types } = require('pg');
types.setTypeParser(20, Number); // BIGINT -> number

const { PORT = 3000, JWT_SECRET, DATABASE_URL, FRONTEND_URL = '', ANTHROPIC_API_KEY,
  ANTHROPIC_MODEL = 'claude-sonnet-5-5', DATABASE_SSL = 'true' } = process.env;
if (!JWT_SECRET || !DATABASE_URL) { console.error('JWT_SECRET and DATABASE_URL are required.'); process.exit(1); }

const pool = new Pool({ connectionString: DATABASE_URL, ssl: DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false } });
const origins = FRONTEND_URL.split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);

const app = express();
app.set('trust proxy', 1); // Render sits behind a proxy
app.use(cors({ origin: (o, cb) => cb(null, !o || origins.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(o)) }));
app.use(express.json({ limit: '1mb' }));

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

app.delete('/api/resumes/:id', requireAuth, ah(async (req, res) => {
  await pool.query('DELETE FROM resumes WHERE id=$1 AND user_id=$2', [req.params.id, req.uid]);
  res.json({ ok: true });
}));

// AI proxy: keeps your Anthropic key on the server
app.post('/api/ai', requireAuth, aiLimit, ah(async (req, res) => {
  const { prompt, json } = req.body;
  if (typeof prompt !== 'string' || !prompt || prompt.length > 20000) return res.status(400).json({ error: 'Bad prompt' });
  if (!ANTHROPIC_API_KEY) return res.status(503).json({ error: 'AI is not configured. Set ANTHROPIC_API_KEY on the server' });
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: ANTHROPIC_MODEL, max_tokens: 1500,
        system: json ? 'Return only one valid JSON object. No markdown fences, no commentary.' : 'Follow the instructions exactly and output only what is asked.',
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error?.message || 'AI request failed');
    const text = d.content.map((c) => c.text || '').join('');
    res.json({ result: json ? JSON.parse(text.match(/\{[\s\S]*\}/)[0]) : text });
  } catch (e) { res.status(502).json({ error: 'AI error: ' + e.message }); }
}));

app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'Server error' }); });

(async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users(id SERIAL PRIMARY KEY, email TEXT UNIQUE NOT NULL, hash TEXT NOT NULL, created BIGINT);
    CREATE TABLE IF NOT EXISTS resumes(id TEXT NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT, json TEXT NOT NULL, updated BIGINT, PRIMARY KEY(id, user_id));`);
  app.listen(PORT, () => console.log(`API listening on ${PORT}`));
})().catch((e) => { console.error('Startup failed:', e.message); process.exit(1); });
