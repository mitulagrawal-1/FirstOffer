/* Study folders: retrieval over a folder's document chunks. Embeddings are Float32 vectors kept as BYTEA in Postgres.
   shortcut: similarity is computed in Node over every chunk of the folder (fine up to a few thousand chunks); move to pgvector if folders grow past that */
const DIM = 768;
const toBuf = (v) => Buffer.from(Float32Array.from(v).buffer);
const toVec = (b) => new Float32Array(b.buffer, b.byteOffset, b.length / 4);
const cos = (a, b) => {
  let d = 0, x = 0, y = 0;
  for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; }
  return d / (Math.sqrt(x * y) || 1);
};
// the k chunks closest to the question; rows: [{ emb: Buffer, ... }]
const top = (rows, q, k) => rows.map((r) => ({ r, s: cos(toVec(r.emb), q) })).sort((a, b) => b.s - a.s).slice(0, k).map((x) => x.r);
// without a topic: k chunks spread evenly over the folder, so notes cover everything
const spread = (rows, k) => rows.length <= k ? rows : Array.from({ length: k }, (_, i) => rows[Math.floor((i * rows.length) / k)]);

const PROMPT = {
  notes: (n) => `Write study notes from the sources: ${n} sections, each a heading and 3 to 6 short points. Return {"title": string, "sections": [{"heading": string, "points": [string]}]}.`,
  questions: (n) => `Write ${n} multiple-choice questions that test understanding of the sources, each with 4 options. Return {"title": string, "questions": [{"q": string, "options": [string, string, string, string], "answer": index 0-3, "why": string}]}.`,
};
const prompt = (kind, n, topic, chunks) => `${PROMPT[kind](n)}
Use only what the sources say. End each point or explanation with the source numbers it comes from, like [2].
${topic ? `Focus on: ${topic}\n` : ''}
Sources:
${chunks.map((c, i) => `[${i + 1}] (${c.name})\n${c.text}`).join('\n\n')}`;

module.exports = { DIM, toBuf, toVec, cos, top, spread, prompt };
