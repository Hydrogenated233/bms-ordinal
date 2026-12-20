// Verify the supplied EBO Translator before loading its computation section.
// The UI, worker and event handlers are never executed.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { runInNewContext } from 'node:vm'
import assert from 'node:assert/strict'
import BM4 from '../dist/index.js'

const reference = process.argv[2] ?? new URL('../ref/EBO-Translator.html', import.meta.url)
const html = readFileSync(reference, 'utf8')
assert.equal(
  createHash('sha256').update(html).digest('hex'),
  '242ba76fa75ac356833a7313472c875f829523786ceb2d96504c10805325cacb',
)
const engine = html.split('<script id="engine">')[1].split('</script>')[0]
// Reuse the attachment's generator for countable terms with 0–9 nodes.
const ref = runInNewContext(
  engine.slice(0, engine.indexOf('let total=0,checks=0,limits=0,failures=0,first=')) +
    `return terms}
  const render=q=>printB(q).replaceAll("·","×")
  ;({
    terms:smallTerms(),
    convert(q){ticks=0;return [render(q),mString(q),yToBms(yWrite(q))]},
    calc(q,r){ticks=0;return [plus,mul,power].map(f=>render(f(q,r)))}
  })`,
)
let total = 0
const samples = []
for (let size = 0; size <= 9; size++) {
  for (const q of ref.terms(size, true)) {
    const [b, m, matrix] = ref.convert(q)
    const a = new BM4(structuredClone(matrix))
    const bocf = b.replaceAll('ψ', 'ψB')
    const mocf = m.replaceAll('ψ', 'ψM')
    assert.equal(a.toBOCF(), bocf)
    assert.equal(a.toMOCF(), mocf)
    assert.equal(BM4.fromOCF(bocf).toJSON(), a.toBMS(), bocf)
    assert.equal(BM4.fromOCF(mocf).toJSON(), a.toBMS(), mocf)
    if (size <= 5) samples.push([q, a])
    total++
  }
  console.log('Up to', size, 'nodes:', total)
}
assert.equal(total, 15891)
let arithmetic = 0
let logarithms = 0
for (const [q, a] of samples)
  for (const [r, b] of samples) {
    const expected = ref.calc(q, r)
    for (const [i, method] of ['add', 'mul', 'pow'].entries()) {
      const y = a[method](b)
      assert.equal(y.isFinite() ? String(y.toBigInt()) : y.toBOCF(), expected[i].replaceAll('ψ', 'ψB'))
      if (method === 'pow' && a.gt(1)) {
        // Invert each power already checked against the independent translator.
        assert.ok(y.log(a).eq(b))
        logarithms++
      }
      arithmetic++
    }
  }
assert.equal(arithmetic, 16428)
assert.equal(logarithms, 5328)
console.log({ translator: total, arithmetic, logarithms })
