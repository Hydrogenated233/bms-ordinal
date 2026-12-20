function createBM4Library() {
"use strict";
var BM4 = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/index.ts
  var index_exports = {};
  __export(index_exports, {
    BM4: () => BM4,
    BMSOrdinal: () => BM4,
    default: () => BM4
  });

  // src/bm4.ts
  var MAX_CELLS = 1e6;
  function checkSize(width, height) {
    if (width > Math.floor(MAX_CELLS / height))
      throw new RangeError("BM4 materialization exceeds 1,000,000 cells");
  }
  __name(checkSize, "checkSize");
  function read(input) {
    let rows;
    if (typeof input === "string") {
      const text = input.replaceAll("\uFF08", "(").replaceAll("\uFF09", ")").replaceAll("\uFF0C", ",").trim();
      if (text === "0") return [];
      if (/^0+\s+\d+(?:\s+\d+)*$/.test(text)) rows = text.split(/\s+/).map((c) => Array.from(c, Number));
      else if (!/^(?:\(\s*(?:\d+(?:\s*,\s*\d+)*\s*)?\)\s*(?:,\s*)?)+$/.test(text) || text.endsWith(","))
        throw new SyntaxError("Expected BM4 columns such as ()(1,1)(2,2,1)");
      else
        rows = Array.from(
          text.matchAll(/\(([^()]*)\)/g),
          (m) => m[1].trim() ? m[1].split(",").map(Number) : []
        );
    } else rows = input;
    if (!Array.isArray(rows)) throw new TypeError("Expected an array of columns");
    let height = 1;
    for (const col of rows) {
      if (!Array.isArray(col)) throw new TypeError("Expected a BM4 column");
      height = Math.max(height, col.length);
    }
    checkSize(rows.length, height);
    return rows.map(
      (col, i) => Array.from({ length: height }, (_, r) => {
        const x = r < col.length ? col[r] : 0;
        if (!Number.isSafeInteger(x) || x < 0 || x > i)
          throw new RangeError(`Invalid value at column ${i + 1}, row ${r + 1}`);
        return x;
      })
    );
  }
  __name(read, "read");
  function depths(p) {
    const d = [];
    for (const col of p) d.push(col.map((u, r) => u ? d[u - 1][r] + 1 : 0));
    return d;
  }
  __name(depths, "depths");
  function parents(d, expected) {
    const p = [];
    for (const [i, col] of d.entries()) {
      let u = i;
      const addresses = [];
      for (const [r, x] of col.entries()) {
        if (!x) u = 0;
        while (u && d[u - 1][r] >= x) u = p[u - 1][Math.max(0, r - 1)];
        if (x !== (u ? d[u - 1][r] + 1 : 0) || expected && expected[i][r] !== u)
          throw new RangeError(`Invalid BM4 parent or depth at column ${i + 1}, row ${r + 1}`);
        addresses.push(u);
      }
      p.push(addresses);
    }
    return p;
  }
  __name(parents, "parents");
  function control(col) {
    let top = col.length;
    while (top && !col[top - 1]) top--;
    return top;
  }
  __name(control, "control");
  function copy(p, { end, head }, i) {
    const r = control(head) - 1, root = head[r], width = end - root;
    const cycle = Math.floor((i - end) / width);
    const offset = (i - end) % width;
    if (!offset) return head.map((u, j) => j < r ? u + cycle * width : p[root - 1][j]);
    return p[root + offset - 1].map((u) => u >= root ? u + (cycle + 1) * width : u);
  }
  __name(copy, "copy");
  function expandBlock(p, count) {
    const end = p.length, head = p[end - 1];
    const root = head[control(head) - 1];
    if (!root) return p.slice(0, -1);
    const size = BigInt(root - 1) + count * BigInt(end - root);
    checkSize(size, head.length);
    const result = p.slice(0, count === 0n ? root - 1 : end - 1);
    while (result.length < size) result.push(copy(p, { end, head }, result.length + 1));
    return result;
  }
  __name(expandBlock, "expandBlock");
  function lower(p, c, r) {
    return c.slice(0, r).concat(p[c[r] - 1].slice(r));
  }
  __name(lower, "lower");
  function truncate(c, r) {
    return c.map((u, j) => j <= r ? u : 0);
  }
  __name(truncate, "truncate");
  function locate(p) {
    let gate;
    for (let i = 0; i < p.length; i++) {
      let target = p[i];
      let predicted = gate ? copy(p, gate, i + 1) : Array(target.length).fill(i);
      let critical;
      for (let r = 0; r < target.length; r++) {
        while (predicted[r] !== target[r]) {
          if (predicted[r] > target[r]) {
            gate = { end: i + 1, head: truncate(predicted, r) };
            predicted = lower(p, predicted, r);
          } else {
            critical = truncate(target, r);
            target = lower(p, target, r);
          }
        }
      }
      if (critical) {
        if (!gate) throw new Error("Missing BM4 expansion prefix");
        return { gate, critical, x: i + 1 };
      }
    }
  }
  __name(locate, "locate");
  function standard(p) {
    return !locate(p);
  }
  __name(standard, "standard");
  function prepare(p) {
    const highest = new Array(p.length + 1).fill(0);
    for (const col of p) for (let r = 0; col[r]; r++) highest[col[r]] = Math.max(highest[col[r]], r + 1);
    const splits = /* @__PURE__ */ new Map();
    for (const col of p) {
      for (let j = 2; j < col.length; j++) {
        for (let u = col[j - 2]; u > col[j - 1]; u = p[u - 1][j - 2]) {
          if (highest[u] > j && p[u - 1][j - 1] === col[j - 1]) {
            if (!splits.has(u)) splits.set(u, /* @__PURE__ */ new Set());
            splits.get(u).add(j);
          }
        }
      }
    }
    for (const a of [...splits.keys()].sort((a2, b) => b - a2)) {
      for (const r of [...splits.get(a)].sort((a2, b) => b - a2)) {
        checkSize(p.length + 1, p[0].length);
        let b = p.length;
        while (p[b - 1][r] !== a) b--;
        while (p[b - 1][0] > a) b = p[b - 1][0];
        let last2 = b;
        while (last2 < p.length && p[last2][0] >= b) last2++;
        const top = control(p[last2 - 1]);
        const keep = top <= r && p[last2 - 1][top - 1] === a ? top - 1 : -1;
        const q = p.slice(0, a);
        q.push(p[a - 1].map((u, j) => j < r ? a : u));
        for (let i = a; i < p.length; i++)
          q.push(
            p[i].map(
              (u, j) => u > a || u === a && (i + 1 < last2 || i + 1 === last2 && j !== keep) ? u + 1 : u
            )
          );
        p = q;
      }
    }
    return p;
  }
  __name(prepare, "prepare");
  function advance(p, { gate, critical, x }, fast) {
    const s = control(gate.head), a = gate.head[s - 1], w = gate.end - a;
    let v = x - (x - a) % w;
    if (v === x && control(critical) === s) v -= w;
    let q, first;
    if (s === 1) {
      q = p.slice(0, a - 1);
      first = v;
    } else {
      let b = x;
      while (p[b - 1][0] > a) b = p[b - 1][0];
      const original = p[x - 1];
      let col = original;
      let replay = false;
      if (v === x) {
        q = p.slice(0, a - 1);
        q.push(p[a - 1].slice(0, s).concat(original.slice(s)));
      } else {
        if (fast) {
          col = original;
        } else if (critical[control(critical) - 1] >= a) {
          col = critical;
        } else {
          const end = critical.findIndex((u) => u < a);
          for (let r = 0; r <= end; r++)
            while (col[r] >= (r === end ? a : critical[r] + 1)) col = lower(p, col, r);
        }
        const cap = col.findIndex((u) => u >= a && u < v);
        const top = control(col);
        replay = cap < 0 ? top < s && col[top - 1] === v : cap + 1 < top || col[cap] !== a;
        const mapped = col.map((u, j) => {
          if (cap >= 0 && j >= cap) return j === cap ? a : 0;
          return u >= v ? u - v + a : u;
        });
        q = p.slice(0, a + x - v - 1);
        q.push(mapped);
      }
      first = replay || col.some((u, j) => u !== original[j]) || p[x]?.[0] >= b ? b : x + 1;
      if (fast && p.slice(first - 1).some((c) => c.includes(a, s))) return void 0;
    }
    const delta = q.length + 1 - first;
    checkSize(p.length + delta, p[0].length);
    for (let i = first - 1; i < p.length; i++) q.push(p[i].map((u) => u >= first ? u + delta : u));
    return q;
  }
  __name(advance, "advance");
  function normalize(p) {
    if (standard(p)) return depths(p);
    const input = p;
    const n = p.length, h = p[0].length;
    const bound2 = 2 ** Math.min(32, n * (n - 1) / 2, (n - 1) * Math.max(1, h - 1));
    let fast = true;
    for (let work = 0; ; work += p.length * p[0].length) {
      if (work > 5e7) throw new RangeError("BM4 normalization work limit exceeded");
      const hit = locate(p);
      if (!hit) return depths(p);
      const next2 = advance(p, hit, fast);
      if (fast && (!next2 || next2.length > bound2)) {
        fast = false;
        p = prepare(input);
      } else {
        if (!next2) throw new Error("Invalid BM4 separation");
        p = next2;
      }
    }
  }
  __name(normalize, "normalize");

  // src/ocf.js
  var Z = [];
  var B = /* @__PURE__ */ __name((v = Z, x = Z) => [[v, x]], "B");
  var O = B();
  var W = B(Z, O);
  var U = B(O);
  var E = B(Z, U);
  var BO = B(Z, B(W));
  var ticks = 0;
  var bound = 18e6;
  function step(n = 1) {
    if ((ticks += n) > bound) throw Error("\u8D85\u8FC7\u5355\u9879\u8FD0\u7B97\u9884\u7B97\uFF0C\u672A\u7ED9\u51FA\u672A\u7ECF\u6838\u9A8C\u7684\u7ED3\u679C\u3002");
  }
  __name(step, "step");
  function need(c, m = "\u8868\u8FBE\u5F0F\u4E0D\u7B26\u5408\u6240\u9009\u4F53\u7CFB\u7684\u6807\u51C6\u5F0F\u89C4\u5219\u3002") {
    if (!c) throw Error(m);
  }
  __name(need, "need");
  var last = /* @__PURE__ */ __name((x) => x[x.length - 1], "last");
  function cmp(x, y) {
    if (x === y) return 0;
    if (typeof x === "number") return x - y;
    step();
    for (let i = 0; i < Math.min(x.length, y.length); i++) {
      let d = cmp(x[i], y[i]);
      if (d) return d;
    }
    return x.length - y.length;
  }
  __name(cmp, "cmp");
  var eq = /* @__PURE__ */ __name((x, y) => cmp(x, y) === 0, "eq");
  var lt = /* @__PURE__ */ __name((x, y) => cmp(x, y) < 0, "lt");
  var one = /* @__PURE__ */ __name((x) => eq(x, O), "one");
  var finite = /* @__PURE__ */ __name((x) => !x.length || eq(x[0], O[0]), "finite");
  var scc = /* @__PURE__ */ __name((x) => x.length && eq(last(x), O[0]), "scc");
  var next = /* @__PURE__ */ __name((x) => x.concat(O), "next");
  function nat(n) {
    need(Number.isSafeInteger(n) && n >= 0 && n <= 12e3, "\u81EA\u7136\u6570\u8D85\u51FA\u5C55\u5F00\u4E0A\u9650 12000\u3002");
    step(n);
    return Array(n).fill(O[0]);
  }
  __name(nat, "nat");
  function plus(x, y) {
    if (!y.length) return x;
    let i = x.length;
    while (i && lt(x[i - 1], y[0])) i--;
    step(i + y.length);
    return x.slice(0, i).concat(y);
  }
  __name(plus, "plus");
  function sub(x, y) {
    let i = 0;
    while (i < x.length && i < y.length && eq(x[i], y[i])) i++;
    need(i === y.length || i < x.length && lt(y[i], x[i]), "\u5DE6\u51CF\u6CD5\u6CA1\u6709\u5B9A\u4E49\u3002");
    return x.slice(i);
  }
  __name(sub, "sub");
  function part(x, p) {
    let i = 0;
    while (i < x.length && p(x[i])) i++;
    return [x.slice(0, i), x.slice(i)];
  }
  __name(part, "part");
  var hi = /* @__PURE__ */ __name((x, v) => part(x, (p) => lt(v, p[0])), "hi");
  var drop1 = /* @__PURE__ */ __name((x) => finite(x) ? x.slice(1) : x, "drop1");
  function logp([v, y]) {
    let [h, q] = hi(y, v);
    return !v.length && !h.length ? q : plus(B(v, h), q);
  }
  __name(logp, "logp");
  function powW(x) {
    if (lt(x, E)) return B(Z, x);
    let [v, y] = x[0], h = hi(y, v)[0];
    return B(v, h.concat(sub(x, B(v, h))));
  }
  __name(powW, "powW");
  function mul(x, y) {
    if (!x.length || !y.length) return Z;
    let a = logp(x[0]), out = [];
    for (let p of y) {
      if (eq(p, O[0])) out = plus(out, x);
      else out.push(powW(plus(a, logp(p)))[0]);
      need(out.length <= 16e3, "\u4E58\u6CD5\u5C55\u5F00\u8FC7\u957F\u3002");
    }
    return out;
  }
  __name(mul, "mul");
  function power(x, y) {
    if (!y.length) return O;
    if (!x.length || one(x)) return x;
    if (x.length === 1) return powW(mul(logp(x[0]), y));
    let [lim, f] = part(y, (p) => !eq(p, O[0])), q = O;
    if (lim.length) {
      if (finite(x)) {
        let div = lim.map((p) => powW(drop1(logp(p)))[0]);
        q = powW(div);
      } else q = powW(mul(logp(x[0]), lim));
    }
    for (let i = 0; i < f.length; i++) q = mul(q, x);
    return q;
  }
  __name(power, "power");
  function closed(x, v, lim) {
    for (const [u, y] of x) {
      step();
      if (!lt(u, v) && (!lt(y, lim) || !closed(u, v, lim) || !closed(y, v, lim))) return false;
    }
    return true;
  }
  __name(closed, "closed");
  function stdB(x, seen = /* @__PURE__ */ new Set()) {
    if (seen.has(x)) return true;
    seen.add(x);
    for (let i = 0; i < x.length; i++) {
      step();
      let [v, y] = x[i];
      if (i && lt(x[i - 1], x[i]) || !stdB(v, seen) || !stdB(y, seen) || !closed(y, v, y)) return false;
    }
    return true;
  }
  __name(stdB, "stdB");
  function validB(x) {
    need(!x.length || !x[0][0].length, "\u9876\u5C42\u5FC5\u987B\u662F\u53EF\u6570\u9879\uFF0C\u03A9 \u53CA\u66F4\u9AD8\u57FA\u6570\u53EA\u53EF\u5728\u5F0F\u5185\u51FA\u73B0\u3002");
    need(stdB(x), "\u672A\u901A\u8FC7 BOCF \u6807\u51C6\u5F0F\u68C0\u67E5\u3002\u8BF7\u6838\u5BF9\u52A0\u6570\u987A\u5E8F\u548C \u03C8 \u7684\u95ED\u5305\u6761\u4EF6\u3002");
    return x;
  }
  __name(validB, "validB");
  function contract(v, x) {
    let out = [];
    for (const p of x) {
      let [u, y] = p;
      step();
      if (!lt(u, v) && lt(out, y)) {
        const [h, q] = hi(y, u);
        if (h.length && lt(out, h)) {
          out = h.slice();
          if (!q.length) continue;
        }
      }
      out = plus(out, [p]);
    }
    return B(v, out);
  }
  __name(contract, "contract");
  function collapse(x) {
    let a = [];
    for (let [v, y] of x) a = plus(a, contract(v, collapse(y)));
    return a;
  }
  __name(collapse, "collapse");
  function expandLayers(x, top = 0) {
    let a = 0;
    while (a < x.length && lt(nat(top), x[a][0])) a++;
    if (a) {
      need(top > 0 && top < 520, "\u8D85\u51FA\u6709\u9650\u5C42\u5C55\u5F00\u8303\u56F4\u3002");
      let h = x.slice(0, a), r = x.slice(a);
      if (!r.length || !eq(r[0][0], nat(top)) || !lt(h, r[0][1])) x = B(nat(top), h).concat(r);
      else {
        need(lt(h, r[0][1]));
        x = r;
      }
    }
    return x.map(([v, y]) => {
      need(finite(v), "\u51FA\u73B0\u975E\u6709\u9650\u4E0B\u6807\u3002");
      return [v, expandLayers(y, v.length + 1)];
    });
  }
  __name(expandLayers, "expandLayers");
  function groups(s, start = 0, end = s.length, visit) {
    let i = start;
    while (i < end) {
      let j = i + 1;
      while (j < end && s[j] > s[i]) {
        step();
        j++;
      }
      visit(i, j);
      i = j;
    }
  }
  __name(groups, "groups");
  function deltaRead(s, l = 0, r = s.length, k = 0) {
    let t = [];
    groups(s, l, r, (i, j) => {
      need(s[i] > k);
      t.push([nat(s[i] - k - 1), deltaRead(s, i + 1, j, s[i])]);
    });
    return t;
  }
  __name(deltaRead, "deltaRead");
  function deltaWrite(x, k = 0, out = []) {
    for (let [v, y] of x) {
      need(finite(v), "\u4E0B\u6807\u8D85\u51FA\u6709\u9650\u5C42\u3002");
      let h = k + v.length + 1;
      out.push(h);
      deltaWrite(y, h, out);
    }
    return out;
  }
  __name(deltaWrite, "deltaWrite");
  function roof(s) {
    let template = /* @__PURE__ */ __name(() => Infinity, "template");
    for (let i = 1; i < s.length; i++) {
      let bound2 = template(i);
      need(s[i] >= 1 && s[i] <= bound2, "0-Y prefix exceeds expansion");
      if (s[i] < bound2) template = yTemplate(s.slice(0, i).concat(s[i] + 1));
    }
    return template(s.length);
  }
  __name(roof, "roof");
  function mountain(s) {
    let n = s.length, c = s.slice(), p = s.map((_, i) => i - 1), A = [], M = s.map(() => []);
    for (let row = 0; row <= 4; row++) {
      let vals = [], parents2 = [], active = false;
      for (let i = 0; i < n; i++) {
        let j = p[i];
        while (j >= 0 && c[j] >= c[i]) {
          step();
          j = p[j];
        }
        p[i] = j;
        parents2.push(j);
        M[i].push(j >= 0 ? M[j][row] + 1 : 0);
        vals.push(j < 0 ? 1 : c[i] - c[j]);
        if (j >= 0) active = true;
      }
      A.push({ val: c, p: parents2 });
      if (!active) return { M, A };
      c = vals;
    }
    throw Error("\u5C71\u8109\u9AD8\u5EA6\u8D85\u8FC7 EBO \u8303\u56F4\u3002");
  }
  __name(mountain, "mountain");
  function yTemplate(src) {
    let { A } = mountain(src), end = src.length - 1, h = 0;
    while (A[h].p[end] >= 0) h++;
    need(h > 0);
    let r = A[h - 1].p[end], len = end - r, built = end, D = A.map((row) => row.val.slice(0, end));
    return (j) => {
      while (built <= j) {
        let i = r + (built - r) % len;
        for (let k = A.length - 1; k >= 0; k--) {
          let row = A[k], p = row.p[i], b = built;
          if (i === r && k < h - 1) p = b - end + row.p[end];
          else if (p >= r) p += b - i;
          D[k][b] = p < 0 ? row.val[i] : D[k + 1][b] + D[k][p];
        }
        built++;
        step(A.length);
      }
      return D[0][j];
    };
  }
  __name(yTemplate, "yTemplate");
  var yCut = [1, 4, 7, 9, 5];
  function highY(s) {
    let M = mountain(s).M, n = M.length;
    let f = [], g = [], up = [], used = /* @__PURE__ */ new Set(), children = Array.from({ length: n }, () => []), roots = [];
    for (let i = 0; i < n; i++) {
      let [a2, b, c] = M[i], j = i - 1;
      while (j >= 0 && M[j][0] >= a2) j = f[j];
      f.push(j);
      if (j < 0) roots.push(i);
      else children[j].push(i);
      while (j >= 0 && M[j][1] >= b) j = f[j];
      g.push(j);
    }
    for (let i = 0; i < n; i++) {
      let match = function(j) {
        return g[j] === p && M[j][0] === M[p][0] + 1 && M[j][1] === b && M[j][2] === M[p][2] + 1;
      };
      __name(match, "match");
      let [a2, b, c] = M[i], p = g[i];
      if (!b || c || i === n - 1 || p < 0) continue;
      if (match(i + 1)) up[i] = i + 1;
      else
        for (let j = f[i]; j >= 0; j = f[j])
          if (match(j) && M[i + 1][0] > M[j][0]) {
            up[i] = j;
            break;
          }
      if (up[i] != null) used.add(up[i]);
    }
    function flag(i, j) {
      return M[i][1] === M[j][1] && M[j][2] === 1;
    }
    __name(flag, "flag");
    let ind = [], val = [];
    function label(i) {
      step();
      need(ind[i] !== null, "Cyclic 0-Y label");
      if (ind[i]) return ind[i];
      if (!M[i][1]) return Z;
      ind[i] = null;
      let k = label(g[i]), d = O;
      if (!M[i][2]) {
        if (up[i] != null) d = [last(label(up[i]))];
      } else {
        for (let j of children[i])
          if (flag(i, j)) {
            let h = [];
            for (let a2 of children[j]) h = plus(h, node(a2));
            d = plus(d, powW(h));
          }
        d = powW(d);
      }
      return ind[i] = plus(k, d);
    }
    __name(label, "label");
    function node(i) {
      step();
      if (val[i]) return val[i];
      let x = [];
      for (let j of children[i]) {
        if (flag(i, j) || used.has(j) && (!children[j].length || flag(j, last(children[j])))) continue;
        x = plus(x, node(j));
      }
      return val[i] = contract(label(i), x);
    }
    __name(node, "node");
    let a = Z;
    for (let j of roots) a = plus(a, node(j));
    return a;
  }
  __name(highY, "highY");
  function yRead(s) {
    return s.length >= 2 && s[1] === 4 ? highY(s) : collapse(deltaRead(s));
  }
  __name(yRead, "yRead");
  function yWrite(x) {
    if (lt(x, BO)) return deltaWrite(expandLayers(x));
    let s = [1, 4], a = BO;
    while (!eq(a, x)) {
      need(s.length < 650, "0-Y \u9006\u5411\u641C\u7D22\u8D85\u8FC7 650 \u9879\u3002");
      let l = 1, r = roof(s), best = null;
      if (eq(s, yCut.slice(0, s.length))) r = Math.min(r, yCut[s.length] - (s.length === 4 ? 1 : 0));
      while (l <= r) {
        let m = Math.floor((l + r) / 2), t = s.concat(m), y = yRead(t);
        need(stdB(y) && lt(a, y), "0-Y \u5019\u9009\u672A\u901A\u8FC7\u6807\u51C6\u6027\u6216\u9012\u589E\u68C0\u67E5\u3002");
        let d = cmp(y, x);
        if (!d) return t;
        if (d < 0) {
          best = [t, y];
          l = m + 1;
        } else r = m - 1;
      }
      need(best, "\u672A\u627E\u5230\u901A\u8FC7\u9A8C\u8BC1\u7684 0-Y \u9006\u50CF\u3002");
      [s, a] = best;
    }
    return s;
  }
  __name(yWrite, "yWrite");
  function bmsTrim(a) {
    let k = a.length;
    while (k > 0 && a[k - 1] === 0) k--;
    return a.slice(0, k);
  }
  __name(bmsTrim, "bmsTrim");
  function bmsSame(A, B2) {
    let a = A.map(bmsTrim), b = B2.map(bmsTrim), n = Math.max(0, ...a.map((c) => c.length), ...b.map((c) => c.length));
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++)
      for (let j = 0; j < n; j++) if ((a[i][j] ?? 0) !== (b[i][j] ?? 0)) return false;
    return true;
  }
  __name(bmsSame, "bmsSame");
  function bmsParents(M) {
    let P = [];
    for (let n = 0; n < M.length; n++) {
      P.push([]);
      for (let r = 0; r < M[n].length; r++) {
        let i = r > 0 ? P[n][r - 1] : n - 1;
        while (i >= 0) {
          step();
          if ((M[i]?.[r] ?? 0) < M[n][r]) break;
          i = r > 0 ? P[i][r - 1] : i - 1;
        }
        if (!(i >= 0)) break;
        P[n].push(i);
      }
    }
    return P;
  }
  __name(bmsParents, "bmsParents");
  function bmsHeight(M) {
    let P = bmsParents(M), rows = Math.max(0, ...M.map((c) => c.length)) + 1, H = [];
    for (let i = 0; i < M.length; i++) {
      H.push([]);
      for (let r = rows - 1; r >= 0; r--) {
        if (r >= P[i].length || P[i][r] < 0) H[i][r] = 1;
        else {
          step();
          H[i][r] = (H[i][r + 1] ?? 1) + (H[P[i][r]][r] ?? 1);
        }
      }
    }
    return H;
  }
  __name(bmsHeight, "bmsHeight");
  function bmsToY(M) {
    return bmsHeight(M).map((c) => c[0]);
  }
  __name(bmsToY, "bmsToY");
  function yToBms(s) {
    let P = s.map(() => []), V = s.map((v) => [v]), M = s.map(() => []);
    for (let i = 0; i < 2e3; i++) {
      let grown = false;
      for (let o = 0; o < s.length; o++) {
        step();
        if (V[o][i] === 1) {
          V[o].push(1);
          continue;
        }
        let p = i === 0 ? o - 1 : P[o][i - 1];
        while (p >= 0 && !(V[o][i] > V[p][i])) {
          step();
          p = i === 0 ? p - 1 : P[p][i - 1];
        }
        need(p >= 0, "\u8BE5 0-Y \u5E8F\u5217\u4E0D\u6784\u6210\u5408\u6CD5\u7684 BMS \u5C71\u8109\u3002");
        P[o].push(p);
        V[o].push(V[o][i] - V[p][i]);
        M[o].push((M[p][i] ?? 0) + 1);
        grown = true;
      }
      if (!grown) return M;
    }
    throw Error("BMS \u5C71\u8109\u7684\u6DF1\u5EA6\u8D85\u8FC7 2000\u3002");
  }
  __name(yToBms, "yToBms");
  function unMad(v, h) {
    let out = [];
    for (let i = 0; i < h.length; ) {
      let [u, y] = h[i], c = B(u);
      step();
      if (!scc(u)) {
        out = plus(out, [h[i++]]);
        continue;
      }
      if (!lt(y, c)) {
        out = plus(out, B(u, sub(y, c)));
        i++;
        continue;
      }
      let tail = [];
      while (i < h.length && eq(h[i][0], u) && lt(h[i][1], c)) tail.push(powW(h[i++][1])[0]);
      let w = u.slice(0, -1);
      if (eq(w, v)) return out.length ? plus(out, tail) : drop1(tail);
      out = plus(out, B(w, h.slice(0, i)));
    }
    return out;
  }
  __name(unMad, "unMad");
  function mad(v, a) {
    let h = [], u = next(v), z = plus(O, a);
    for (let p of z) {
      step();
      let [k, y] = p;
      if (lt(k, u)) {
        h.push([u, logp(p)]);
        continue;
      }
      let [high, low] = hi(y, k);
      if (lt(h, high)) {
        h = high.slice();
        if (!low.length) continue;
      }
      h.push([k, scc(k) ? plus(B(k), y) : y]);
    }
    return B(v, h);
  }
  __name(mad, "mad");
  function mString(a) {
    let cache = /* @__PURE__ */ new Map();
    function show(x) {
      step();
      if (cache.has(x)) return cache.get(x);
      let s = compress(x, (p) => {
        let [v, y] = p, [h, r] = hi(y, v);
        if (!r.length && (v.length || h.length)) {
          const ix = v.length ? "[" + show(v) + "]" : "";
          if (!h.length) return one(v) ? "\u03A9" : "\u03A9" + ix;
          return "\u03C8M" + ix + "(" + show(unMad(v, h)) + ")";
        }
        let e = logp(p);
        return !e.length ? "1" : one(e) ? "\u03C9" : "\u03C9{" + show(e) + "}";
      });
      cache.set(x, s);
      return s;
    }
    __name(show, "show");
    return show(a);
  }
  __name(mString, "mString");
  function compress(x, fn) {
    if (!x.length) return "0";
    let parts = [], len = 0;
    for (let i = 0; i < x.length; ) {
      let j = i + 1;
      while (j < x.length && eq(x[i], x[j])) j++;
      let s = fn(x[i]);
      if (j - i > 1) s = s === "1" ? String(j - i) : s + "\xB7" + (j - i);
      len += s.length;
      need(len <= 1e5, "\u8F93\u51FA\u8D85\u8FC7 100000 \u5B57\u7B26\u3002");
      parts.push(s);
      i = j;
    }
    return parts.join("+");
  }
  __name(compress, "compress");
  function standardText(s) {
    return s.trim().replace(/[，、]/g, ",").replace(/（/g, "(").replace(/）/g, ")").replace(/；/g, ";").replace(/＋/g, "+").replace(/\\(?:left|right|,|!|;|quad|,)/g, "").replace(/\\(?:cdot|times)|[×⋅·]/g, "*").replace(/\\?Omega/g, "\u03A9").replace(/\\?omega/g, "\u03C9").replace(/\\?psi/gi, "\u03C8").replace(/\\?(?:var)?phi/gi, "\u03C6").replace(/([₀-₉]+)/g, (s2) => "_" + Array.from(s2, (x) => x.charCodeAt(0) - 8320).join("")).replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (s2) => "^" + Array.from(s2, (x) => "\u2070\xB9\xB2\xB3\u2074\u2075\u2076\u2077\u2078\u2079".indexOf(x)).join("")).replace(/\*\*/g, "^").replace(/ϕ/g, "\u03C6").replace(/₍/g, "(").replace(/₎/g, ")").replace(/\s+/g, "").replace(/[pP]/g, "\u03C8").replace(/w/g, "\u03C9").replace(/W/g, "\u03A9").replace(/f/g, "\u03C6").replace(/Ω\^(\d+|\{[^{}]*\})_(\d+|[ωΩ]|\{[^{}]*\})/g, "\u03A9_{$2}^{$1}");
  }
  __name(standardText, "standardText");
  function parseExpr(text, defaultPsi) {
    const bra = { "(": ")", "[": "]", "{": "}" };
    let i = 0;
    let notation = defaultPsi;
    let c = /* @__PURE__ */ __name(() => text[i], "c"), eat = /* @__PURE__ */ __name((z) => c() === z && (i++, true), "eat"), ok = /* @__PURE__ */ __name((v, m) => need(v, "\u7B2C " + (i + 1) + " \u4E2A\u5B57\u7B26\u9644\u8FD1" + m), "ok");
    function num() {
      let m = /^\d+/.exec(text.slice(i));
      ok(m, "\u9700\u8981\u81EA\u7136\u6570\u3002");
      i += m[0].length;
      let v = +m[0];
      ok(v <= 12e3, "\u7684\u6574\u6570\u8D85\u51FA 12000\u3002");
      return v;
    }
    __name(num, "num");
    function group() {
      let end = bra[c()];
      ok(end, "\u9700\u8981\u5DE6\u62EC\u53F7\u3002");
      i++;
      let a = sum();
      ok(eat(end), "\u7F3A\u5C11 " + end + "\u3002");
      return a;
    }
    __name(group, "group");
    function index() {
      if (bra[c()]) return group();
      return atom(true);
    }
    __name(index, "index");
    function atom(subscript = false) {
      step(5);
      if (bra[c()]) return group();
      if (/\d/.test(c() || "")) {
        return nat(num());
      }
      if (eat("\u03C9")) {
        if (c() === "{") return powW(group());
        return W;
      }
      if (eat("\u03A9")) {
        let v = O;
        if (eat("_")) v = index();
        else if (c() === "[") v = group();
        ok(v.length || notation !== "M", "\u7684 MOCF \u57FA\u6570\u4E0B\u6807\u5E94\u5927\u4E8E 0\u3002");
        return B(v);
      }
      if (eat("\u03C8")) {
        const outer = notation;
        if (eat("B")) notation = "B";
        else if (eat("M")) notation = "M";
        ok(notation, "\u7684 \u03C8 \u542B\u4E49\u4E0D\u660E\u786E\uFF0C\u8BF7\u5199 \u03C8B \u6216 \u03C8M\uFF0C\u6216\u8BBE\u7F6E defaultPsi\u3002");
        const madore = notation === "M";
        let v = Z, have = false, y;
        if (eat("_")) {
          v = index();
          have = true;
        } else if (c() === "[") {
          v = group();
          have = true;
        } else if (/\d/.test(c() || "") || c() === "\u03C9") {
          v = atom(true);
          have = true;
        }
        y = group();
        if (!have && bra[c()] && !subscript) {
          v = y;
          y = group();
        }
        notation = outer;
        if (madore) {
          let e = mad(v, y);
          ok(stdB(e) && eq(unMad(v, e[0][1]), y), "\u7684 MOCF \u53C2\u6570\u672A\u901A\u8FC7\u6807\u51C6\u6027\u68C0\u9A8C\u3002");
          return e;
        }
        let x2 = B(v, y);
        ok(closed(y, v, y), "\u7684 \u03C8 \u53C2\u6570\u8FDD\u53CD BOCF \u95ED\u5305\u6761\u4EF6\u3002");
        return x2;
      }
      ok(false, "\u51FA\u73B0\u4E86\u65E0\u6CD5\u8BC6\u522B\u7684\u5B57\u7B26\u6216\u7F3A\u5C11\u53C2\u6570\u3002");
    }
    __name(atom, "atom");
    function factor(exponent = false) {
      let isOmega = c() === "\u03C9" || c() === "\u03A9", x2 = atom();
      if ((!exponent || isOmega) && /\d/.test(c() || "")) x2 = mul(x2, nat(num()));
      if (eat("^")) return power(x2, factor(true));
      return x2;
    }
    __name(factor, "factor");
    function product() {
      let x2 = factor();
      while (eat("*") || /[ψΩω0-9]/.test(c() || "")) x2 = mul(x2, factor());
      return x2;
    }
    __name(product, "product");
    function sum() {
      let x2 = product();
      while (eat("+")) {
        let y = product();
        ok(!x2.length || !y.length || !lt(last(x2), y[0]), "\u52A0\u6570\u6CA1\u6709\u6309\u975E\u589E\u987A\u5E8F\u6392\u5217\u3002");
        x2 = x2.concat(y);
        step(x2.length);
        ok(x2.length <= 16e3, "\u7684\u52A0\u6CD5\u5C55\u5F00\u8FC7\u957F\u3002");
      }
      return x2;
    }
    __name(sum, "sum");
    let x = sum();
    ok(i === text.length, "\u51FA\u73B0\u4E86\u672A\u8BFB\u53D6\u7684\u7B26\u53F7 \u201C" + text.slice(i, i + 8) + "\u201D\u3002");
    return x;
  }
  __name(parseExpr, "parseExpr");
  function printB(x) {
    let memo = /* @__PURE__ */ new Map();
    function show(x2) {
      if (memo.has(x2)) return memo.get(x2);
      step();
      let s = compress(x2, ([v, y]) => {
        if (!y.length && !v.length) return "1";
        const ix = !v.length ? "" : finite(v) ? "_" + v.length : "_{" + show(v) + "}";
        if (!y.length) return one(v) ? "\u03A9" : "\u03A9" + ix;
        if (!v.length && one(y)) return "\u03C9";
        return "\u03C8B" + ix + "(" + show(y) + ")";
      });
      memo.set(x2, s);
      return s;
    }
    __name(show, "show");
    return show(x);
  }
  __name(printB, "printB");
  function decode(matrix) {
    if (!matrix.length) return Z;
    const columns = matrix.map(bmsTrim);
    const s = bmsToY(columns);
    need(lt(s, yCut), "EBO is an exclusive upper bound");
    roof(s);
    need(bmsSame(yToBms(s), columns), "BM4 / 0-Y round trip failed");
    return validB(yRead(s));
  }
  __name(decode, "decode");
  function checked(mode, fn) {
    ticks = 0;
    try {
      return fn();
    } catch (err) {
      throw new RangeError(mode + ": " + err.message, { cause: err });
    }
  }
  __name(checked, "checked");
  function formatOCF(matrix, mode) {
    return checked(mode, () => {
      const x = decode(matrix);
      const text = mode === "MOCF" ? mString(x) : printB(x).replaceAll("\xB7", "\xD7");
      need(text.length <= 1e5, "Output exceeds 100000 characters");
      const y = validB(parseExpr(standardText(text)));
      need(eq(x, y), "Notation round trip failed");
      return text;
    });
  }
  __name(formatOCF, "formatOCF");
  function fromOCF(source, defaultPsi) {
    return checked("OCF", () => {
      need(defaultPsi === void 0 || defaultPsi === "B" || defaultPsi === "M", "Expected defaultPsi B or M");
      need(typeof source === "string" && source.length <= 1e5, "Expected at most 100000 characters");
      const x = validB(parseExpr(standardText(source), defaultPsi));
      const s = yWrite(x);
      need(s.length <= 1800 && lt(s, yCut), "Only matrices of up to 1800 columns below EBO are supported");
      const matrix = yToBms(s);
      need(eq(decode(matrix), x), "OCF \u2192 BM4 \u2192 OCF round trip failed");
      return matrix;
    });
  }
  __name(fromOCF, "fromOCF");

  // src/index.ts
  function checkOffset(offset) {
    if (offset !== 0 && offset !== 1) throw new RangeError("Expected offset 0 or 1");
    return offset;
  }
  __name(checkOffset, "checkOffset");
  function compareBase(a, b) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      for (let j = 0; j < Math.max(a[i].length, b[i].length); j++) {
        const d = (a[i][j] ?? 0) - (b[i][j] ?? 0);
        if (d) return d < 0 ? -1 : 1;
      }
    }
    return a.length === b.length ? 0 : a.length < b.length ? -1 : 1;
  }
  __name(compareBase, "compareBase");
  function minimalBase(base) {
    let height = 1;
    for (const col of base) {
      height = Math.max(height, control(col));
      if (height === col.length) return base;
    }
    return base.map((col) => col.slice(0, height));
  }
  __name(minimalBase, "minimalBase");
  function collect(d) {
    const terms = [];
    for (let i = 0; i < d.length; ) {
      let end = i + 1;
      while (end < d.length && d[end][0]) end++;
      const base = d.slice(i, end);
      const last2 = terms.at(-1);
      if (last2 && compareBase(last2.base, base) === 0) last2.count++;
      else terms.push({ base: minimalBase(base), count: 1n });
      i = end;
    }
    return terms;
  }
  __name(collect, "collect");
  function nat2(value) {
    if (typeof value !== "bigint" && !Number.isSafeInteger(value) || value < 0)
      throw new RangeError("Expected a nonnegative safe integer or bigint");
    return BigInt(value);
  }
  __name(nat2, "nat");
  function integerLog(value, base) {
    if (value < base) return 0n;
    if (base === 2n) return BigInt(value.toString(2).length - 1);
    const powers = [base];
    for (let p = base; p <= value / p; ) {
      p *= p;
      powers.push(p);
    }
    let result = 0n;
    for (let i = powers.length - 1; i >= 0; i--) {
      result *= 2n;
      if (powers[i] <= value) {
        value /= powers[i];
        result++;
      }
    }
    return result;
  }
  __name(integerLog, "integerLog");
  function pad(c, height) {
    return c.concat(Array(height - c.length).fill(0));
  }
  __name(pad, "pad");
  function format(d) {
    return d.map((c) => "(" + c.join(",") + ")").join("") || "0";
  }
  __name(format, "format");
  var BM4 = class _BM4 {
    static {
      __name(this, "BM4");
    }
    #terms = [];
    get height() {
      return this.#terms.reduce((h, t) => Math.max(h, t.base[0].length), 1);
    }
    static #make(terms) {
      const result = new _BM4();
      result.#terms = terms;
      return result;
    }
    constructor(value = 0) {
      if (value instanceof _BM4) {
        this.#terms = value.#terms;
      } else if (typeof value === "number" || typeof value === "bigint" || typeof value === "string" && /^\d+$/.test(value.trim())) {
        const count = nat2(typeof value === "string" ? BigInt(value) : value);
        if (count) this.#terms = [{ base: [[0]], count }];
      } else if (typeof value === "string" && !/^\s*(?:[(（][\s0-9(),，（）]*|0+[\d\s]*)$/.test(value)) {
        this.#terms = parseExpression(value).#terms;
      } else {
        this.#terms = collect(normalize(parents(read(value))));
      }
      Object.freeze(this);
    }
    static fromParents(value) {
      const p = read(value);
      const d = depths(p);
      parents(d, p);
      return _BM4.#make(collect(normalize(p)));
    }
    static isStandard(value) {
      return standard(parents(read(value)));
    }
    get width() {
      return this.#terms.reduce((n, t) => n + BigInt(t.base.length) * t.count, 0n);
    }
    toArray() {
      const height = this.height;
      checkSize(this.width, height);
      const d = [];
      for (const { base, count } of this.#terms) {
        for (let i = 0; i < Number(count); i++) {
          for (const c of base) d.push(pad(c, height));
        }
      }
      return d;
    }
    toParents() {
      return parents(this.toArray());
    }
    /** Canonical BM4. Beyond the materialization limit use exact repeated terms. */
    toBMS() {
      const height = this.height;
      if (this.width * BigInt(height) > MAX_CELLS) return this.#compressed();
      if (this.isZero()) return "0";
      return this.#terms.map(({ base, count }) => format(base.map((c) => pad(c, height))).repeat(Number(count))).join("");
    }
    isZero() {
      return this.#terms.length === 0;
    }
    isFinite() {
      return this.isZero() || this.#terms[0].base.length === 1;
    }
    isSuccessor() {
      return this.#terms.at(-1)?.base.length === 1;
    }
    isLimit() {
      return !this.isZero() && !this.isSuccessor();
    }
    toBigInt() {
      if (!this.isFinite()) throw new RangeError("Infinite ordinal");
      return this.#terms[0]?.count ?? 0n;
    }
    static #fsOffset = 0;
    static get fsOffset() {
      return _BM4.#fsOffset;
    }
    /** Set the default for future fs and expand calls, including existing instances. */
    static setFSOffset(offset) {
      _BM4.#fsOffset = checkOffset(offset);
    }
    /** ω[n] = n + offset. An explicit offset overrides the default for this call only. */
    fs(n, { offset = _BM4.fsOffset } = {}) {
      const count = nat2(n) + BigInt(checkOffset(offset));
      if (this.isZero()) return this;
      const { base, count: copies } = this.#terms.at(-1);
      const terms = this.#terms.slice(0, -1);
      if (copies > 1n) terms.push({ base, count: copies - 1n });
      const last2 = base[base.length - 1];
      if (last2[0] === 1 && !last2[1]) {
        if (count) terms.push({ base: base.slice(0, -1), count });
      } else if (base.length > 1) {
        const expanded = depths(expandBlock(parents(base), count));
        for (const term of collect(expanded)) terms.push(term);
      }
      return _BM4.#make(terms);
    }
    expand(n, options) {
      return this.fs(n, options);
    }
    static ZERO = new _BM4(0);
    static ONE = new _BM4(1);
    static OMEGA = new _BM4("()(1)");
    static EPSILON_0 = new _BM4("()(1,1)");
    static EBO = new _BM4("0 111 211 31 2");
    /** Parse a countable OCF expression. A ψB or ψM tag overrides the enclosing notation. */
    static fromOCF(source, { defaultPsi } = {}) {
      const matrix = fromOCF(source, defaultPsi);
      if (!_BM4.isStandard(matrix)) throw new RangeError("OCF produced nonstandard BM4");
      return new _BM4(matrix);
    }
    #formatOCF(mode) {
      if (this.gte(_BM4.EBO)) throw new RangeError(mode + " requires \u03B1 < EBO");
      if (this.width > 1800n) throw new RangeError(mode + " exceeds 1800 BM4 columns");
      return formatOCF(this.toArray(), mode);
    }
    /** Canonical BOCF, with ψB and underscore subscripts. */
    toBOCF() {
      return this.#formatOCF("BOCF");
    }
    /** Canonical MOCF, with ψM and bracketed subscripts. */
    toMOCF() {
      return this.#formatOCF("MOCF");
    }
    static from(value) {
      return value instanceof _BM4 ? value : new _BM4(value);
    }
    static normalize(value) {
      return _BM4.from(value);
    }
    cmp(value) {
      const a = this.#terms, b = _BM4.from(value).#terms;
      for (let i = 0; i < Math.min(a.length, b.length); i++) {
        const order = compareBase(a[i].base, b[i].base);
        if (order) return order;
        if (a[i].count !== b[i].count) return a[i].count < b[i].count ? -1 : 1;
      }
      return a.length === b.length ? 0 : a.length < b.length ? -1 : 1;
    }
    eq(b) {
      return this.cmp(b) === 0;
    }
    neq(b) {
      return this.cmp(b) !== 0;
    }
    lt(b) {
      return this.cmp(b) < 0;
    }
    lte(b) {
      return this.cmp(b) <= 0;
    }
    gt(b) {
      return this.cmp(b) > 0;
    }
    gte(b) {
      return this.cmp(b) >= 0;
    }
    min(...values) {
      let best = this;
      for (const value of values) {
        const b = _BM4.from(value);
        if (b.lt(best)) best = b;
      }
      return best;
    }
    max(...values) {
      let best = this;
      for (const value of values) {
        const b = _BM4.from(value);
        if (b.gt(best)) best = b;
      }
      return best;
    }
    add(value) {
      const b = _BM4.from(value);
      if (!b.#terms.length) return this;
      const head = b.#terms[0];
      let end = this.#terms.length;
      while (end && compareBase(this.#terms[end - 1].base, head.base) < 0) end--;
      const kept = this.#terms.slice(0, end);
      if (end && !compareBase(kept[end - 1].base, head.base)) {
        kept[end - 1] = { base: head.base, count: kept[end - 1].count + head.count };
        return _BM4.#make(kept.concat(b.#terms.slice(1)));
      }
      return _BM4.#make(kept.concat(b.#terms));
    }
    /** Hessenberg sum. Merge both decreasing lists, adding equal coefficients. */
    naturalAdd(value) {
      const b = _BM4.from(value);
      const left = this.#terms, right = b.#terms, terms = [];
      let i = 0, j = 0;
      while (i < left.length && j < right.length) {
        const order = compareBase(left[i].base, right[j].base);
        if (order > 0) terms.push(left[i++]);
        else if (order < 0) terms.push(right[j++]);
        else {
          terms.push({ base: left[i].base, count: left[i].count + right[j].count });
          i++;
          j++;
        }
      }
      return _BM4.#make(terms.concat(left.slice(i), right.slice(j)));
    }
    static cmp(a, b) {
      return _BM4.from(a).cmp(b);
    }
    static eq(a, b) {
      return _BM4.from(a).eq(b);
    }
    static neq(a, b) {
      return _BM4.from(a).neq(b);
    }
    static lt(a, b) {
      return _BM4.from(a).lt(b);
    }
    static lte(a, b) {
      return _BM4.from(a).lte(b);
    }
    static gt(a, b) {
      return _BM4.from(a).gt(b);
    }
    static gte(a, b) {
      return _BM4.from(a).gte(b);
    }
    static min(a, ...rest) {
      return _BM4.from(a).min(...rest);
    }
    static max(a, ...rest) {
      return _BM4.from(a).max(...rest);
    }
    naturalSum(value) {
      return this.naturalAdd(value);
    }
    static naturalSum(a, b) {
      return _BM4.from(a).naturalAdd(b);
    }
    static add(a, b) {
      return _BM4.from(a).add(b);
    }
    static naturalAdd(a, b) {
      return _BM4.from(a).naturalAdd(b);
    }
    // A principal term without a (1,0,...) child above 1 is a fixed point.
    // Otherwise the suffix starting at the first such child is the lifted
    // remainder of the exponent. Its prefix contributes a fixed point or 0.
    static #exponent(base) {
      if (base.length === 1) return _BM4.ZERO;
      const cut = base.findIndex((c) => c[0] === 1 && !c[1]);
      if (cut < 0) return _BM4.#make([{ base, count: 1n }]);
      const suffix = base.slice(cut).map(([x, ...rest]) => [x - 1, ...rest]);
      const tail = new _BM4(suffix);
      if (cut === 1) return tail;
      return _BM4.#make([{ base: minimalBase(base.slice(0, cut)), count: 1n }]).add(tail);
    }
    /** Largest exponent in Cantor normal form. */
    logOmega() {
      if (this.isZero()) throw new RangeError("Zero has no leading exponent");
      return _BM4.#exponent(this.#terms[0].base);
    }
    // Solve prefix + x = this for prefix < this. A smaller unmatched
    // term of prefix is absorbed by the remaining suffix of this.
    #removePrefix(prefix) {
      let i = 0;
      for (const term of prefix.#terms) {
        const { base, count } = this.#terms[i];
        if (compareBase(base, term.base) !== 0) break;
        if (count !== term.count) {
          const rest = this.#terms.slice(i);
          rest[0] = { base, count: count - term.count };
          return _BM4.#make(rest);
        }
        i++;
      }
      return i ? _BM4.#make(this.#terms.slice(i)) : this;
    }
    // Largest q with divisor·q <= this, for the two leading exponents.
    #divideDegree(divisor) {
      const head = divisor.#terms[0];
      const shift = divisor.logOmega();
      const terms = [];
      for (const term of this.#terms) {
        if (compareBase(term.base, head.base) <= 0) break;
        if (shift.isZero()) {
          terms.push(term);
        } else {
          const exponent = _BM4.#exponent(term.base);
          const beta = exponent.#removePrefix(shift);
          terms.push(beta === exponent ? term : { base: _BM4.#powerBase(beta), count: term.count });
        }
      }
      const i = terms.length;
      const next2 = this.#terms[i];
      let exact = !next2;
      let n = 0n;
      if (next2 && compareBase(next2.base, head.base) === 0) {
        n = next2.count / head.count;
        if (next2.count % head.count === 0n) {
          const tail = _BM4.#make(this.#terms.slice(i + 1));
          const order = tail.cmp(_BM4.#make(divisor.#terms.slice(1)));
          if (order < 0) n--;
          exact = order === 0;
        }
      }
      return { limit: _BM4.#make(terms), n, exact };
    }
    // Compare this with b^(λ+n) only when the degrees tie and n > 0.
    // Here degree = d·λ + d·n, where d = log_ω b and λ is zero or a limit.
    // The last d·n has exactly as many terms as d. Read the power lazily:
    // even (ω+1)^n can have far more columns than the input ω^n.
    #belowSuccessorPower(b, degree, d, n) {
      const prefix = _BM4.#make(degree.#terms.slice(0, -d.#terms.length));
      let i = 0;
      const compareNext = /* @__PURE__ */ __name((exponent, count) => {
        const actual = this.#terms[i++];
        if (!actual) return -1;
        const order = i === 1 ? 0 : _BM4.#exponent(actual.base).cmp(exponent);
        return order || (actual.count === count ? 0 : actual.count < count ? -1 : 1);
      }, "compareNext");
      let copies = 1n;
      while (n > 0n) {
        n--;
        const shift = prefix.add(d.mul(n));
        for (const term of b.#terms) {
          if (term.base.length === 1) break;
          const exponent = term === b.#terms[0] ? d : _BM4.#exponent(term.base);
          const order = compareNext(shift.add(exponent), term.count * copies);
          if (order) return order < 0;
          copies = 1n;
        }
        if (!b.isSuccessor()) return false;
        copies = b.#terms.at(-1).count;
      }
      return compareNext(prefix, copies) < 0;
    }
    /** Largest ordinal q such that base^q <= this. Requires this > 0 and base > 1. */
    log(base) {
      if (this.isZero()) throw new RangeError("Logarithm of zero");
      const b = _BM4.from(base);
      if (b.lte(1)) throw new RangeError("Logarithm base must be greater than one");
      const order = this.cmp(b);
      if (order < 0) return _BM4.ZERO;
      if (order === 0) return _BM4.ONE;
      const degree = this.logOmega();
      if (b.eq(_BM4.OMEGA)) return degree;
      if (b.isFinite()) {
        const n2 = integerLog(this.#terms[0].count, b.toBigInt());
        return _BM4.OMEGA.mul(degree).add(n2);
      }
      const d = b.logOmega();
      const { limit, n, exact } = degree.#divideDegree(d);
      const overshoot = exact && n > 0n && this.#belowSuccessorPower(b, degree, d, n);
      return limit.add(overshoot ? n - 1n : n);
    }
    static log(a, base) {
      return _BM4.from(a).log(base);
    }
    // Prepend a root and raise only the first depth row. A successor
    // exponent repeats the previous power, and limit expansions commute
    // with this lift. Higher rows can make the lifted table nonstandard.
    static #powerBase(exponent) {
      const h = exponent.height;
      checkSize(exponent.width + 1n, h);
      const d = exponent.toArray();
      for (const c of d) c[0]++;
      d.unshift(Array(h).fill(0));
      return h === 1 ? d : minimalBase(normalize(parents(d)));
    }
    static omegaPow(value) {
      const e = _BM4.from(value);
      return _BM4.#make([{ base: _BM4.#powerBase(e), count: 1n }]);
    }
    mul(value) {
      const b = _BM4.from(value);
      const height = Math.max(this.height, b.height);
      const terms = [];
      if (this.isZero() || b.isZero()) return _BM4.ZERO;
      const head = this.#terms[0];
      const degree = b.isFinite() ? _BM4.ZERO : this.logOmega();
      let columns = 0;
      for (const { base, count } of b.#terms) {
        if (base.length === 1) {
          terms.push({ base: head.base, count: head.count * count });
          return _BM4.#make(terms.concat(this.#terms.slice(1)));
        }
        let product = base;
        if (!degree.isZero()) {
          const exponent = _BM4.#exponent(base);
          const shifted = degree.add(exponent);
          if (!shifted.eq(exponent)) product = _BM4.#powerBase(shifted);
        }
        columns += product.length;
        checkSize(columns, height);
        terms.push({ base: product, count });
      }
      return _BM4.#make(terms);
    }
    static mul(a, b) {
      return _BM4.from(a).mul(b);
    }
    // For limit lambda, solve omega * q = lambda term by term. Since
    // 1 + gamma = gamma for infinite gamma, only finite exponents change.
    static #divideLimitByOmega(limit) {
      const quotient = limit.#terms.map(({ base, count }) => {
        const finiteExponent = base.every((c) => c[0] <= 1 && !c[1]);
        return { base: finiteExponent ? base.slice(0, -1) : base, count };
      });
      return _BM4.#make(quotient);
    }
    pow(value) {
      const b = _BM4.from(value);
      if (b.isZero() || this.eq(1)) return _BM4.ONE;
      if (b.eq(1)) return this;
      if (this.isZero()) return _BM4.ZERO;
      if (this.eq(_BM4.OMEGA)) return _BM4.omegaPow(b);
      let n = b.isSuccessor() ? b.#terms.at(-1).count : 0n;
      const limit = n ? _BM4.#make(b.#terms.slice(0, -1)) : b;
      if (this.isFinite()) {
        const a = this.toBigInt();
        if (n * BigInt(a.toString(2).length - 1) > 8000000n)
          throw new RangeError("Finite power exceeds bit budget");
        const finite2 = new _BM4(a ** n);
        if (limit.isZero()) return finite2;
        return _BM4.omegaPow(_BM4.#divideLimitByOmega(limit)).mul(finite2);
      }
      if (this.#terms.length === 1 && this.#terms[0].count === 1n)
        return _BM4.omegaPow(this.logOmega().mul(b));
      let result = limit.isZero() ? _BM4.ONE : _BM4.omegaPow(this.logOmega().mul(limit));
      let factor = this;
      while (n) {
        if (n & 1n) result = result.mul(factor);
        n >>= 1n;
        if (n) factor = factor.mul(factor);
      }
      return result;
    }
    static pow(a, b) {
      return _BM4.from(a).pow(b);
    }
    static fs(a, n, options) {
      return _BM4.from(a).fs(n, options);
    }
    static expand(a, n, options) {
      return _BM4.from(a).fs(n, options);
    }
    static fromString(text) {
      return new _BM4(text);
    }
    #compressed() {
      return this.#terms.map(({ base, count }) => {
        if (base.length === 1) return String(count);
        const literal = "BMS[" + format(base) + "]";
        return count === 1n ? literal : literal + "*" + count;
      }).join("+");
    }
    /** Compact display for finite ordinals and large multiplicities. */
    toString() {
      if (this.isFinite()) return String(this.toBigInt());
      return this.width * BigInt(this.height) <= 4096n ? this.toBMS() : this.#compressed();
    }
    toJSON() {
      return this.toBMS();
    }
    /** Cantor normal form, leaving unnamed epsilon fixed points in BM4. */
    toCNF() {
      return this.#terms.map(({ base, count }) => {
        if (base.length === 1) return String(count);
        const exponent = _BM4.#exponent(base);
        let power2 = "\u03C9";
        if (exponent.#terms[0].base === base) {
          power2 = exponent.eq(_BM4.EPSILON_0) ? "\u03B5\u2080" : "BMS[" + format(base) + "]";
        } else if (!exponent.eq(1)) {
          const text = exponent.toCNF();
          const grouped = !exponent.isFinite() && (exponent.#terms.length > 1 || exponent.#terms[0].count > 1n);
          power2 += grouped ? "^(" + text + ")" : "^" + text;
        }
        return count === 1n ? power2 : power2 + "\xB7" + count;
      }).join(" + ") || "0";
    }
  };
  function parseExpression(source) {
    const tokens = source.match(/BMS\[[^\]]*\]|omega|ε[₀0]|ψ[BM]|ω|\d+|\S/gu) ?? [];
    let i = 0;
    function taggedOperand() {
      const start = i - 1;
      const stack = [];
      for (; i < tokens.length; i++) {
        const t = tokens[i];
        if (t === "(" || t === "[" || t === "{") stack.push(t === "(" ? ")" : t === "[" ? "]" : "}");
        else if (t === ")" || t === "]" || t === "}") {
          if (stack.pop() !== t) throw new SyntaxError("Mismatched OCF delimiters");
          if (!stack.length && t === ")") {
            if (tokens[start + 1] === "_" && tokens[start + 2] === "(" && tokens[i + 1] === "(") continue;
            return BM4.fromOCF(tokens.slice(start, ++i).join(""));
          }
        }
      }
      throw new SyntaxError("Expected a complete \u03C8B or \u03C8M argument");
    }
    __name(taggedOperand, "taggedOperand");
    function expression(min, depth) {
      if (depth > 512) throw new RangeError("Expression too deeply nested");
      const token = tokens[i++];
      let result2;
      if (token === "(") {
        result2 = expression(0, depth + 1);
        if (tokens[i++] !== ")") throw new SyntaxError("Expected closing parenthesis");
      } else if (token === "\u03C8B" || token === "\u03C8M") result2 = taggedOperand();
      else if (token === "\u03C9" && tokens[i] === "{") {
        i++;
        result2 = BM4.omegaPow(expression(0, depth + 1));
        if (tokens[i++] !== "}") throw new SyntaxError("Expected closing brace");
      } else if (token === "\u03C9" || token === "omega") result2 = BM4.OMEGA;
      else if (token === "\u03B5\u2080" || token === "\u03B50") result2 = BM4.EPSILON_0;
      else if (token?.startsWith("BMS[")) result2 = new BM4(read(token.slice(4, -1)));
      else if (token && /^\d+$/.test(token)) result2 = new BM4(BigInt(token));
      else throw new SyntaxError("Expected ordinal at token " + i);
      while (i < tokens.length) {
        const op = tokens[i];
        const precedence = op === "^" ? 3 : op === "*" || op === "\xB7" || op === "\xD7" ? 2 : op === "+" || op === "\u2295" ? 1 : -1;
        if (precedence < min) break;
        i++;
        const rhs = expression(precedence + Number(op !== "^"), depth + 1);
        if (op === "^") result2 = result2.pow(rhs);
        else if (op === "\u2295") result2 = result2.naturalAdd(rhs);
        else if (op === "+") result2 = result2.add(rhs);
        else result2 = result2.mul(rhs);
      }
      return result2;
    }
    __name(expression, "expression");
    const result = expression(0, 0);
    if (i < tokens.length) throw new SyntaxError("Unexpected token " + tokens[i]);
    return result;
  }
  __name(parseExpression, "parseExpression");
  return __toCommonJS(index_exports);
})();
return BM4.default;
}
var BM4 = createBM4Library(); var BMSOrdinal = BM4;
