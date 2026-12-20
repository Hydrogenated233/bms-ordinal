// Optional cross-check against the pinned upstream web calculator.
// Supply an exact local copy of index.html to run offline.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import BM4 from '../dist/index.js'

const revision = 'e1ee3d97f72438956ca32e4978f58d4b9cdfd15d'
const url =
  'https://raw.githubusercontent.com/hzyhhzy/googology-misc/' + revision + '/bms-levels/index.html'
const html = process.argv[2] ? readFileSync(process.argv[2], 'utf8') : await (await fetch(url)).text()
assert.equal(
  createHash('sha256').update(html).digest('hex'),
  'b65ebbffae24b8b76f4760fe5c6aed6dfabaa0b01d0f84108ed4c4c5fd140c11',
)
const source = html.split('<script id="algorithm">')[1].split('</script>')[0]
// Expose the reference implementation's own expansion helper to this test.
const bm = runInNewContext(source.replace('return {parse,convert', 'return {unfold,parse,convert') + '\nBMS')
assert.equal(typeof bm.unfold, 'function')
let matrices = 0,
  powers = 0,
  sequences = 0

// The reference calculator keeps the input height. Only discard a row
// after checking that every entry in that row is zero.
function canonical(matrix) {
  const columns = structuredClone(matrix)
  let h = columns[0]?.length ?? 1
  while (h > 1 && columns.every((c) => c[h - 1] === 0)) h--
  return columns.map((c) => c.slice(0, h))
}

function check(d, p = bm.convert(d)) {
  const expected = bm.run(p, 'general')
  const a = new BM4(d)
  assert.deepEqual(a.toArray(), canonical(expected.d))
  assert.deepEqual(a.toParents(), canonical(expected.p))
  assert.equal(BM4.isStandard(d), expected.standard)
  assert.equal(BM4.fromParents(p).toJSON(), a.toBMS())
  const table = expected.p
  const root = table.at(-1).findLast(Boolean)
  const zero = table.slice(0, root ? root - 1 : -1)
  assert.deepEqual(a.fs(0).toParents(), canonical(zero))
  for (let k = 0; k <= 2; k++) {
    const f = a.fs(k, { offset: 1 })
    const expanded = root ? bm.unfold(table, table.length - 1 + k * (table.length - root)) : zero
    assert.deepEqual(f.toParents(), canonical(expanded))
    assert.ok(f.lt(a) && BM4.isStandard(f.toArray()))
    assert.ok(f.eq(a.fs(k + 1)))
    sequences++
  }
  assert.ok(a.fs(0).lt(a))
  matrices++
}

function checkPower(d) {
  const a = new BM4(d)
  const lift = [d[0], ...d.map(([x, ...r]) => [x + 1, ...r])]
  const expected = bm.run(bm.convert(lift), 'general')
  const w = BM4.omegaPow(a)
  assert.deepEqual(w.toArray(), canonical(expected.d))
  assert.ok(w.logOmega().eq(a))
  assert.ok(BM4.omegaPow(a.logOmega()).eq(a))
  powers++
}

// Enumerate valid matrices, or just the standard additive principal terms.
function enumerate(h, remaining, principal, d = [Array(h).fill(0)], p = bm.convert(d)) {
  if (principal) checkPower(d)
  else check(d, p)
  if (!remaining) return
  function extend(c, max) {
    if (c.length < h) {
      for (let j = Number(principal && !c.length); j <= max; j++) extend(c.concat(j), j)
      return
    }
    const next = d.concat([c])
    let q
    try {
      q = bm.convert(next)
    } catch {
      return
    }
    if (!principal || !bm.locate(q)) enumerate(h, remaining - 1, principal, next, q)
  }
  extend([], d.at(-1)[0] + 1)
}

for (const [h, k] of [
  [1, 7],
  [2, 5],
  [3, 4],
  [4, 3],
])
  enumerate(h, k, false)
let seed = 43709
function random(n) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed % n
}
for (let i = 0; i < 3000; i++) {
  const h = random(5) + 1,
    n = random(7) + 2,
    d = [Array(h).fill(0)]
  while (d.length < n) {
    const c = Array(h).fill(0)
    for (let r = 0; r < h; r++) {
      const choices = []
      for (let x = 0; x <= (r ? c[r - 1] : d.at(-1)[0] + 1); x++) {
        c[r] = x
        try {
          bm.convert([...d, c])
          choices.push(x)
        } catch {
          /* invalid depth */
        }
      }
      c[r] = choices[random(choices.length)]
    }
    d.push(c)
  }
  check(d)
}
check(structuredClone(bm.twoExample(false)))
check(structuredClone(bm.example(7)))
console.log('Matrices matched:', matrices, 'Expansions matched:', sequences)
for (const [h, k] of [
  [1, 8],
  [2, 6],
  [3, 5],
  [4, 4],
])
  enumerate(h, k, true)
console.log('Principal terms matched:', powers)
