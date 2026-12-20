import test from 'node:test'
import assert from 'node:assert/strict'
import BM4 from '../dist/index.js'

test('log takes the argument first and agrees with logOmega at base ω', () => {
  for (const a of [BM4.ONE, BM4.from(12), BM4.from('ω^3·4 + ω + 5'), BM4.EPSILON_0, BM4.EBO]) {
    assert.ok(a.log(BM4.OMEGA).eq(a.logOmega()))
    assert.ok(BM4.log(a, '0 1').eq(a.logOmega()))
  }
  assert.throws(() => BM4.ZERO.log(2), RangeError)
  assert.throws(() => BM4.ONE.log(0), RangeError)
  assert.throws(() => BM4.OMEGA.log(1), RangeError)
})

test('finite bases use exact integer thresholds and the transfinite part of the exponent', () => {
  for (const [a, b, q] of [
    [1, 2, 0], [9, 10, 0], [10, 10, 1], [80, 3, 3], [81, 3, 4], [82, 3, 4],
    [2n ** 10000n - 1n, 2, 9999], [10n ** 5000n - 1n, 10, 4999], [10n ** 5000n, 10, 5000],
    ['ω', 2, 'ω'], ['ω·7 + 999', 2, 'ω + 2'], ['ω·8', 2, 'ω + 3'],
    ['ω^2·90 + ω', 3, 'ω·2 + 4'], ['ω^ω·26', 3, 'ω^2 + 2'],
    ['ω^(ω^ω + ω·3 + 5)·4', 2, 'ω^ω + ω^2·3 + ω·5 + 2'],
    ['ε₀', 7, 'ε₀'], [BM4.EBO.mul(9), 3, BM4.EBO.add(2)],
  ]) assert.ok(BM4.log(a, b).eq(q), String(a).slice(0, 50))
})

test('pure infinite powers use ordinal division with the divisor on the left', () => {
  for (const [a, b, q] of [
    ['ω^7 + 1', 'ω^2', 3],
    ['ω^(ω + 5)', 'ω^2', 'ω + 2'],
    ['ω^(ω·5 + 1)', 'ω^(ω·2 + 1)', 2],
    ['ω^(ω·4)', 'ω^(ω·2 + 1)', 1],
    ['ω^(ω·4 + 1)', 'ω^(ω·2 + 1)', 2],
    ['ω^(ω^3 + ω^2·2 + ω·3)', 'ω^ω', 'ω^2 + ω·2 + 3'],
    ['ω^(ω^(ω·3 + 2) + ω^ω)', 'ω^(ω^(ω·2 + 1))', 'ω^(ω + 2)'],
    ['ω^(ω^ω + ω^4)', 'ω^(ω^2)', 'ω^ω + ω^2'],
    ['ε₀', 'ω^ω', 'ε₀'], ['ε₀^5', 'ε₀', 5],
  ]) {
    const result = BM4.log(a, b)
    assert.ok(result.eq(q), a + ' log base ' + b)
    assert.ok(BM4.pow(b, result).lte(a))
    assert.ok(BM4.pow(b, result.add(1)).gt(a))
  }
})

test('successor powers compare every significant coefficient and tail at the boundary', () => {
  for (const [a, b, q] of [
    ['ω^2', 'ω+1', 1],
    ['ω^2+ω', 'ω+1', 1],
    ['ω^2+ω+1', 'ω+1', 2],
    ['ω^2+ω·2', 'ω+1', 2],
    ['ω^3·2 + 999', 'ω·3', 2],
    ['ω^3·3', 'ω·3', 3],
    ['ω^3·2 + ω^2·6 + ω·6 + 2', 'ω·2+3', 2],
    ['ω^3·2 + ω^2·6 + ω·6 + 3', 'ω·2+3', 3],
    ['ω^4 + ω^3·2 + ω^2·3 + ω·2 + 2', 'ω^2+ω·2+3', 1],
    ['ω^4 + ω^3·2 + ω^2·3 + ω·2 + 3', 'ω^2+ω·2+3', 2],
    ['ω^ω', 'ω+1', 'ω'],
    ['ω^(ω+1) + ω^3', 'ω+1', 'ω'],
    ['ω^(ω+1) + ω^ω', 'ω+1', 'ω+1'],
    ['ω^(ω+2) + ω^(ω+1)·2 + ω^ω·3', 'ω^2+ω·2+3', 'ω+1'],
    ['ω^(ω+3)', 'ω^2+1', 'ω+1'],
  ]) {
    const result = BM4.from(a).log(b)
    assert.ok(result.eq(q), a + ' log base ' + b + ' got ' + result.toCNF())
    assert.ok(BM4.pow(b, result).lte(a))
    assert.ok(BM4.pow(b, result.add(1)).gt(a))
  }
})

test('finite-base log reuses fixed points even when one extra matrix column exceeds the budget', () => {
  const fixed = BM4.from([[], Array(340000).fill(1)])
  assert.equal(fixed.width, 2n)
  assert.ok(fixed.logOmega().eq(fixed))
  assert.ok(fixed.log(2).eq(fixed))
  assert.ok(fixed.mul(8).log(2).eq(fixed.add(3)))
})

test('log brackets arbitrary inputs and inverts powers independently of the FS offset', () => {
  const bases = [2, 7, 'ω+1', 'ω·3+4', 'ω^2+ω', 'ω^(ω+1)+ω+3', 'ε₀', '0 1111'].map(BM4.from)
  const values = [1, 35, 'ω·7+2', 'ω^2+ω', 'ω^ω', 'ω^(ω+1)+ω^ω', 'ε₀+1', BM4.EBO, '0 11111'].map(BM4.from)
  const original = BM4.fsOffset
  try {
    for (const offset of [0, 1]) {
      BM4.setFSOffset(offset)
      for (const b of bases) {
        for (const a of values) {
          const q = a.log(b)
          assert.ok(b.pow(q).lte(a))
          assert.ok(b.pow(q.add(1)).gt(a))
          assert.ok(b.pow(a).log(b).eq(a))
        }
      }
    }
  } finally {
    BM4.setFSOffset(original)
  }
})

test('log handles large and mixed inputs without expanding the candidate power', () => {
  // (ω+1)^5000 has over 12 million cells, but ω^5000 needs just 5001.
  const a = BM4.omegaPow(5000)
  assert.ok(a.log('ω+1').eq(4999))
  assert.ok(a.add('ω^4999').log('ω+1').eq(4999))
  const n = 10n ** 1000n
  assert.ok(BM4.OMEGA.mul(n).add(100).log(10).eq('ω + 1000'))
  assert.ok(BM4.from('0 1111').log('ψM(0)').eq('0 1111'))
  assert.ok(BM4.fromOCF('ψM(ψB[1](0))').log(BM4.EPSILON_0).eq('0 11 21'))
  assert.ok(BM4.log([[0], [1], [1]], [[0], [1], [0]]).eq(1))
  const tower = BM4.from(Array.from({ length: 5000 }, (_, i) => [i]))
  assert.ok(tower.log(2).eq(tower.logOmega()))
  assert.ok(tower.log('ω+1').eq(tower.logOmega()))
})
