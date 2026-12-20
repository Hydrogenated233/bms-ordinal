// Adapted from ref/EBO-Translator.html (engine only).
// Original SHA256 242ba76fa75ac356833a7313472c875f829523786ceb2d96504c10805325cacb.
// Retains its BOCF forest, 0-Y search and NER MOCF conventions.
// Finite ordered forests. A B-node is [subscript, argument]. 0 is [].
'use strict'
const Z = [],
  B = (v = Z, x = Z) => [[v, x]],
  O = B(),
  W = B(Z, O),
  U = B(O),
  E = B(Z, U),
  BO = B(Z, B(W))
let ticks = 0,
  bound = 18000000
function step(n = 1) {
  if ((ticks += n) > bound) throw Error('超过单项运算预算，未给出未经核验的结果。')
}
function need(c, m = '表达式不符合所选体系的标准式规则。') {
  if (!c) throw Error(m)
}
const last = (x) => x[x.length - 1],
  is0 = (x) => !x.length
function cmp(x, y) {
  if (x === y) return 0
  if (typeof x === 'number') return x - y
  step()
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    let d = cmp(x[i], y[i])
    if (d) return d
  }
  return x.length - y.length
}
const eq = (x, y) => cmp(x, y) === 0,
  lt = (x, y) => cmp(x, y) < 0,
  one = (x) => eq(x, O),
  finite = (x) => !x.length || eq(x[0], O[0]),
  scc = (x) => x.length && eq(last(x), O[0]),
  next = (x) => x.concat(O)
function nat(n) {
  need(Number.isSafeInteger(n) && n >= 0 && n <= 12000, '自然数超出展开上限 12000。')
  step(n)
  return Array(n).fill(O[0])
}
function plus(x, y) {
  if (!y.length) return x
  let i = x.length
  while (i && lt(x[i - 1], y[0])) i--
  step(i + y.length)
  return x.slice(0, i).concat(y)
}
function sub(x, y) {
  let i = 0
  while (i < x.length && i < y.length && eq(x[i], y[i])) i++
  need(i === y.length || (i < x.length && lt(y[i], x[i])), '左减法没有定义。')
  return x.slice(i)
}
function part(x, p) {
  let i = 0
  while (i < x.length && p(x[i])) i++
  return [x.slice(0, i), x.slice(i)]
}
const hi = (x, v) => part(x, (p) => lt(v, p[0])),
  drop1 = (x) => (finite(x) ? x.slice(1) : x)
