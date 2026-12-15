/* Built-in judge, JavaScript: runs one submission against its tests. Loaded as a Web Worker by dsa.html
   (killed from outside on timeout); also loadable in Node for tests via module.exports.
   spec: fn (function, or class name when mode is set), types (per param: list, lists, cycle, tree, node, graph or null),
   ret (list, tree, graph, val or null), mode (design | codec | null), methods (codec: [encode, decode]), inplace. */
function ListNode(val, next) { this.val = val === undefined ? 0 : val; this.next = next === undefined ? null : next; }
function TreeNode(val, left, right) { this.val = val === undefined ? 0 : val; this.left = left === undefined ? null : left; this.right = right === undefined ? null : right; }
function _Node(val, neighbors) { this.val = val === undefined ? 0 : val; this.neighbors = neighbors === undefined ? [] : neighbors; }

const mkList = (a) => a.reduceRight((h, v) => new ListNode(v, h), null);
function mkCycle([vals, pos]) {
  const ns = vals.map((v) => new ListNode(v));
  ns.forEach((n, i) => { n.next = ns[i + 1] || null; });
  if (ns.length && pos >= 0) ns[ns.length - 1].next = ns[pos];
  return ns[0] || null;
}
function mkTree(a) {
  if (!a.length || a[0] == null) return null;
  const root = new TreeNode(a[0]), q = [root];
  for (let i = 1, h = 0; h < q.length && i < a.length; h++) {
    const n = q[h];
    if (i < a.length && a[i] != null) q.push(n.left = new TreeNode(a[i])); i++;
    if (i < a.length && a[i] != null) q.push(n.right = new TreeNode(a[i])); i++;
  }
  return root;
}
const mkGraph = (adj) => {
  const ns = adj.map((_, i) => new _Node(i + 1));
  adj.forEach((nb, i) => { ns[i].neighbors = nb.map((j) => ns[j - 1]); });
  return ns[0] || null;
};
function graphNodes(g) {
  const seen = new Set(g ? [g] : []), q = [...seen];
  for (let h = 0; h < q.length; h++) for (const m of q[h].neighbors || []) if (!seen.has(m)) { seen.add(m); q.push(m); }
  return q;
}
function findNode(t, v) {
  const q = [t];
  for (let h = 0; h < q.length; h++) { const n = q[h]; if (!n) continue; if (n.val === v) return n; q.push(n.left, n.right); }
  return null;
}
const outList = (h) => { const r = []; while (h && r.length < 1e5) { r.push(h.val); h = h.next; } return r; };
function outTree(t) {
  const r = [], q = [t];
  for (let h = 0; h < q.length; h++) { const n = q[h]; if (n) { r.push(n.val); q.push(n.left, n.right); } else r.push(null); }
  while (r.length && r[r.length - 1] == null) r.pop();
  return r;
}
function outGraph(g, orig) {
  const ns = graphNodes(g);
  if (ns.some((n) => orig.has(n))) throw new Error('Return a deep copy: new nodes, not the original ones');
  const by = new Map(ns.map((n) => [n.val, n])), max = Math.max(0, ...by.keys());
  return Array.from({ length: max }, (_, i) => (by.has(i + 1) ? by.get(i + 1).neighbors.map((m) => m.val) : []));
}

function conv(t, a, built, ctx) {
  if (t === 'list') return mkList(a);
  if (t === 'lists') return a.map(mkList);
  if (t === 'cycle') return mkCycle(a);
  if (t === 'tree') return mkTree(a);
  if (t === 'node') return findNode(built[0], a);
  if (t === 'graph') { const g = mkGraph(a); ctx.orig = new Set(graphNodes(g)); return g; }
  return a;
}
function out(t, v, ctx) {
  if (v === undefined) v = null;
  if (t === 'list') return outList(v);
  if (t === 'tree') return outTree(v);
  if (t === 'val') return v ? v.val : null;
  if (t === 'graph') return outGraph(v, ctx.orig);
  return v;
}
function run1(C, s, args) {
  if (s.mode === 'design') {
    const [ops, a] = args, o = new C(...a[0]);
    return [null, ...ops.slice(1).map((op, i) => {
      if (typeof o[op] !== 'function') throw new TypeError(`${op} is not a method of ${s.fn}`);
      const r = o[op](...a[i + 1]); return r === undefined ? null : r;
    })];
  }
  const ctx = {}, built = [];
  args.forEach((a, i) => built.push(conv(s.types[i], a, built, ctx)));
  if (s.mode === 'codec') {
    const [enc, dec] = s.methods, str = new C()[enc](built[0]);
    if (typeof str !== 'string') throw new TypeError(`${enc} must return a string`);
    return out(s.ret, new C()[dec](str), ctx);
  }
  const r = C(...built);
  return s.inplace ? out(s.types[0], built[0], ctx) : out(s.ret, r, ctx); // in place: judge the changed first argument
}

function runAll({ code, tests, spec }) {
  const logs = [], res = [], show = (x) => { if (typeof x === 'string') return x; try { return JSON.stringify(x); } catch (_) { return String(x); } };
  const keep = { ...console };
  console.log = console.info = console.warn = console.error = (...a) => logs.push(a.map(show).join(' '));
  try {
    let C;
    try { C = new Function('ListNode', 'TreeNode', '_Node', `${code}\n;return typeof ${spec.fn}=="function"?${spec.fn}:null`)(ListNode, TreeNode, _Node); }
    catch (e) { return { ce: String(e) }; }
    if (!C) return { ce: `Define a ${spec.mode ? 'class' : 'function'} named ${spec.fn}` };
    for (const [args] of JSON.parse(tests)) {
      logs.length = 0;
      const t = performance.now();
      try { res.push({ r: JSON.stringify(run1(C, spec, args)), ms: performance.now() - t, log: logs.join('\n') }); }
      catch (e) {
        const l = /<anonymous>:(\d+):\d+/.exec((e && e.stack) || ''); // new Function adds 2 header lines
        res.push({ err: String(e) + (l ? ` (line ${l[1] - 2})` : ''), log: logs.join('\n') });
      }
    }
    return { out: res };
  } finally { Object.assign(console, keep); }
}

if (typeof module !== 'undefined') module.exports = { runAll };
else { self.onmessage = ({ data }) => postMessage(runAll(data)); postMessage({ ready: 1 }); }
