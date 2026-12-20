import test from 'node:test'
import assert from 'node:assert/strict'
import BM4 from '../dist/index.js'

test('ordinal addition absorbs smaller trailing terms, natural addition keeps them', () => {
  const w = BM4.OMEGA
  assert.ok(BM4.add(1, w).eq(w))
  assert.ok(BM4.naturalAdd(1, w).eq(w.add(1)))
  assert.ok(w.add(1).gt(w))
  assert.ok(w.lt(BM4.EPSILON_0))
  assert.ok(BM4.cmp(w, '()(1,0)') === 0)
  const a = new BM4('()(1)(1)()(1)()')
  assert.equal(a.add(w).toBMS(), '(0)(1)(1)(0)(1)(0)(1)')
  assert.ok(a.naturalAdd(w).eq(w.naturalAdd(a)))
  assert.ok(a.naturalAdd(w).eq(a.add(w).add(1)))
  assert.equal(a.toBMS(), '(0)(1)(1)(0)(1)(0)')
  assert.equal(BM4.add(2n ** 100n, 1).toBigInt(), 1267650600228229401496703205377n)
})

test('order predicates and extrema compare normalized columns with numeric entries', () => {
  const a = BM4.from('()(1,1)(2,2,1)'),
    b = '()(1,1,1)'
  assert.ok(BM4.eq(a, b) && a.lte(b) && BM4.gte(a, b))
  assert.ok(a.neq(BM4.OMEGA) && BM4.neq(1, 2) && !BM4.gt(1, 2))
  assert.ok(BM4.min(a, 1).eq(1) && BM4.max(1, a).eq(b))
  assert.ok(a.max(1).eq(b) && a.min(1).eq(1))
  const tower = Array.from({ length: 11 }, (_, i) => [i])
  assert.ok(BM4.lt([...tower.slice(0, -1), [9]], tower))
  assert.ok(BM4.lte(2n, 2) && a.gte(2))
})

test('ordinal products and leading exponents', () => {
  const w = BM4.OMEGA,
    e = BM4.EPSILON_0
  assert.ok(BM4.mul(2, w).eq(w))
  assert.ok(w.mul(2).eq(w.add(w)))
  assert.ok(w.add(1).mul(2).eq(w.mul(2).add(1)))
  assert.ok(
    w
      .add(2)
      .mul(w.add(3))
      .eq(new BM4('()(1)(1)').add(w.mul(3)).add(2)),
  )
  assert.equal(w.mul(w).toBMS(), '(0)(1)(1)')
  assert.ok(w.mul(e).eq(e))
  assert.equal(e.mul(w).toBMS(), '(0,0)(1,1)(1,0)')
  assert.equal(e.mul(e).toBMS(), '(0,0)(1,1)(1,0)(2,1)')
  assert.ok(e.mul(w).logOmega().eq(e.add(1)))
  assert.ok(e.mul(e).logOmega().eq(e.mul(2)))
  assert.ok(e.mul(0).eq(0) && BM4.ZERO.mul(e).eq(0))
  assert.equal(BM4.mul(12n, 10n ** 24n).toBigInt(), 12n * 10n ** 24n)
})

test('powers with finite, limit and successor exponents', () => {
  const w = BM4.OMEGA,
    e = BM4.EPSILON_0
  assert.ok(BM4.pow(0, 0).eq(1) && BM4.pow(0, w).eq(0) && BM4.pow(1, e).eq(1))
  assert.equal(BM4.pow(2, 100).toBigInt(), 1267650600228229401496703205376n)
  assert.ok(BM4.pow(2, w).eq(w))
  assert.ok(BM4.pow(3, w.add(2)).eq(w.mul(9)))
  assert.ok(BM4.pow(2, w.mul(2)).eq(w.pow(2)))
  assert.ok(BM4.pow(2, w.pow(2)).eq(w.pow(w)))
  assert.ok(BM4.pow(2, w.pow(w)).eq(w.pow(w.pow(w))))
  assert.ok(w.add(1).pow(2).eq(w.pow(2).add(w).add(1)))
  assert.equal(w.pow(w).toBMS(), '(0)(1)(2)')
  assert.ok(w.add(1).pow(w).eq(w.pow(w)))
  assert.ok(w.pow(e).eq(e))
  assert.ok(e.pow(2).eq(e.mul(e)))
  assert.ok(e.pow(w).eq(BM4.omegaPow(e.mul(w))))
  assert.ok(w.pow(w.add(2)).eq(w.pow(w).mul(w.pow(2))))
  assert.ok(
    w
      .add(2)
      .pow(w.add(1))
      .eq(w.pow(w).mul(w.add(2))),
  )
})

test('variadic extrema, natural sum and normalized concatenation', () => {
  assert.ok(BM4.min('ω', 4, 2).eq(2))
  assert.ok(BM4.max(1, 4, 'ω').eq('ω'))
  assert.ok(BM4.OMEGA.min(2, 1).eq(1) && BM4.OMEGA.max(4, 'ε0').eq('ε0'))
  const values = [
    '0',
    '1',
    '3',
    'ω',
    'ω+1',
    'ω^2',
    'ω^ω',
    'ε0',
    'ε0·2+ω',
    '()(1,1)(2,1)',
    '()(1,1,1)',
  ].map(BM4.from)
  for (const a of values)
    for (const b of values) {
      assert.ok(a.add(b).eq(new BM4([...a.toArray(), ...b.toArray()])))
      assert.ok(a.naturalSum(b).eq(BM4.naturalSum(b, a)))
      assert.ok(a.naturalSum(b).gte(a.add(b)))
      assert.equal(a.cmp(b) + b.cmp(a), 0)
    }
})