function logp([v, y]) {
  let [h, q] = hi(y, v)
  return !v.length && !h.length ? q : plus(B(v, h), q)
}
function powW(x) {
  if (lt(x, E)) return B(Z, x)
  let [v, y] = x[0],
    h = hi(y, v)[0]
  return B(v, h.concat(sub(x, B(v, h))))
}
function mul(x, y) {
  if (!x.length || !y.length) return Z
  let a = logp(x[0]),
    out = []
  for (let p of y) {
    if (eq(p, O[0])) out = plus(out, x)
    else out.push(powW(plus(a, logp(p)))[0])
    need(out.length <= 16000, '乘法展开过长。')
  }
  return out
}
function power(x, y) {
  if (!y.length) return O
  if (!x.length || one(x)) return x
  if (x.length === 1) return powW(mul(logp(x[0]), y))
  let [lim, f] = part(y, (p) => !eq(p, O[0])),
    q = O
  if (lim.length) {
    if (finite(x)) {
      let div = lim.map((p) => powW(drop1(logp(p)))[0])
      q = powW(div)
    } else q = powW(mul(logp(x[0]), lim))
  }
  for (let i = 0; i < f.length; i++) q = mul(q, x)
  return q
}
// Embedded lower labels shield their descendants from the closure test.
function closed(x, v, lim) {
  for (const [u, y] of x) {
    step()
    if (!lt(u, v) && (!lt(y, lim) || !closed(u, v, lim) || !closed(y, v, lim))) return false
  }
  return true
}
function stdB(x, seen = new Set()) {
  if (seen.has(x)) return true
  seen.add(x)
  for (let i = 0; i < x.length; i++) {
    step()
    let [v, y] = x[i]
    if ((i && lt(x[i - 1], x[i])) || !stdB(v, seen) || !stdB(y, seen) || !closed(y, v, y)) return false
  }
  return true
}
function validB(x) {
  need(!x.length || !x[0][0].length, '顶层必须是可数项，Ω 及更高基数只可在式内出现。')
  need(stdB(x), '未通过 BOCF 标准式检查。请核对加数顺序和 ψ 的闭包条件。')
  return x
}
// Contract artificial layers, retaining all lower-order summands.
function contract(v, x) {
  let out = []
  for (const p of x) {
    let [u, y] = p
    step()
    if (!lt(u, v) && lt(out, y)) {
      const [h, q] = hi(y, u)
      if (h.length && lt(out, h)) {
        out = h.slice()
        if (!q.length) continue
      }
    }
    out = plus(out, [p])
  }
  return B(v, out)
}
function collapse(x) {
  let a = []
  for (let [v, y] of x) a = plus(a, contract(v, collapse(y)))
  return a
}
function expandLayers(x, top = 0) {
  let a = 0
  while (a < x.length && lt(nat(top), x[a][0])) a++
  if (a) {
    need(top > 0 && top < 520, '超出有限层展开范围。')
    let h = x.slice(0, a),
      r = x.slice(a)
    if (!r.length || !eq(r[0][0], nat(top)) || !lt(h, r[0][1])) x = B(nat(top), h).concat(r)
    else {
      need(lt(h, r[0][1]))
      x = r
    }
  }
  return x.map(([v, y]) => {
    need(finite(v), '出现非有限下标。')
    return [v, expandLayers(y, v.length + 1)]
  })
}
function groups(s, start = 0, end = s.length, visit) {
  let i = start
  while (i < end) {
    let j = i + 1
    while (j < end && s[j] > s[i]) {
      step()
      j++
    }
    visit(i, j)
    i = j
  }
}
function deltaRead(s, l = 0, r = s.length, k = 0) {
  let t = []
  groups(s, l, r, (i, j) => {
    need(s[i] > k)
    t.push([nat(s[i] - k - 1), deltaRead(s, i + 1, j, s[i])])
  })
  return t
}
function deltaWrite(x, k = 0, out = []) {
  for (let [v, y] of x) {
    need(finite(v), '下标超出有限层。')
    let h = k + v.length + 1
    out.push(h)
    deltaWrite(y, h, out)
  }
  return out
}

function roof(s) {
  let template = () => Infinity
  for (let i = 1; i < s.length; i++) {
    let bound = template(i)
    need(s[i] >= 1 && s[i] <= bound, '0-Y prefix exceeds expansion')
    if (s[i] < bound) template = yTemplate(s.slice(0, i).concat(s[i] + 1))
  }
  return template(s.length)
}
function mountain(s) {
  let n = s.length,
    c = s.slice(),
    p = s.map((_, i) => i - 1),
    A = [],
    M = s.map(() => [])
  for (let row = 0; row <= 4; row++) {
    let vals = [],
      parents = [],
      active = false
    for (let i = 0; i < n; i++) {
      let j = p[i]
      while (j >= 0 && c[j] >= c[i]) {
        step()
        j = p[j]
      }
      p[i] = j
      parents.push(j)
      M[i].push(j >= 0 ? M[j][row] + 1 : 0)
      vals.push(j < 0 ? 1 : c[i] - c[j])
      if (j >= 0) active = true
    }
    A.push({ val: c, p: parents })
    if (!active) return { M, A }
    c = vals
  }
  throw Error('山脉高度超过 EBO 范围。')
}
function yTemplate(src) {
  let { A } = mountain(src),
    end = src.length - 1,
    h = 0
  while (A[h].p[end] >= 0) h++
  need(h > 0)
  let r = A[h - 1].p[end],
    len = end - r,
    built = end,
    D = A.map((row) => row.val.slice(0, end))
  return (j) => {
    while (built <= j) {
      let i = r + ((built - r) % len)
      for (let k = A.length - 1; k >= 0; k--) {
        let row = A[k],
          p = row.p[i],
          b = built
        if (i === r && k < h - 1) p = b - end + row.p[end]
        else if (p >= r) p += b - i
        D[k][b] = p < 0 ? row.val[i] : D[k + 1][b] + D[k][p]
      }
      built++
      step(A.length)
    }
    return D[0][j]
  }
}

