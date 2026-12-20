import test from 'node:test'
import assert from 'node:assert/strict'
import BM4 from '../dist/index.js'

test('BOCF display follows EBO Translator, including subscript grouping and coefficients', () => {
  assert.equal(BM4.ZERO.toBOCF(), '0')
  assert.equal(BM4.from('ω^2·3+5').toBOCF(), 'ψB(2)×3+5')
  assert.equal(BM4.from('ε0+ω').toBOCF(), 'ψB(Ω)+ω')
  assert.equal(BM4.from('()(1,1)(2,2)').toBOCF(), 'ψB(Ω_2)')
  assert.equal(BM4.from('()(1,1)(2,2,1)').toBOCF(), 'ψB(Ω_{ω})')
  assert.equal(BM4.from('()(1,1,1)(2,1,1)').toBOCF(), 'ψB(Ω_{ψB(2)})')
  assert.equal(BM4.from('()(1,1,1)(2,1,1)(3,1)(1,1,1)').toBOCF(), 'ψB(Ω_{Ω_{ω}})')
  assert.equal(BM4.from('()(1,1,1)(2,1)(3,2)').toBOCF(), 'ψB(Ω_{ω+1})')
  assert.equal(BM4.from('()(1,1,1)(2,1,1)(3,1)').toBOCF(), 'ψB(Ω_{Ω})')
})

test('conversion stops at EBO without affecting BM4', () => {
  for (const text of ['()(1,1,1,1)', '()(1,1,1)(2,2,2)', '()(1,1,1)(2,1,1)(3,1)(2)']) {
    const a = new BM4(text)
    assert.throws(() => a.toBOCF(), /BOCF/)
    assert.ok(a.eq(a.toBMS()))
  }
  assert.equal(BM4.from('(0,0,0,0)(1,1)').toBOCF(), 'ψB(Ω)')
})

test('approaching EBO preserves nested cardinal indices in either notation', () => {
  let b = 'Ω', m = 'Ω'
  assert.equal(BM4.EBO.fs(0).toBOCF(), '1')
  for (let i = 1; i <= 7; i++) {
    b = 'Ω_{' + b + '}'
    m = 'Ω[' + m + ']'
    const a = BM4.EBO.fs(i)
    assert.equal(a.toBOCF(), 'ψB(' + b + ')')
    assert.equal(a.toMOCF(), 'ψM(' + m + ')')
    assert.equal(BM4.fromOCF('ψB(' + m + ')').toJSON(), a.toBMS())
    assert.equal(BM4.fromOCF('ψM(' + b + ')').toJSON(), a.toBMS())
  }
})

test('BM4, BOCF and MOCF are reversible below EBO', () => {
  for (const [matrix, b, m] of [
    ['0', '0', '0'],
    ['()(1,1)', 'ψB(Ω)', 'ψM(0)'],
    ['()(1,1)(1,1)', 'ψB(Ω×2)', 'ψM(1)'],
    ['()(1,1)(2,2)', 'ψB(Ω_2)', 'ψM(ψM[1](0))'],
    ['0 111 211 31', 'ψB(Ω_{Ω})', 'ψM(Ω[Ω])'],
  ]) {
    const a = new BM4(matrix)
    assert.equal(a.toBOCF(), b)
    assert.equal(a.toMOCF(), m)
    assert.ok(BM4.fromOCF(b).eq(a))
    assert.ok(BM4.fromOCF(m).eq(a))
  }
  assert.ok(BM4.fromOCF('ψM(Ω[Ω])').add(1).gt(BM4.fromOCF('ψB(Ω_{Ω})')))
  assert.throws(() => BM4.fromOCF('1+ω'))
  assert.throws(() => BM4.fromOCF('Ω[2]'))
  assert.throws(() => BM4.fromOCF('ψB(ψB(Ω))'))
  const ebo = new BM4('0 111 211 31 2')
  assert.throws(() => ebo.toBOCF(), /EBO/)
  assert.throws(() => ebo.toMOCF(), /EBO/)
  assert.ok(ebo.gt(BM4.fromOCF('ψM(Ω[Ω])')))
})
