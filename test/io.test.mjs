import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import BM4, { BM4 as NamedBM4, BMSOrdinal } from 'bms-ordinal'

test('BM4 is the public class in ESM, CommonJS and script builds', () => {
  assert.equal(BM4.name, 'BM4')
  assert.equal(NamedBM4, BM4)
  assert.equal(BMSOrdinal, BM4)
  const common = createRequire(import.meta.url)('bms-ordinal')
  assert.equal(common.default, common.BM4)
  assert.equal(common.BMSOrdinal, common.BM4)
  const browser = runInNewContext(
    readFileSync(new URL('../dist/bms-ordinal.js', import.meta.url), 'utf8') + '\n({BM4, BMSOrdinal})',
  )
  assert.equal(browser.BM4, browser.BMSOrdinal)
  for (const Class of [BM4, common.BM4, browser.BM4]) {
    assert.equal(Class.name, 'BM4')
    assert.ok(Class.OMEGA instanceof Class)
    assert.ok(Class.log('ω·8', 2).eq('ω+3'))
    assert.ok(Class.from('ω^2').log('ω+1').eq(1))
  }
})

test('expressions use ordinal precedence, right-associative powers and natural sum', () => {
  assert.equal(new BM4('ω^2 + ω·3 + 5').toCNF(), 'ω^2 + ω·3 + 5')
  assert.ok(BM4.from('1 ⊕ ω').eq(BM4.OMEGA.add(1)))
  assert.ok(BM4.from('omega ^ 2 ^ 3').eq(BM4.OMEGA.pow(8)))
  assert.ok(BM4.from('(ω+1)^2').eq('ω^2 + ω + 1'))
  assert.ok(BM4.from('ε0').eq(BM4.EPSILON_0))
  assert.equal(BM4.pow('ε₀', 2).toCNF(), 'ω^(ε₀·2)')
  assert.equal(new BM4('（）（1，1）').toString(), '(0,0)(1,1)')
  assert.equal(BM4.ZERO.toString(), '0')
  assert.equal(BM4.from(12).toString(), '12')
  for (const text of ['', '3+', '-1', '(ω+1', 'ω ^ ^ 2', '2.5', '1,2', '3 3', 'ω + junk'])
    assert.throws(() => new BM4(text))
})

test('string and JSON round trips, including compressed coefficients and high fixed points', () => {
  for (const a of [
    BM4.ZERO,
    BM4.from(2n ** 100n),
    BM4.OMEGA.mul(10n ** 22n).add(3),
    BM4.from('()(1,1,1)').add('ω^ω+1'),
    BM4.EPSILON_0.mul(BM4.EPSILON_0),
  ]) {
    assert.ok(new BM4(a.toString()).eq(a))
    assert.ok(new BM4(JSON.parse(JSON.stringify(a))).eq(a))
    assert.ok(new BM4(a.toCNF()).eq(a))
  }
  assert.throws(() => BM4.OMEGA.mul(10n ** 22n).toArray(), RangeError)
})

test('equal ordinals export the same minimal BM4 value without source or configuration data', () => {
  const cases = [
    [BM4.ZERO, BM4.EBO.mul(0), BM4.fromOCF('0'), BM4.EPSILON_0.fs(0)],
    [BM4.ONE, BM4.fromOCF('ψB(0)'), BM4.fromParents('(0,0,0)'), BM4.EPSILON_0.fs(1)],
    [new BM4(3), BM4.from('000 0 0'), BM4.fromOCF('ψB(0)×3')],
    [BM4.OMEGA, BM4.fromParents('000 100'), BM4.from('0000 1'), BM4.EPSILON_0.fs(2)],
    [BM4.EPSILON_0, BM4.from('0 1100'), BM4.fromOCF('ψM(0)'), BM4.fromOCF('ψB(Ω[1])')],
    [BM4.from('0 11 21'), BM4.fromOCF('ψM(ψB₁(0))'), BM4.fromOCF('ψB(ψB[1](Ω))')],
    [BM4.from('ε₀+ω+1'), BM4.from('0000 11 0 1 0'), BM4.fromOCF('ψM(0)+ω+ψB(0)')],
  ]
  BM4.setFSOffset(1)
  try {
    for (const [expected, ...values] of cases) {
      const text = expected.toBMS()
      for (const a of [expected, ...values]) {
        assert.ok(a.eq(expected))
        assert.equal(a.height, expected.height)
        assert.deepEqual(a.toArray(), expected.toArray())
        assert.deepEqual(a.toParents(), expected.toParents())
        assert.equal(a.toBMS(), text)
        assert.equal(a.toBOCF(), expected.toBOCF())
        assert.equal(a.toMOCF(), expected.toMOCF())
        assert.equal(JSON.stringify(a), JSON.stringify(text))
        assert.deepEqual(Reflect.ownKeys(a), [])
        assert.ok(Object.isFrozen(a))
      }
    }
  } finally {
    BM4.setFSOffset(0)
  }
})

test('large multiplicities serialize without expanding or retaining padded columns', () => {
  const n = 10n ** 24n
  for (const [a, b] of [
    [new BM4(n), BM4.from('(0,0,0)').mul(n)],
    [BM4.OMEGA.mul(n), BM4.from('0 100').mul(n)],
    [
      BM4.EPSILON_0.add(BM4.OMEGA.mul(n)).add(7),
      BM4.from('000 11 0 100').add(BM4.OMEGA.mul(n - 1n)).add(7),
    ],
  ]) {
    const text = a.toBMS()
    assert.equal(text, b.toBMS())
    assert.ok(text.length < 100)
    assert.equal(JSON.stringify(a), JSON.stringify(text))
    assert.equal(BM4.fromString(text).toBMS(), text)
    assert.ok(BM4.fromString(text).eq(b))
  }
})

test('mutating the input or an exported matrix cannot change a stored value', () => {
  const d = [[0, 0, 0], [1, 1, 0], [0], [1]]
  const a = new BM4(d)
  const b = new BM4(a)
  d[1][0] = 0
  a.toArray()[1][1] = 0
  a.toParents()[3][0] = 0
  assert.equal(a.toJSON(), '(0,0)(1,1)(0,0)(1,0)')
  assert.equal(b.toBOCF(), 'ψB(Ω)+ω')
  assert.equal(b.toMOCF(), 'ψM(0)+ω')
})

test('CJS and direct script bundles', () => {
  const cjs = createRequire(import.meta.url)('bms-ordinal').default
  const browser = runInNewContext(
    readFileSync(new URL('../dist/bms-ordinal.js', import.meta.url), 'utf8') + '\nBM4',
  )
  for (const Lib of [cjs, browser]) {
    assert.equal(Lib.pow('ω', 2).fs(3).toCNF(), 'ω·3')
    assert.equal(Lib.fs('ω', 5, { offset: 1 }).toBigInt(), 6n)
  }
})