const yCut = [1, 4, 7, 9, 5]
function highY(s) {
  let M = mountain(s).M,
    n = M.length
  let f = [],
    g = [],
    up = [],
    used = new Set(),
    children = Array.from({ length: n }, () => []),
    roots = []
  for (let i = 0; i < n; i++) {
    let [a, b, c] = M[i],
      j = i - 1
    while (j >= 0 && M[j][0] >= a) j = f[j]
    f.push(j)
    if (j < 0) roots.push(i)
    else children[j].push(i)
    while (j >= 0 && M[j][1] >= b) j = f[j]
    g.push(j)
  }
  for (let i = 0; i < n; i++) {
    let [a, b, c] = M[i],
      p = g[i]
    if (!b || c || i === n - 1 || p < 0) continue
    function match(j) {
      return g[j] === p && M[j][0] === M[p][0] + 1 && M[j][1] === b && M[j][2] === M[p][2] + 1
    }
    if (match(i + 1)) up[i] = i + 1
    else
      for (let j = f[i]; j >= 0; j = f[j])
        if (match(j) && M[i + 1][0] > M[j][0]) {
          up[i] = j
          break
        }
    if (up[i] != null) used.add(up[i])
  }
  function flag(i, j) {
    return M[i][1] === M[j][1] && M[j][2] === 1
  }
  let ind = [],
    val = []
  function label(i) {
    step()
    need(ind[i] !== null, 'Cyclic 0-Y label')
    if (ind[i]) return ind[i]
    if (!M[i][1]) return Z
    ind[i] = null
    let k = label(g[i]),
      d = O
    if (!M[i][2]) {
      if (up[i] != null) d = [last(label(up[i]))]
    } else {
      for (let j of children[i])
        if (flag(i, j)) {
          let h = []
          for (let a of children[j]) h = plus(h, node(a))
          d = plus(d, powW(h))
        }
      d = powW(d)
    }
    return (ind[i] = plus(k, d))
  }
  function node(i) {
    step()
    if (val[i]) return val[i]
    let x = []
    for (let j of children[i]) {
      if (flag(i, j) || (used.has(j) && (!children[j].length || flag(j, last(children[j]))))) continue
      x = plus(x, node(j))
    }
    return (val[i] = contract(label(i), x))
  }
  let a = Z
  for (let j of roots) a = plus(a, node(j))
  return a
}
function yRead(s) {
  return s.length >= 2 && s[1] === 4 ? highY(s) : collapse(deltaRead(s))
}
function yWrite(x) {
  if (lt(x, BO)) return deltaWrite(expandLayers(x))
  let s = [1, 4],
    a = BO
  while (!eq(a, x)) {
    need(s.length < 650, '0-Y 逆向搜索超过 650 项。')
    let l = 1,
      r = roof(s),
      best = null
    if (eq(s, yCut.slice(0, s.length))) r = Math.min(r, yCut[s.length] - (s.length === 4 ? 1 : 0))
    while (l <= r) {
      let m = Math.floor((l + r) / 2),
        t = s.concat(m),
        y = yRead(t)
      need(stdB(y) && lt(a, y), '0-Y 候选未通过标准性或递增检查。')
      let d = cmp(y, x)
      if (!d) return t
      if (d < 0) {
        best = [t, y]
        l = m + 1
      } else r = m - 1
    }
    need(best, '未找到通过验证的 0-Y 逆像。')
    ;[s, a] = best
  }
  return s
}
// BMS (Bashicu matrix system) shares one encoding with 0-Y: a column matrix is read as a
// mountain, and the sequence of its first-row heights is the 0-Y sequence.
// The two directions below are the conversions used by NER for BMS and 0-Y.
function bmsTrim(a) {
  let k = a.length
  while (k > 0 && a[k - 1] === 0) k--
  return a.slice(0, k)
}
function bmsSame(A, B) {
  let a = A.map(bmsTrim),
    b = B.map(bmsTrim),
    n = Math.max(0, ...a.map((c) => c.length), ...b.map((c) => c.length))
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < n; j++) if ((a[i][j] ?? 0) !== (b[i][j] ?? 0)) return false
  return true
}
// Parent columns of each column, row by row. A missing parent ends the column.
function bmsParents(M) {
  let P = []
  for (let n = 0; n < M.length; n++) {
    P.push([])
    for (let r = 0; r < M[n].length; r++) {
      let i = r > 0 ? P[n][r - 1] : n - 1
      while (i >= 0) {
        step()
        if ((M[i]?.[r] ?? 0) < M[n][r]) break
        i = r > 0 ? P[i][r - 1] : i - 1
      }
      if (!(i >= 0)) break
      P[n].push(i)
    }
  }
  return P
}
// Heights of the mountain; row 0 is the 0-Y sequence.
function bmsHeight(M) {
  let P = bmsParents(M),
    rows = Math.max(0, ...M.map((c) => c.length)) + 1,
    H = []
  for (let i = 0; i < M.length; i++) {
    H.push([])
    for (let r = rows - 1; r >= 0; r--) {
      if (r >= P[i].length || P[i][r] < 0) H[i][r] = 1
      else {
        step()
        H[i][r] = (H[i][r + 1] ?? 1) + (H[P[i][r]][r] ?? 1)
      }
    }
  }
  return H
}
function bmsToY(M) {
  return bmsHeight(M).map((c) => c[0])
}
// 0-Y sequence back to the matrix whose mountain has these heights.
function yToBms(s) {
  let P = s.map(() => []),
    V = s.map((v) => [v]),
    M = s.map(() => [])
  for (let i = 0; i < 2000; i++) {
    let grown = false
    for (let o = 0; o < s.length; o++) {
      step()
      if (V[o][i] === 1) {
        V[o].push(1)
        continue
      }
      let p = i === 0 ? o - 1 : P[o][i - 1]
      while (p >= 0 && !(V[o][i] > V[p][i])) {
        step()
        p = i === 0 ? p - 1 : P[p][i - 1]
      }
      need(p >= 0, '该 0-Y 序列不构成合法的 BMS 山脉。')
      P[o].push(p)
      V[o].push(V[o][i] - V[p][i])
      M[o].push((M[p][i] ?? 0) + 1)
      grown = true
    }
    if (!grown) return M
  }
  throw Error('BMS 山脉的深度超过 2000。')
}

