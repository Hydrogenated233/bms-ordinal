// Ordinary BM4, following BMTable, BMTurn, BMGreedy and BMLocate in
// hzyhhzy/googology-misc/bms-levels. Column addresses are 1-based throughout.
export type Matrix = number[][]
export type Input = string | readonly (readonly number[])[]
export const MAX_CELLS = 1_000_000
export function checkSize(width: bigint | number, height: number) {
  if (width > Math.floor(MAX_CELLS / height))
    throw new RangeError('BM4 materialization exceeds 1,000,000 cells')
}

export function read(input: Input): Matrix {
  let rows: readonly (readonly number[])[]
  if (typeof input === 'string') {
    const text = input.replaceAll('（', '(').replaceAll('）', ')').replaceAll('，', ',').trim()
    if (text === '0') return []
    if (/^0+\s+\d+(?:\s+\d+)*$/.test(text)) rows = text.split(/\s+/).map((c) => Array.from(c, Number))
    else if (!/^(?:\(\s*(?:\d+(?:\s*,\s*\d+)*\s*)?\)\s*(?:,\s*)?)+$/.test(text) || text.endsWith(','))
      throw new SyntaxError('Expected BM4 columns such as ()(1,1)(2,2,1)')
    else
      rows = Array.from(text.matchAll(/\(([^()]*)\)/g), (m) =>
        m[1].trim() ? m[1].split(',').map(Number) : [],
      )
  } else rows = input
  if (!Array.isArray(rows)) throw new TypeError('Expected an array of columns')
  let height = 1
  for (const col of rows) {
    if (!Array.isArray(col)) throw new TypeError('Expected a BM4 column')
    height = Math.max(height, col.length)
  }
  checkSize(rows.length, height)
  return rows.map((col, i) =>
    Array.from({ length: height }, (_, r) => {
      const x = r < col.length ? col[r] : 0
      if (!Number.isSafeInteger(x) || x < 0 || x > i)
        throw new RangeError(`Invalid value at column ${i + 1}, row ${r + 1}`)
      return x
    }),
  )
}

export function depths(p: Matrix): Matrix {
  const d: Matrix = []
  for (const col of p) d.push(col.map((u, r) => (u ? d[u - 1][r] + 1 : 0)))
  return d
}

// The first row uses a monotone stack. Higher rows may only search on the
// previous row's ancestor chain. Verify depths while building the pointers.
export function parents(d: Matrix, expected?: Matrix): Matrix {
  const p: Matrix = []
  for (const [i, col] of d.entries()) {
    let u = i
    const addresses: number[] = []
    for (const [r, x] of col.entries()) {
      if (!x) u = 0
      while (u && d[u - 1][r] >= x) u = p[u - 1][Math.max(0, r - 1)]
      if (x !== (u ? d[u - 1][r] + 1 : 0) || (expected && expected[i][r] !== u))
        throw new RangeError(`Invalid BM4 parent or depth at column ${i + 1}, row ${r + 1}`)
      addresses.push(u)
    }
    p.push(addresses)
  }
  return p
}

export function control(col: number[]) {
  let top = col.length
  while (top && !col[top - 1]) top--
  return top
}

type Gate = { end: number; head: number[] }

// Column i in the infinite repetition of the expansion block of a prefix.
// Used both for real fundamental sequences and the standardness scan.
function copy(p: Matrix, { end, head }: Gate, i: number) {
  const r = control(head) - 1,
    root = head[r],
    width = end - root
  const cycle = Math.floor((i - end) / width)
  const offset = (i - end) % width
  if (!offset) return head.map((u, j) => (j < r ? u + cycle * width : p[root - 1][j]))
  return p[root + offset - 1].map((u) => (u >= root ? u + (cycle + 1) * width : u))
}

export function expandBlock(p: Matrix, count: bigint): Matrix {
  const end = p.length,
    head = p[end - 1]
  const root = head[control(head) - 1]
  if (!root) return p.slice(0, -1)
  const size = BigInt(root - 1) + count * BigInt(end - root)
  checkSize(size, head.length)
  const result = p.slice(0, count === 0n ? root - 1 : end - 1)
  while (result.length < size) result.push(copy(p, { end, head }, result.length + 1))
  return result
}

function lower(p: Matrix, c: number[], r: number) {
  return c.slice(0, r).concat(p[c[r] - 1].slice(r))
}

function truncate(c: number[], r: number) {
  return c.map((u, j) => (j <= r ? u : 0))
}

// Read only the next predicted column, so long standard inputs need no
// sequence of successively rebuilt diagonal tables.
function locate(p: Matrix) {
  let gate: Gate | undefined
  for (let i = 0; i < p.length; i++) {
    let target = p[i]
    let predicted = gate ? copy(p, gate, i + 1) : Array(target.length).fill(i)
    let critical: number[] | undefined
    for (let r = 0; r < target.length; r++) {
      while (predicted[r] !== target[r]) {
        if (predicted[r] > target[r]) {
          gate = { end: i + 1, head: truncate(predicted, r) }
          predicted = lower(p, predicted, r)
        } else {
          critical = truncate(target, r)
          target = lower(p, target, r)
        }
      }
    }
    if (critical) {
      if (!gate) throw new Error('Missing BM4 expansion prefix')
      return { gate, critical, x: i + 1 }
    }
  }
}

