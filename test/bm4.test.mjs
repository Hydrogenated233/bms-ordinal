import test from 'node:test'
import assert from 'node:assert/strict'
import BM4 from '../dist/index.js'

test('BMExamples.lean — numerical and parent inputs agree at the required height', () => {
  const a = new BM4('()(1,1)(2,2,1)')
  assert.equal(a.toBMS(), '(0,0,0)(1,1,1)')
  assert.deepEqual(
    BM4.fromParents([
      [0, 0, 0],
      [1, 1],
      [2, 2, 2],
    ]).toArray(),
    a.toArray(),
  )
  assert.deepEqual(a.toParents(), [
    [0, 0, 0],
    [1, 1, 1],
  ])
  assert.equal(BM4.isStandard('()(1,1)(2,2,1)'), false)
  assert.equal(BM4.isStandard(a.toBMS()), true)
})

test('BMExamples.lean — five columns grow to nine', () => {
  const a = new BM4([[], [1, 1], [2, 2], [3, 3, 1], [4, 3]])
  assert.deepEqual(a.toArray(), [
    [0, 0, 0],
    [1, 1, 1],
    [2, 1, 0],
    [1, 1, 0],
    [2, 2, 1],
    [3, 2, 0],
    [2, 2, 0],
    [3, 3, 1],
    [4, 3, 0],
  ])
})

test('invalid depths, parent pointers and syntax are rejected', () => {
  for (const input of ['()(1)(2,2)', '()(0,1)', '(1)', '(-1)', '()(1,)', '()(1,1)(2,0,1)'])
    assert.throws(() => new BM4(input))
  assert.throws(() => BM4.fromParents('(0)(0)(1)'))
  assert.throws(() => BM4.fromParents('()(2)'))
  assert.throws(() => new BM4([[], [1.5]]))
})

test('default starts at zero, optional offset 1 reproduces BM4', () => {
  const w = new BM4('()(1)')
  for (let n = 0; n < 6; n++) {
    assert.equal(w.expand(n).toBigInt(), BigInt(n))
    assert.equal(w.fs(n, { offset: 1 }).toBigInt(), BigInt(n + 1))
  }
  assert.equal(new BM4('()(1)()(1)').fs(0).toBMS(), '(0)(1)')
  assert.equal(new BM4('()(1)(1)').fs(2).toBMS(), '(0)(1)(0)(1)')
  assert.equal(new BM4('()(1)(2)').fs(0).toBMS(), '(0)')
  assert.equal(new BM4('()(1,1)').fs(3).toBMS(), '(0)(1)(2)')
  assert.equal(new BM4(0).fs(0).toBigInt(), 0n)
})

test('a final (1) repeats the entire previous principal term without allocating copies', () => {
  const big = 10n ** 24n
  assert.equal(BM4.fs('ω^2', big).width, 2n * big)
  assert.ok(BM4.fs('ω^2', big).eq(BM4.OMEGA.mul(big)))
  assert.ok(BM4.fs('ε0*ω', big).eq(BM4.EPSILON_0.mul(big)))
  assert.throws(() => BM4.fs('ω', -1), RangeError)
  assert.throws(() => BM4.fs('ω', 1, { offset: 2 }), RangeError)
})

test('setFSOffset affects later calls on old and new values and allows one-call overrides', () => {
  const w = BM4.OMEGA
  const square = w.pow(2)
  assert.equal(BM4.fsOffset, 0)
  BM4.setFSOffset(1)
  try {
    assert.equal(BM4.fsOffset, 1)
    assert.equal(w.fs(3).toBigInt(), 4n)
    assert.equal(BM4.fs('ω', 0).toBigInt(), 1n)
    assert.equal(BM4.expand(w, 5n).toBigInt(), 6n)
    assert.equal(new BM4('ω').expand(0).toBigInt(), 1n)
    assert.equal(square.fs(0).fs(2).toBigInt(), 3n)
    assert.ok(square.expand(0, { offset: 0 }).isZero())
    assert.equal(BM4.fs(w, 2, { offset: 0 }).toBigInt(), 2n)
    assert.equal(w.fs(2, {}).toBigInt(), 3n)
    assert.equal(w.add(1).fs(80).toCNF(), 'ω')
    assert.ok(BM4.ZERO.fs(0).isZero())
    for (const invalid of [-1, 2, 0.5, null, '0', false, undefined]) {
      assert.throws(() => BM4.setFSOffset(invalid), RangeError)
      assert.equal(BM4.fsOffset, 1)
    }
  } finally {
    BM4.setFSOffset(0)
  }
  assert.equal(w.fs(0).toBigInt(), 0n)
  assert.ok(square.expand(0).isZero())
})
