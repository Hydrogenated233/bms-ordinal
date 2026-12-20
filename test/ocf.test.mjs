import test from 'node:test'
import assert from 'node:assert/strict'
import BM4 from '../dist/index.js'

test('one OCF constructor distinguishes ψB(0) from ψM(0)', () => {
  assert.equal(BM4.fromOCF('ψB(0)').toBigInt(), 1n)
  assert.ok(BM4.fromOCF('ψM(0)').eq(BM4.EPSILON_0))
  assert.ok(BM4.fromOCF('ψ(0)', { defaultPsi: 'B' }).eq(1))
  assert.ok(BM4.fromOCF('ψ(0)', { defaultPsi: 'M' }).eq(BM4.EPSILON_0))
  assert.throws(() => BM4.fromOCF('ψ(0)'), /ψB.*ψM/)
  assert.equal('fromBOCF' in BM4, false)
  assert.equal('fromMOCF' in BM4, false)
})

test('nested tags are local, including tags in indices and uncountable inner terms', () => {
  assert.ok(BM4.fromOCF('ψM(ψB(0))').eq('0 11 11'))
  assert.ok(BM4.fromOCF('ψB(Ω[ψM(0)])').eq('0 111 211 3 41'))
  assert.ok(BM4.fromOCF('ψM(Ω_{ψB(1)})').eq('0 111'))
  assert.ok(BM4.fromOCF('ψB(Ω)+ψM(0)+ψB(1)').eq('ε0·2+ω'))
  assert.ok(BM4.fromOCF('ψM(ψB(0))+ψ(0)', { defaultPsi: 'B' }).eq('0 11 11 0'))
  assert.ok(BM4.fromOCF('ψM(ψ[1](0))', { defaultPsi: 'B' }).eq('0 11 22'))
  assert.ok(BM4.fromOCF('ψM(ψB_1(0)+ψ(0))').eq('0 11 21 11 2 31'))
  assert.throws(() => BM4.fromOCF('ψB(ψM(0))'), /闭包/)
  assert.throws(() => BM4.fromOCF('ψM(0)+ψ(0)'), /ψB.*ψM/)
  assert.throws(() => BM4.fromOCF('ψM(0)', { defaultPsi: 'X' }), /defaultPsi/)
})

test('both index syntaxes apply to ψB, ψM and Ω in either system', () => {
  for (const suffix of ['_1', '_{1}', '[1]', '₁']) {
    assert.ok(BM4.fromOCF('ψM(ψB' + suffix + '(0))').eq('0 11 21'))
    assert.ok(BM4.fromOCF('ψM(ψM' + suffix + '(0))').eq('0 11 22'))
  }
  for (const tag of ['ψB', 'ψM']) {
    assert.ok(BM4.fromOCF(tag + '(Ω[ω])').eq('0 111'))
    assert.ok(BM4.fromOCF(tag + '(Ω_{ω})').eq('0 111'))
  }
})

test('each output method emits just its own canonical notation, even for mixed inputs', () => {
  assert.equal('toOCF' in BM4.prototype, false)
  for (const [input, b, m] of [
    ['ψM(ψB[1](0))', 'ψB(ψB_1(Ω))', 'ψM(Ω)'],
    ['ψM(ψM_1(0))', 'ψB(Ω_2)', 'ψM(ψM[1](0))'],
    ['ψB(Ω[Ω])', 'ψB(Ω_{Ω})', 'ψM(Ω[Ω])'],
    ['ψM(0)+ψB(Ω)+ψB(1)', 'ψB(Ω)×2+ω', 'ψM(0)·2+ω'],
  ]) {
    const a = BM4.fromOCF(input)
    assert.equal(a.toBOCF(), b)
    assert.equal(a.toMOCF(), m)
    assert.equal(BM4.fromOCF(b).toMOCF(), m)
    assert.equal(BM4.fromOCF(m).toBOCF(), b)
    assert.equal(BM4.fromOCF(m).toJSON(), BM4.fromOCF(b).toJSON())
  }
})

test('tagged terms also work as operands in general BM4 arithmetic', () => {
  assert.ok(new BM4('ψB(0) + ψM(0)').eq(BM4.EPSILON_0))
  assert.ok(BM4.fromString('ψB(0) ⊕ ψM(0)').eq('ε0 + 1'))
  assert.ok(BM4.from('(ψM(0) + ω) × 2').eq('ε0·2+ω'))
  assert.ok(BM4.from('ψB_{0}(Ω[ψM(0)])+BMS[()(1)]').eq('0 111 211 3 41 0 1'))
  assert.ok(BM4.from('ψM[0](ψB_1(0))+ψB(0)').eq('0 11 21 0'))
  assert.ok(BM4.from('ω^ψB(1)').eq('ω^ω'))
  assert.ok(BM4.pow('ψB(1)', 'ψM(0)').eq('ε0'))
  assert.ok(BM4.from('ψM(0)×3+ω{ψB(1)}').eq('ε0·3+ω^ω'))
  for (const x of [BM4.from('ε0·2+ω^2+3'), BM4.from('0 111 211 31'), BM4.from('ω^(ω+1)')]) {
    assert.ok(x.eq(x.toBOCF()))
    assert.ok(x.eq(x.toMOCF()))
  }
  for (const s of ['ψM(0', 'ψB[0](0]', 'ψM(0))', 'ψM(0)ψB(0)', 'ψB(foo)', 'ψ(0)', 'ψB(1) + '])
    assert.throws(() => BM4.from(s), undefined, s)
})