export function standard(p: Matrix) {
  return !locate(p)
}

// Sparse separation (BMSeparate). Schedule only addresses skipped by a
// higher-row search. Process right to left to keep pending addresses valid.
function prepare(p: Matrix) {
  const highest = new Array<number>(p.length + 1).fill(0)
  for (const col of p) for (let r = 0; col[r]; r++) highest[col[r]] = Math.max(highest[col[r]], r + 1)
  const splits = new Map<number, Set<number>>()
  for (const col of p) {
    for (let j = 2; j < col.length; j++) {
      for (let u = col[j - 2]; u > col[j - 1]; u = p[u - 1][j - 2]) {
        if (highest[u] > j && p[u - 1][j - 1] === col[j - 1]) {
          if (!splits.has(u)) splits.set(u, new Set())
          splits.get(u)!.add(j)
        }
      }
    }
  }
  for (const a of [...splits.keys()].sort((a, b) => b - a)) {
    for (const r of [...splits.get(a)!].sort((a, b) => b - a)) {
      checkSize(p.length + 1, p[0].length)
      let b = p.length
      while (p[b - 1][r] !== a) b--
      while (p[b - 1][0] > a) b = p[b - 1][0]
      let last = b
      while (last < p.length && p[last][0] >= b) last++
      const top = control(p[last - 1])
      const keep = top <= r && p[last - 1][top - 1] === a ? top - 1 : -1
      const q = p.slice(0, a)
      q.push(p[a - 1].map((u, j) => (j < r ? a : u)))
      for (let i = a; i < p.length; i++)
        q.push(
          p[i].map((u, j) =>
            u > a || (u === a && (i + 1 < last || (i + 1 === last && j !== keep))) ? u + 1 : u,
          ),
        )
      p = q
    }
  }
  return p
}

// BMAdvance. Translate all references internal to the
// retained suffix, leaving references into the common prefix untouched.
function advance(
  p: Matrix,
  { gate, critical, x }: NonNullable<ReturnType<typeof locate>>,
  fast: boolean,
) {
  const s = control(gate.head),
    a = gate.head[s - 1],
    w = gate.end - a
  let v = x - ((x - a) % w)
  if (v === x && control(critical) === s) v -= w
  let q: Matrix, first: number
  if (s === 1) {
    q = p.slice(0, a - 1)
    first = v
  } else {
    let b = x
    while (p[b - 1][0] > a) b = p[b - 1][0]
    const original = p[x - 1]
    let col = original
    let replay = false
    if (v === x) {
      q = p.slice(0, a - 1)
      q.push(p[a - 1].slice(0, s).concat(original.slice(s)))
    } else {
      if (fast) {
        col = original
      } else if (critical[control(critical) - 1] >= a) {
        col = critical
      } else {
        const end = critical.findIndex((u) => u < a)
        for (let r = 0; r <= end; r++)
          while (col[r] >= (r === end ? a : critical[r] + 1)) col = lower(p, col, r)
      }
      const cap = col.findIndex((u) => u >= a && u < v)
      const top = control(col)
      replay = cap < 0 ? top < s && col[top - 1] === v : cap + 1 < top || col[cap] !== a
      const mapped = col.map((u, j) => {
        if (cap >= 0 && j >= cap) return j === cap ? a : 0
        return u >= v ? u - v + a : u
      })
      q = p.slice(0, a + x - v - 1)
      q.push(mapped)
    }
    first = replay || col.some((u, j) => u !== original[j]) || p[x]?.[0] >= b ? b : x + 1
    // A high reference crossing the cut needs separation. Restart the
    // original input through the sparse algorithm in this case.
    if (fast && p.slice(first - 1).some((c) => c.includes(a, s))) return undefined
  }
  const delta = q.length + 1 - first
  checkSize(p.length + delta, p[0].length)
  for (let i = first - 1; i < p.length; i++) q.push(p[i].map((u) => (u >= first ? u + delta : u)))
  return q
}

export function normalize(p: Matrix): Matrix {
  if (standard(p)) return depths(p)
  const input = p
  const n = p.length,
    h = p[0].length
  const bound = 2 ** Math.min(32, (n * (n - 1)) / 2, (n - 1) * Math.max(1, h - 1))
  let fast = true
  for (let work = 0; ; work += p.length * p[0].length) {
    if (work > 50_000_000) throw new RangeError('BM4 normalization work limit exceeded')
    const hit = locate(p)
    if (!hit) return depths(p)
    const next = advance(p, hit, fast)
    if (fast && (!next || next.length > bound)) {
      fast = false
      p = prepare(input)
    } else {
      if (!next) throw new Error('Invalid BM4 separation')
      p = next
    }
  }
}
