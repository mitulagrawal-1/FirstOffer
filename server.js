const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { DatabaseSync } = require('node:sqlite'); // built into Node 22.13+, no native build needed
const rateLimit = require('express-rate-limit');
const Anthropic = require('@anthropic-ai/sdk');

const { PORT = 3000, JWT_SECRET, DB_FILE = 'resumes.db' } = process.env;
if (!JWT_SECRET) { console.error('Missing JWT_SECRET. Copy .env.example to .env and set it.'); process.exit(1); }

const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA journal_mode = WAL');
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, hash TEXT NOT NULL, created INTEGER);
CREATE TABLE IF NOT EXISTS resumes(id TEXT NOT NULL, user_id INTEGER NOT NULL, title TEXT, json TEXT NOT NULL, updated INTEGER,
  PRIMARY KEY(id, user_id));
CREATE TABLE IF NOT EXISTS dsa(user_id INTEGER NOT NULL, slug TEXT NOT NULL, json TEXT NOT NULL, updated INTEGER,
  PRIMARY KEY(user_id, slug));`);

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 40 });
const aiLimit = rateLimit({ windowMs: 60 * 1000, max: 15 });
const sign = (u) => jwt.sign({ uid: u.id, email: u.email }, JWT_SECRET, { expiresIn: '30d' });
const requireAuth = (req, res, next) => {
  try { req.uid = jwt.verify((req.headers.authorization || '').slice(7), JWT_SECRET).uid; next(); }
  catch { res.status(401).json({ error: 'Session expired, please log in again' }); }
};
const validCreds = (e, p) => typeof e === 'string' && /^\S+@\S+\.\S+$/.test(e) && typeof p === 'string' && p.length >= 8;

app.post('/api/auth/register', authLimit, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase(), password = req.body.password;
  if (!validCreds(email, password)) return res.status(400).json({ error: 'Enter a valid email and a password of 8+ characters' });
  if (db.prepare('SELECT 1 FROM users WHERE email=?').get(email)) return res.status(409).json({ error: 'Email already registered' });
  const info = db.prepare('INSERT INTO users(email,hash,created) VALUES(?,?,?)').run(email, await bcrypt.hash(password, 10), Date.now());
  res.json({ token: sign({ id: Number(info.lastInsertRowid), email }), email });
});

app.post('/api/auth/login', authLimit, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const u = db.prepare('SELECT * FROM users WHERE email=?').get(email);
  if (!u || !(await bcrypt.compare(String(req.body.password || ''), u.hash))) return res.status(401).json({ error: 'Wrong email or password' });
  res.json({ token: sign(u), email });
});

app.get('/api/resumes', requireAuth, (req, res) =>
  res.json(db.prepare('SELECT id,title,json,updated FROM resumes WHERE user_id=? ORDER BY updated DESC').all(req.uid)));

app.put('/api/resumes/:id', requireAuth, (req, res) => {
  const { title, json } = req.body;
  if (typeof json !== 'string' || !/^[\w-]{1,40}$/.test(req.params.id)) return res.status(400).json({ error: 'Bad request' });
  const updated = Date.now();
  db.prepare(`INSERT INTO resumes(id,user_id,title,json,updated) VALUES(?,?,?,?,?)
    ON CONFLICT(id,user_id) DO UPDATE SET title=excluded.title, json=excluded.json, updated=excluded.updated`)
    .run(req.params.id, req.uid, String(title || 'Untitled').slice(0, 120), json, updated);
  res.json({ ok: true, updated });
});

app.delete('/api/resumes/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM resumes WHERE id=? AND user_id=?').run(req.params.id, req.uid);
  res.json({ ok: true });
});

/* DSA prep progress: one row per problem (status, notes, saved code), opaque JSON like resumes */
app.get('/api/dsa', requireAuth, (req, res) =>
  res.json(db.prepare('SELECT slug,json FROM dsa WHERE user_id=?').all(req.uid)));

app.put('/api/dsa/:slug', requireAuth, (req, res) => {
  const { json } = req.body;
  if (typeof json !== 'string' || json.length > 200000 || !/^[a-z0-9-]{1,100}$/.test(req.params.slug)) return res.status(400).json({ error: 'Bad request' });
  db.prepare(`INSERT INTO dsa(user_id,slug,json,updated) VALUES(?,?,?,?)
    ON CONFLICT(user_id,slug) DO UPDATE SET json=excluded.json, updated=excluded.updated`).run(req.uid, req.params.slug, json, Date.now());
  res.json({ ok: true });
});

/* AI: bring-your-own-key only. The server has no AI key of its own; each request carries the
   user's key, which is forwarded to the provider they chose and never stored or logged here. */
const PROVIDERS = ['google', 'xai', 'anthropic'];
const bad = (m) => Object.assign(new Error(m), { bad: true });
const userAI = (b) => {
  if (!PROVIDERS.includes(b.provider)) throw bad('Choose an AI provider in AI settings');
  if (typeof b.key !== 'string' || !/^[\x21-\x7e]{8,300}$/.test(b.key)) throw bad('Add your API key in AI settings');
  if (b.model !== undefined && !/^[\w.:-]{1,100}$/.test(b.model)) throw bad('Invalid model name');
  return b;
};
const upstream = async (r, msg) => {
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((typeof d.error === 'string' ? d.error : d.error?.message) || `${msg} (HTTP ${r.status})`);
  return d;
};
const GOOGLE = 'https://generativelanguage.googleapis.com/v1beta/models';

async function complete({ provider, key, model }, system, prompt) {
  if (provider === 'anthropic') {
    const r = await new Anthropic({ apiKey: key, maxRetries: 1 }).messages.create({
      model, max_tokens: 16000, system, messages: [{ role: 'user', content: prompt }],
    });
    if (r.stop_reason === 'refusal') throw new Error('The model declined this request');
    return r.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  }
  if (provider === 'google') {
    const d = await upstream(await fetch(`${GOOGLE}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }] }),
    }), 'Google rejected the request');
    return (d.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
  }
  const d = await upstream(await fetch('https://api.x.ai/v1/chat/completions', {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
    body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] }),
  }), 'xAI rejected the request');
  return d.choices?.[0]?.message?.content || '';
}