// Lower successive cardinal multiples in B arguments, without lowering a limit index.
function unMad(v, h) {
  let out = []
  for (let i = 0; i < h.length; ) {
    let [u, y] = h[i],
      c = B(u)
    step()
    if (!scc(u)) {
      out = plus(out, [h[i++]])
      continue
    }
    if (!lt(y, c)) {
      out = plus(out, B(u, sub(y, c)))
      i++
      continue
    }
    let tail = []
    while (i < h.length && eq(h[i][0], u) && lt(h[i][1], c)) tail.push(powW(h[i++][1])[0])
    let w = u.slice(0, -1)
    if (eq(w, v)) return out.length ? plus(out, tail) : drop1(tail)
    out = plus(out, B(w, h.slice(0, i)))
  }
  return out
}
function mad(v, a) {
  let h = [],
    u = next(v),
    z = plus(O, a)
  for (let p of z) {
    step()
    let [k, y] = p
    if (lt(k, u)) {
      h.push([u, logp(p)])
      continue
    }
    let [high, low] = hi(y, k)
    if (lt(h, high)) {
      h = high.slice()
      if (!low.length) continue
    }
    h.push([k, scc(k) ? plus(B(k), y) : y])
  }
  return B(v, h)
}
function mString(a) {
  let cache = new Map()
  function show(x) {
    step()
    if (cache.has(x)) return cache.get(x)
    let s = compress(x, (p) => {
      let [v, y] = p,
        [h, r] = hi(y, v)
      if (!r.length && (v.length || h.length)) {
        const ix = v.length ? '[' + show(v) + ']' : ''
        if (!h.length) return one(v) ? 'Ω' : 'Ω' + ix
        return 'ψM' + ix + '(' + show(unMad(v, h)) + ')'
      }
      let e = logp(p)
      return !e.length ? '1' : one(e) ? 'ω' : 'ω{' + show(e) + '}'
    })
    cache.set(x, s)
    return s
  }
  return show(a)
}
function compress(x, fn) {
  if (!x.length) return '0'
  let parts = [],
    len = 0
  for (let i = 0; i < x.length; ) {
    let j = i + 1
    while (j < x.length && eq(x[i], x[j])) j++
    let s = fn(x[i])
    if (j - i > 1) s = s === '1' ? String(j - i) : s + '·' + (j - i)
    len += s.length
    need(len <= 100000, '输出超过 100000 字符。')
    parts.push(s)
    i = j
  }
  return parts.join('+')
}

