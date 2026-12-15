# Built-in judge, Python: runs one submission (SRC) against TESTS with SPEC, both JSON strings set as globals.
# Run inside Pyodide by dsa.html (its last line is the result); mirrors judge-worker.js, see the spec notes there.
import json, sys, io, time, traceback
from collections import deque


class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next


class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right


class Node:
    def __init__(self, val=0, neighbors=None):
        self.val = val
        self.neighbors = neighbors if neighbors is not None else []


def mk_list(a):
    h = None
    for v in reversed(a):
        h = ListNode(v, h)
    return h


def mk_cycle(a):
    vals, pos = a
    ns = [ListNode(v) for v in vals]
    for x, y in zip(ns, ns[1:]):
        x.next = y
    if ns and pos >= 0:
        ns[-1].next = ns[pos]
    return ns[0] if ns else None


def mk_tree(a):
    if not a or a[0] is None:
        return None
    root = TreeNode(a[0])
    q, i = deque([root]), 1
    while q and i < len(a):
        n = q.popleft()
        if i < len(a) and a[i] is not None:
            n.left = TreeNode(a[i]); q.append(n.left)
        i += 1
        if i < len(a) and a[i] is not None:
            n.right = TreeNode(a[i]); q.append(n.right)
        i += 1
    return root


def mk_graph(adj):
    ns = [Node(i + 1) for i in range(len(adj))]
    for n, nb in zip(ns, adj):
        n.neighbors = [ns[j - 1] for j in nb]
    return ns[0] if ns else None


def graph_nodes(g):
    seen, q = ({id(g)} if g else set()), deque([g] if g else [])
    res = []
    while q:
        n = q.popleft(); res.append(n)
        for m in n.neighbors or []:
            if id(m) not in seen:
                seen.add(id(m)); q.append(m)
    return res


def find_node(t, v):
    q = deque([t])
    while q:
        n = q.popleft()
        if n is None:
            continue
        if n.val == v:
            return n
        q.extend((n.left, n.right))
    return None


def out_list(h):
    r = []
    while h is not None and len(r) < 100000:
        r.append(h.val); h = h.next
    return r


def out_tree(t):
    r, q = [], deque([t])
    while q:
        n = q.popleft()
        if n is None:
            r.append(None)
        else:
            r.append(n.val); q.extend((n.left, n.right))
    while r and r[-1] is None:
        r.pop()
    return r


def out_graph(g, orig):
    ns = graph_nodes(g)
    if any(id(n) in orig for n in ns):
        raise ValueError('Return a deep copy: new nodes, not the original ones')
    by = {n.val: n for n in ns}
    return [[m.val for m in by[i].neighbors] if i in by else [] for i in range(1, max(by, default=0) + 1)]


def conv(t, a, built, ctx):
    if t == 'list': return mk_list(a)
    if t == 'lists': return [mk_list(x) for x in a]
    if t == 'cycle': return mk_cycle(a)
    if t == 'tree': return mk_tree(a)
    if t == 'node': return find_node(built[0], a)
    if t == 'graph':
        g = mk_graph(a); ctx['orig'] = {id(n) for n in graph_nodes(g)}
        return g
    return a


def out(t, v, ctx):
    if t == 'list': return out_list(v)
    if t == 'tree': return out_tree(v)
    if t == 'val': return v.val if v is not None else None
    if t == 'graph': return out_graph(v, ctx['orig'])
    return v


def run1(ns, s, args):
    fn = s['fn']
    if s['mode'] == 'design':
        ops, a = args
        o = ns[fn](*a[0])
        return [None] + [getattr(o, op)(*x) for op, x in zip(ops[1:], a[1:])]
    ctx, built = {}, []
    for t, a in zip(s['types'], args):
        built.append(conv(t, a, built, ctx))
    if s['mode'] == 'codec':
        enc, dec = s['methods']
        text = getattr(ns[fn](), enc)(built[0])
        if not isinstance(text, str):
            raise TypeError(f'{enc} must return a string')
        return out(s['ret'], getattr(ns[fn](), dec)(text), ctx)
    r = getattr(ns['Solution'](), fn)(*built)
    if s['inplace']:  # judge the changed first argument
        return out(s['types'][0], built[0], ctx)
    return out(s['ret'], r, ctx)


def _judge():
    s = json.loads(SPEC)
    ns = {'ListNode': ListNode, 'TreeNode': TreeNode, 'Node': Node}
    exec("from typing import *\nimport collections, heapq, math, bisect, itertools, functools, string\nfrom collections import *\nfrom heapq import *\nfrom functools import *\nfrom itertools import *\nfrom bisect import *", ns)
    try:
        exec(compile(SRC, 'solution.py', 'exec'), ns)
    except SyntaxError as e:
        return {'ce': f'SyntaxError: {e.msg} (line {e.lineno})'}
    except Exception as e:
        return {'ce': f'{type(e).__name__}: {e}'}
    if s['mode'] and not isinstance(ns.get(s['fn']), type):
        return {'ce': f"Define a class named {s['fn']}"}
    if not s['mode'] and not hasattr(ns.get('Solution'), s['fn']):
        return {'ce': f"Define class Solution with a method {s['fn']}"}
    res = []
    for args, _ in json.loads(TESTS):
        buf = io.StringIO(); sys.stdout = buf
        t = time.perf_counter()
        try:
            r = run1(ns, s, args)
            res.append({'r': json.dumps(r), 'ms': (time.perf_counter() - t) * 1000, 'log': buf.getvalue()})
        except Exception as e:
            where = [f'line {f.lineno} in {f.name}' for f in traceback.extract_tb(e.__traceback__) if f.filename == 'solution.py']
            res.append({'err': f'{type(e).__name__}: {e}' + (f" ({where[-1]})" if where else ''), 'log': buf.getvalue()})
        finally:
            sys.stdout = sys.__stdout__
    return {'out': res}


json.dumps(_judge())