async function listModels({ provider, key }) {
  if (provider === 'anthropic') {
    const ids = [];
    for await (const m of new Anthropic({ apiKey: key, maxRetries: 1 }).models.list()) ids.push(m.id);
    return ids;
  }
  if (provider === 'google') {
    const d = await upstream(await fetch(`${GOOGLE}?pageSize=200`, { headers: { 'x-goog-api-key': key } }), 'Google rejected the key');
    return (d.models || []).filter((m) => m.supportedGenerationMethods?.includes('generateContent')).map((m) => m.name.replace(/^models\//, ''));
  }
  const d = await upstream(await fetch('https://api.x.ai/v1/models', { headers: { authorization: 'Bearer ' + key } }), 'xAI rejected the key');
  return (d.data || []).map((m) => m.id);
}

// Provider failures map to 502, never 401, so a bad AI key doesn't log the user out of ResumeForge.
const aiError = (res, e) => res.status(e.bad ? 400 : 502).json({
  error: e.bad ? e.message : e instanceof Anthropic.AuthenticationError ? 'Anthropic rejected your API key'
    : 'AI error: ' + (e.error?.error?.message || e.message),
});

app.post('/api/ai/models', requireAuth, aiLimit, async (req, res) => {
  try { res.json({ models: await listModels(userAI(req.body)) }); } catch (e) { aiError(res, e); }
});

app.post('/api/ai', requireAuth, aiLimit, async (req, res) => {
  const { prompt, json } = req.body;
  if (typeof prompt !== 'string' || !prompt || prompt.length > 20000) return res.status(400).json({ error: 'Bad prompt' });
  try {
    const cfg = userAI(req.body);
    if (!cfg.model) throw bad('Choose a model in AI settings');
    const text = await complete(cfg, json ? 'Return only one valid JSON object. No markdown fences, no commentary.' : 'Follow the instructions exactly and output only what is asked.', prompt);
    const m = json && text.match(/\{[\s\S]*\}/);
    if (json && !m) throw new Error('The model did not return the expected format; try again');
    res.json({ result: json ? JSON.parse(m[0]) : text });
  } catch (e) { aiError(res, e); }
});

app.listen(PORT, () => console.log(`ResumeForge running at http://localhost:${PORT}`));