function standardText(s) {
  return s
    .trim()
    .replace(/[，、]/g, ',')
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/；/g, ';')
    .replace(/＋/g, '+')
    .replace(/\\(?:left|right|,|!|;|quad|,)/g, '')
    .replace(/\\(?:cdot|times)|[×⋅·]/g, '*')
    .replace(/\\?Omega/g, 'Ω')
    .replace(/\\?omega/g, 'ω')
    .replace(/\\?psi/gi, 'ψ')
    .replace(/\\?(?:var)?phi/gi, 'φ')
    .replace(/([₀-₉]+)/g, (s) => '_' + Array.from(s, (x) => x.charCodeAt(0) - 8320).join(''))
    .replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (s) => '^' + Array.from(s, (x) => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(x)).join(''))
    .replace(/\*\*/g, '^')
    .replace(/ϕ/g, 'φ')
    .replace(/₍/g, '(')
    .replace(/₎/g, ')')
    .replace(/\s+/g, '')
    .replace(/[pP]/g, 'ψ')
    .replace(/w/g, 'ω')
    .replace(/W/g, 'Ω')
    .replace(/f/g, 'φ')
    .replace(/Ω\^(\d+|\{[^{}]*\})_(\d+|[ωΩ]|\{[^{}]*\})/g, 'Ω_{$2}^{$1}')
}

function parseExpr(text, defaultPsi) {
  const bra = { '(': ')', '[': ']', '{': '}' }
  let i = 0
  let notation = defaultPsi
  let c = () => text[i],
    eat = (z) => c() === z && (i++, true),
    ok = (v, m) => need(v, '第 ' + (i + 1) + ' 个字符附近' + m)
  function num() {
    let m = /^\d+/.exec(text.slice(i))
    ok(m, '需要自然数。')
    i += m[0].length
    let v = +m[0]
    ok(v <= 12000, '的整数超出 12000。')
    return v
  }
  function group() {
    let end = bra[c()]
    ok(end, '需要左括号。')
    i++
    let a = sum()
    ok(eat(end), '缺少 ' + end + '。')
    return a
  }
  function index() {
    if (bra[c()]) return group()
    return atom(true)
  }

  function atom(subscript = false) {
    step(5)
    if (bra[c()]) return group()
    if (/\d/.test(c() || '')) {
      return nat(num())
    }
    if (eat('ω')) {
      if (c() === '{') return powW(group())
      return W
    }

    if (eat('Ω')) {
      let v = O
      if (eat('_')) v = index()
      else if (c() === '[') v = group()

      ok(v.length || notation !== 'M', '的 MOCF 基数下标应大于 0。')
      return B(v)
    }

    if (eat('ψ')) {
      // Keep the index and argument in the same forest, including uncountable
      // inner terms. Only the complete expression must denote a BM4 ordinal.
      const outer = notation
      if (eat('B')) notation = 'B'
      else if (eat('M')) notation = 'M'
      ok(notation, '的 ψ 含义不明确，请写 ψB 或 ψM，或设置 defaultPsi。')
      const madore = notation === 'M'
      let v = Z,
        have = false,
        y
      if (eat('_')) {
        v = index()
        have = true
      } else if (c() === '[') {
        v = group()
        have = true
      } else if (/\d/.test(c() || '') || c() === 'ω') {
        v = atom(true)
        have = true
      }

      y = group()
      if (!have && bra[c()] && !subscript) {
        v = y
        y = group()
      }

      notation = outer
      if (madore) {
        let e = mad(v, y)
        ok(stdB(e) && eq(unMad(v, e[0][1]), y), '的 MOCF 参数未通过标准性检验。')
        return e
      }
      let x = B(v, y)
      ok(closed(y, v, y), '的 ψ 参数违反 BOCF 闭包条件。')
      return x
    }
    ok(false, '出现了无法识别的字符或缺少参数。')
  }

  function factor(exponent = false) {
    let isOmega = c() === 'ω' || c() === 'Ω',
      x = atom()

    if ((!exponent || isOmega) && /\d/.test(c() || '')) x = mul(x, nat(num()))
    if (eat('^')) return power(x, factor(true))
    return x
  }
  function product() {
    let x = factor()
    while (eat('*') || /[ψΩω0-9]/.test(c() || '')) x = mul(x, factor())
    return x
  }
  function sum() {
    let x = product()

    while (eat('+')) {
      let y = product()
      ok(!x.length || !y.length || !lt(last(x), y[0]), '加数没有按非增顺序排列。')
      x = x.concat(y)
      step(x.length)
      ok(x.length <= 16000, '的加法展开过长。')
    }
    return x
  }
  let x = sum()
  ok(i === text.length, '出现了未读取的符号 “' + text.slice(i, i + 8) + '”。')
  return x
}
function printB(x) {
  let memo = new Map()
  function show(x) {
    if (memo.has(x)) return memo.get(x)
    step()
    let s = compress(x, ([v, y]) => {
      if (!y.length && !v.length) return '1'
      const ix = !v.length ? '' : finite(v) ? '_' + v.length : '_{' + show(v) + '}'
      if (!y.length) return one(v) ? 'Ω' : 'Ω' + ix
      if (!v.length && one(y)) return 'ω'
      return 'ψB' + ix + '(' + show(y) + ')'
    })
    memo.set(x, s)
    return s
  }
  return show(x)
}

function decode(matrix) {
  if (!matrix.length) return Z
  const columns = matrix.map(bmsTrim)
  const s = bmsToY(columns)
  need(lt(s, yCut), 'EBO is an exclusive upper bound')
  roof(s)
  need(bmsSame(yToBms(s), columns), 'BM4 / 0-Y round trip failed')
  return validB(yRead(s))
}

function checked(mode, fn) {
  ticks = 0
  try {
    return fn()
  } catch (err) {
    throw new RangeError(mode + ': ' + err.message, { cause: err })
  }
}

/**
 * @param {number[][]} matrix
 * @param {'BOCF'|'MOCF'} mode
 * @returns {string}
 */
export function formatOCF(matrix, mode) {
  return checked(mode, () => {
    const x = decode(matrix)
    const text = mode === 'MOCF' ? mString(x) : printB(x).replaceAll('·', '×')
    need(text.length <= 100000, 'Output exceeds 100000 characters')
    const y = validB(parseExpr(standardText(text)))
    need(eq(x, y), 'Notation round trip failed')
    return text
  })
}

/** @param {string} source @param {'B' | 'M'} [defaultPsi] @returns {number[][]} */
export function fromOCF(source, defaultPsi) {
  return checked('OCF', () => {
    need(defaultPsi === undefined || defaultPsi === 'B' || defaultPsi === 'M', 'Expected defaultPsi B or M')
    need(typeof source === 'string' && source.length <= 100000, 'Expected at most 100000 characters')
    const x = validB(parseExpr(standardText(source), defaultPsi))
    const s = yWrite(x)
    need(s.length <= 1800 && lt(s, yCut), 'Only matrices of up to 1800 columns below EBO are supported')
    const matrix = yToBms(s)
    need(eq(decode(matrix), x), 'OCF → BM4 → OCF round trip failed')
    return matrix
  })
}
