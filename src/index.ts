import {
  MAX_CELLS,
  checkSize,
  control,
  depths,
  expandBlock,
  normalize,
  parents,
  read,
  standard,
} from './bm4.js'
import type { Matrix, Input } from './bm4.js'
import { fromOCF as parseOCF, formatOCF } from './ocf.js'

export type OrdinalSource = BM4 | number | bigint | Input
export type SequenceOptions = { offset?: 0 | 1 }
export type OCFInputOptions = { defaultPsi?: 'B' | 'M' }
type Term = { base: Matrix; count: bigint }

function checkOffset(offset: 0 | 1) {
  if (offset !== 0 && offset !== 1) throw new RangeError('Expected offset 0 or 1')
  return offset
}

// Compare equal-prefix tables by column, padding missing high rows with 0.
// Given the same prefix, possible parent addresses and depths increase together.
function compareBase(a: Matrix, b: Matrix) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    for (let j = 0; j < Math.max(a[i].length, b[i].length); j++) {
      const d = (a[i][j] ?? 0) - (b[i][j] ?? 0)
      if (d) return d < 0 ? -1 : 1
    }
  }
  return a.length === b.length ? 0 : a.length < b.length ? -1 : 1
}

// Each principal term has its own minimal rectangular matrix. A taller
// summand or an input's padding must not affect the other terms.
function minimalBase(base: Matrix) {
  let height = 1
  for (const col of base) {
    height = Math.max(height, control(col))
    if (height === col.length) return base
  }
  return base.map((col) => col.slice(0, height))
}

// Zero columns separate additive principal terms in a standard matrix.
function collect(d: Matrix) {
  const terms: Term[] = []
  for (let i = 0; i < d.length; ) {
    let end = i + 1
    while (end < d.length && d[end][0]) end++
    const base = d.slice(i, end)
    const last = terms.at(-1)
    if (last && compareBase(last.base, base) === 0) last.count++
    else terms.push({ base: minimalBase(base), count: 1n })
    i = end
  }
  return terms
}

function nat(value: number | bigint) {
  if ((typeof value !== 'bigint' && !Number.isSafeInteger(value)) || value < 0)
    throw new RangeError('Expected a nonnegative safe integer or bigint')
  return BigInt(value)
}

// Read the exponent one bit at a time, testing powers b^(2^i) exactly.
function integerLog(value: bigint, base: bigint) {
  if (value < base) return 0n
  if (base === 2n) return BigInt(value.toString(2).length - 1)
  const powers = [base]
  for (let p = base; p <= value / p; ) {
    p *= p
    powers.push(p)
  }
  let result = 0n
  for (let i = powers.length - 1; i >= 0; i--) {
    result *= 2n
    if (powers[i] <= value) {
      value /= powers[i]
      result++
    }
  }
  return result
}

function pad(c: number[], height: number) {
  return c.concat(Array(height - c.length).fill(0))
}
function format(d: Matrix) {
  return d.map((c) => '(' + c.join(',') + ')').join('') || '0'
}

class BM4 {
  #terms: Term[] = []
  get height() {
    return this.#terms.reduce((h, t) => Math.max(h, t.base[0].length), 1)
  }

  static #make(terms: Term[]) {
    const result = new BM4()
    result.#terms = terms
    return result
  }

  constructor(value: OrdinalSource = 0) {
    if (value instanceof BM4) {
      this.#terms = value.#terms
    } else if (
      typeof value === 'number' ||
      typeof value === 'bigint' ||
      (typeof value === 'string' && /^\d+$/.test(value.trim()))
    ) {
      const count = nat(typeof value === 'string' ? BigInt(value) : value)
      if (count) this.#terms = [{ base: [[0]], count }]
    } else if (typeof value === 'string' && !/^\s*(?:[(（][\s0-9(),，（）]*|0+[\d\s]*)$/.test(value)) {
      this.#terms = parseExpression(value).#terms
    } else {
      this.#terms = collect(normalize(parents(read(value))))
    }
    Object.freeze(this)
  }

  static fromParents(value: Input) {
    const p = read(value)
    const d = depths(p)
    parents(d, p)
    return BM4.#make(collect(normalize(p)))
  }
  static isStandard(value: Input) {
    return standard(parents(read(value)))
  }

  get width(): bigint {
    return this.#terms.reduce((n, t) => n + BigInt(t.base.length) * t.count, 0n)
  }
  toArray(): Matrix {
    const height = this.height
    checkSize(this.width, height)
    const d: Matrix = []
    for (const { base, count } of this.#terms) {
      for (let i = 0; i < Number(count); i++) {
        for (const c of base) d.push(pad(c, height))
      }
    }
    return d
  }
  toParents(): Matrix {
    return parents(this.toArray())
  }
  /** Canonical BM4. Beyond the materialization limit use exact repeated terms. */
  toBMS() {
    const height = this.height
    if (this.width * BigInt(height) > MAX_CELLS) return this.#compressed()
    if (this.isZero()) return '0'
    return this.#terms
      .map(({ base, count }) => format(base.map((c) => pad(c, height))).repeat(Number(count)))
      .join('')
  }

  isZero() {
    return this.#terms.length === 0
  }
  isFinite() {
    return this.isZero() || this.#terms[0].base.length === 1
  }
  isSuccessor() {
    return this.#terms.at(-1)?.base.length === 1
  }
  isLimit() {
    return !this.isZero() && !this.isSuccessor()
  }
  toBigInt() {
    if (!this.isFinite()) throw new RangeError('Infinite ordinal')
    return this.#terms[0]?.count ?? 0n
  }

  static #fsOffset: 0 | 1 = 0
  static get fsOffset() {
    return BM4.#fsOffset
  }

  /** Set the default for future fs and expand calls, including existing instances. */
  static setFSOffset(offset: 0 | 1) {
    BM4.#fsOffset = checkOffset(offset)
  }

  /** ω[n] = n + offset. An explicit offset overrides the default for this call only. */
  fs(n: number | bigint, { offset = BM4.fsOffset }: SequenceOptions = {}): BM4 {
    const count = nat(n) + BigInt(checkOffset(offset))
    if (this.isZero()) return this
    const { base, count: copies } = this.#terms.at(-1)!
    const terms = this.#terms.slice(0, -1)
    if (copies > 1n) terms.push({ base, count: copies - 1n })
    const last = base[base.length - 1]
    if (last[0] === 1 && !last[1]) {
      if (count) terms.push({ base: base.slice(0, -1), count })
    } else if (base.length > 1) {
      const expanded = depths(expandBlock(parents(base), count))
      for (const term of collect(expanded)) terms.push(term)
    }
    return BM4.#make(terms)
  }
  expand(n: number | bigint, options?: SequenceOptions) {
    return this.fs(n, options)
  }

  static readonly ZERO = new BM4(0)
  static readonly ONE = new BM4(1)
  static readonly OMEGA = new BM4('()(1)')
  static readonly EPSILON_0 = new BM4('()(1,1)')
  static readonly EBO = new BM4('0 111 211 31 2')

  /** Parse a countable OCF expression. A ψB or ψM tag overrides the enclosing notation. */
  static fromOCF(source: string, { defaultPsi }: OCFInputOptions = {}) {
    const matrix = parseOCF(source, defaultPsi)
    if (!BM4.isStandard(matrix)) throw new RangeError('OCF produced nonstandard BM4')
    return new BM4(matrix)
  }

  #formatOCF(mode: 'BOCF' | 'MOCF'): string {
    if (this.gte(BM4.EBO)) throw new RangeError(mode + ' requires α < EBO')
    if (this.width > 1800n) throw new RangeError(mode + ' exceeds 1800 BM4 columns')
    return formatOCF(this.toArray(), mode)
  }
  /** Canonical BOCF, with ψB and underscore subscripts. */
  toBOCF() {
    return this.#formatOCF('BOCF')
  }
  /** Canonical MOCF, with ψM and bracketed subscripts. */
  toMOCF() {
    return this.#formatOCF('MOCF')
  }

  static from(value: OrdinalSource): BM4 {
    return value instanceof BM4 ? value : new BM4(value)
  }
  static normalize(value: OrdinalSource) {
    return BM4.from(value)
  }

  cmp(value: OrdinalSource): -1 | 0 | 1 {
    const a = this.#terms,
      b = BM4.from(value).#terms
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      const order = compareBase(a[i].base, b[i].base)
      if (order) return order
      if (a[i].count !== b[i].count) return a[i].count < b[i].count ? -1 : 1
    }
    return a.length === b.length ? 0 : a.length < b.length ? -1 : 1
  }
  eq(b: OrdinalSource) {
    return this.cmp(b) === 0
  }
  neq(b: OrdinalSource) {
    return this.cmp(b) !== 0
  }
  lt(b: OrdinalSource) {
    return this.cmp(b) < 0
  }
  lte(b: OrdinalSource) {
    return this.cmp(b) <= 0
  }
  gt(b: OrdinalSource) {
    return this.cmp(b) > 0
  }
  gte(b: OrdinalSource) {
    return this.cmp(b) >= 0
  }
  min(...values: OrdinalSource[]) {
    let best: BM4 = this
    for (const value of values) {
      const b = BM4.from(value)
      if (b.lt(best)) best = b
    }
    return best
  }
  max(...values: OrdinalSource[]) {
    let best: BM4 = this
    for (const value of values) {
      const b = BM4.from(value)
      if (b.gt(best)) best = b
    }
    return best
  }

  add(value: OrdinalSource): BM4 {
    const b = BM4.from(value)
    if (!b.#terms.length) return this
    const head = b.#terms[0]
    let end = this.#terms.length
    while (end && compareBase(this.#terms[end - 1].base, head.base) < 0) end--
    const kept = this.#terms.slice(0, end)
    if (end && !compareBase(kept[end - 1].base, head.base)) {
      kept[end - 1] = { base: head.base, count: kept[end - 1].count + head.count }
      return BM4.#make(kept.concat(b.#terms.slice(1)))
    }
    return BM4.#make(kept.concat(b.#terms))
  }

  /** Hessenberg sum. Merge both decreasing lists, adding equal coefficients. */
  naturalAdd(value: OrdinalSource) {
    const b = BM4.from(value)
    const left = this.#terms,
      right = b.#terms,
      terms: Term[] = []
    let i = 0,
      j = 0
    while (i < left.length && j < right.length) {
      const order = compareBase(left[i].base, right[j].base)
      if (order > 0) terms.push(left[i++])
      else if (order < 0) terms.push(right[j++])
      else {
        terms.push({ base: left[i].base, count: left[i].count + right[j].count })
        i++
        j++
      }
    }
    return BM4.#make(terms.concat(left.slice(i), right.slice(j)))
  }

  static cmp(a: OrdinalSource, b: OrdinalSource) {
    return BM4.from(a).cmp(b)
  }
  static eq(a: OrdinalSource, b: OrdinalSource) {
    return BM4.from(a).eq(b)
  }
  static neq(a: OrdinalSource, b: OrdinalSource) {
    return BM4.from(a).neq(b)
  }
  static lt(a: OrdinalSource, b: OrdinalSource) {
    return BM4.from(a).lt(b)
  }
  static lte(a: OrdinalSource, b: OrdinalSource) {
    return BM4.from(a).lte(b)
  }
  static gt(a: OrdinalSource, b: OrdinalSource) {
    return BM4.from(a).gt(b)
  }
  static gte(a: OrdinalSource, b: OrdinalSource) {
    return BM4.from(a).gte(b)
  }
  static min(a: OrdinalSource, ...rest: OrdinalSource[]) {
    return BM4.from(a).min(...rest)
  }
  static max(a: OrdinalSource, ...rest: OrdinalSource[]) {
    return BM4.from(a).max(...rest)
  }
  naturalSum(value: OrdinalSource) {
    return this.naturalAdd(value)
  }
  static naturalSum(a: OrdinalSource, b: OrdinalSource) {
    return BM4.from(a).naturalAdd(b)
  }
  static add(a: OrdinalSource, b: OrdinalSource) {
    return BM4.from(a).add(b)
  }
  static naturalAdd(a: OrdinalSource, b: OrdinalSource) {
    return BM4.from(a).naturalAdd(b)
  }

  // A principal term without a (1,0,...) child above 1 is a fixed point.
  // Otherwise the suffix starting at the first such child is the lifted
  // remainder of the exponent. Its prefix contributes a fixed point or 0.
  static #exponent(base: Matrix): BM4 {
    if (base.length === 1) return BM4.ZERO
    const cut = base.findIndex((c) => c[0] === 1 && !c[1])
    if (cut < 0) return BM4.#make([{ base, count: 1n }])
    const suffix = base.slice(cut).map(([x, ...rest]) => [x - 1, ...rest])
    const tail = new BM4(suffix)
    if (cut === 1) return tail
    return BM4.#make([{ base: minimalBase(base.slice(0, cut)), count: 1n }]).add(tail)
  }

  /** Largest exponent in Cantor normal form. */
  logOmega() {
    if (this.isZero()) throw new RangeError('Zero has no leading exponent')
    return BM4.#exponent(this.#terms[0].base)
  }

  // Solve prefix + x = this for prefix < this. A smaller unmatched
  // term of prefix is absorbed by the remaining suffix of this.
  #removePrefix(prefix: BM4) {
    let i = 0
    for (const term of prefix.#terms) {
      const { base, count } = this.#terms[i]
      if (compareBase(base, term.base) !== 0) break
      if (count !== term.count) {
        const rest = this.#terms.slice(i)
        rest[0] = { base, count: count - term.count }
        return BM4.#make(rest)
      }
      i++
    }
    return i ? BM4.#make(this.#terms.slice(i)) : this
  }

  // Largest q with divisor·q <= this, for the two leading exponents.
  #divideDegree(divisor: BM4) {
    const head = divisor.#terms[0]
    const shift = divisor.logOmega()
    const terms: Term[] = []
    // For β > 0, divisor·ω^β = ω^(shift + β).
    for (const term of this.#terms) {
      if (compareBase(term.base, head.base) <= 0) break
      if (shift.isZero()) {
        terms.push(term)
      } else {
        const exponent = BM4.#exponent(term.base)
        const beta = exponent.#removePrefix(shift)
        terms.push(beta === exponent ? term : { base: BM4.#powerBase(beta), count: term.count })
      }
    }

    // A positive finite multiplier scales the head and retains the tail once.
    const i = terms.length
    const next = this.#terms[i]
    let exact = !next
    let n = 0n
    if (next && compareBase(next.base, head.base) === 0) {
      n = next.count / head.count
      if (next.count % head.count === 0n) {
        const tail = BM4.#make(this.#terms.slice(i + 1))
        const order = tail.cmp(BM4.#make(divisor.#terms.slice(1)))
        if (order < 0) n--
        exact = order === 0
      }
    }
    return { limit: BM4.#make(terms), n, exact }
  }

  // Compare this with b^(λ+n) only when the degrees tie and n > 0.
  // Here degree = d·λ + d·n, where d = log_ω b and λ is zero or a limit.
  // The last d·n has exactly as many terms as d. Read the power lazily:
  // even (ω+1)^n can have far more columns than the input ω^n.
  #belowSuccessorPower(b: BM4, degree: BM4, d: BM4, n: bigint) {
    const prefix = BM4.#make(degree.#terms.slice(0, -d.#terms.length))
    let i = 0
    const compareNext = (exponent: BM4, count: bigint) => {
      const actual = this.#terms[i++]
      if (!actual) return -1
      const order = i === 1 ? 0 : BM4.#exponent(actual.base).cmp(exponent)
      return order || (actual.count === count ? 0 : actual.count < count ? -1 : 1)
    }

    // In b^p · b, each infinite term of b is shifted by d·p. A finite
    // tail k contributes b^p · k, scaling just the next leading coefficient.
    let copies = 1n
    while (n > 0n) {
      n--
      const shift = prefix.add(d.mul(n))
      for (const term of b.#terms) {
        if (term.base.length === 1) break
        const exponent = term === b.#terms[0] ? d : BM4.#exponent(term.base)
        const order = compareNext(shift.add(exponent), term.count * copies)
        if (order) return order < 0
        copies = 1n
      }
      if (!b.isSuccessor()) return false
      copies = b.#terms.at(-1)!.count
    }
    // The last factor is b^λ = ω^(d·λ), including b^0 = 1.
    return compareNext(prefix, copies) < 0
  }

  /** Largest ordinal q such that base^q <= this. Requires this > 0 and base > 1. */
  log(base: OrdinalSource): BM4 {
    if (this.isZero()) throw new RangeError('Logarithm of zero')
    const b = BM4.from(base)
    if (b.lte(1)) throw new RangeError('Logarithm base must be greater than one')
    const order = this.cmp(b)
    if (order < 0) return BM4.ZERO
    if (order === 0) return BM4.ONE
    const degree = this.logOmega()
    if (b.eq(BM4.OMEGA)) return degree
    if (b.isFinite()) {
      // For finite b > 1, b^(ω·d + n) = ω^d · b^n.
      const n = integerLog(this.#terms[0].count, b.toBigInt())
      return BM4.OMEGA.mul(degree).add(n)
    }
    // The degree of b^q is d·q. Only an exact tie at a successor
    // can overshoot this value, and then the predecessor always fits.
    const d = b.logOmega()
    const { limit, n, exact } = degree.#divideDegree(d)
    const overshoot = exact && n > 0n && this.#belowSuccessorPower(b, degree, d, n)
    return limit.add(overshoot ? n - 1n : n)
  }
  static log(a: OrdinalSource, base: OrdinalSource) {
    return BM4.from(a).log(base)
  }

  // Prepend a root and raise only the first depth row. A successor
  // exponent repeats the previous power, and limit expansions commute
  // with this lift. Higher rows can make the lifted table nonstandard.
  static #powerBase(exponent: BM4): Matrix {
    const h = exponent.height
    checkSize(exponent.width + 1n, h)
    const d = exponent.toArray()
    for (const c of d) c[0]++
    d.unshift(Array(h).fill(0))
    return h === 1 ? d : minimalBase(normalize(parents(d)))
  }

  static omegaPow(value: OrdinalSource) {
    const e = BM4.from(value)
    return BM4.#make([{ base: BM4.#powerBase(e), count: 1n }])
  }

  mul(value: OrdinalSource): BM4 {
    const b = BM4.from(value)
    const height = Math.max(this.height, b.height)
    const terms: Term[] = []
    if (this.isZero() || b.isZero()) return BM4.ZERO
    const head = this.#terms[0]
    const degree = b.isFinite() ? BM4.ZERO : this.logOmega()
    let columns = 0
    for (const { base, count } of b.#terms) {
      if (base.length === 1) {
        // Only the final copy retains the lower terms of the left factor.
        terms.push({ base: head.base, count: head.count * count })
        return BM4.#make(terms.concat(this.#terms.slice(1)))
      }
      // For beta > 0, alpha * omega^beta = omega^(deg(alpha) + beta).
      let product = base
      if (!degree.isZero()) {
        const exponent = BM4.#exponent(base)
        const shifted = degree.add(exponent)
        // If the shift is absorbed, reuse the original power. Lifting a
        // fixed point again can exceed the matrix budget before normalization.
        if (!shifted.eq(exponent)) product = BM4.#powerBase(shifted)
      }
      columns += product.length
      checkSize(columns, height)
      terms.push({ base: product, count })
    }
    return BM4.#make(terms)
  }
  static mul(a: OrdinalSource, b: OrdinalSource) {
    return BM4.from(a).mul(b)
  }

  // For limit lambda, solve omega * q = lambda term by term. Since
  // 1 + gamma = gamma for infinite gamma, only finite exponents change.
  static #divideLimitByOmega(limit: BM4) {
    const quotient = limit.#terms.map(({ base, count }) => {
      const finiteExponent = base.every((c) => c[0] <= 1 && !c[1])
      return { base: finiteExponent ? base.slice(0, -1) : base, count }
    })
    return BM4.#make(quotient)
  }

  pow(value: OrdinalSource): BM4 {
    const b = BM4.from(value)
    if (b.isZero() || this.eq(1)) return BM4.ONE
    if (b.eq(1)) return this
    if (this.isZero()) return BM4.ZERO
    if (this.eq(BM4.OMEGA)) return BM4.omegaPow(b)

    // b = lambda + n, with lambda zero or a nonzero limit.
    let n = b.isSuccessor() ? b.#terms.at(-1)!.count : 0n
    const limit = n ? BM4.#make(b.#terms.slice(0, -1)) : b
    if (this.isFinite()) {
      const a = this.toBigInt()
      if (n * BigInt(a.toString(2).length - 1) > 8_000_000n)
        throw new RangeError('Finite power exceeds bit budget')
      const finite = new BM4(a ** n)
      if (limit.isZero()) return finite
      return BM4.omegaPow(BM4.#divideLimitByOmega(limit)).mul(finite)
    }
    if (this.#terms.length === 1 && this.#terms[0].count === 1n)
      return BM4.omegaPow(this.logOmega().mul(b))

    let result = limit.isZero() ? BM4.ONE : BM4.omegaPow(this.logOmega().mul(limit))
    let factor: BM4 = this
    while (n) {
      if (n & 1n) result = result.mul(factor)
      n >>= 1n
      if (n) factor = factor.mul(factor)
    }
    return result
  }
  static pow(a: OrdinalSource, b: OrdinalSource) {
    return BM4.from(a).pow(b)
  }

  static fs(a: OrdinalSource, n: number | bigint, options?: SequenceOptions) {
    return BM4.from(a).fs(n, options)
  }
  static expand(a: OrdinalSource, n: number | bigint, options?: SequenceOptions) {
    return BM4.from(a).fs(n, options)
  }
  static fromString(text: string) {
    return new BM4(text)
  }

  #compressed() {
    return this.#terms
      .map(({ base, count }) => {
        if (base.length === 1) return String(count)
        const literal = 'BMS[' + format(base) + ']'
        return count === 1n ? literal : literal + '*' + count
      })
      .join('+')
  }
  /** Compact display for finite ordinals and large multiplicities. */
  toString() {
    if (this.isFinite()) return String(this.toBigInt())
    return this.width * BigInt(this.height) <= 4096n ? this.toBMS() : this.#compressed()
  }
  toJSON() {
    return this.toBMS()
  }

  /** Cantor normal form, leaving unnamed epsilon fixed points in BM4. */
  toCNF(): string {
    return (
      this.#terms
        .map(({ base, count }) => {
          if (base.length === 1) return String(count)
          const exponent = BM4.#exponent(base)
          let power = 'ω'
          if (exponent.#terms[0].base === base) {
            power = exponent.eq(BM4.EPSILON_0) ? 'ε₀' : 'BMS[' + format(base) + ']'
          } else if (!exponent.eq(1)) {
            const text = exponent.toCNF()
            const grouped =
              !exponent.isFinite() && (exponent.#terms.length > 1 || exponent.#terms[0].count > 1n)
            power += grouped ? '^(' + text + ')' : '^' + text
          }
          return count === 1n ? power : power + '·' + count
        })
        .join(' + ') || '0'
    )
  }
}

export { BM4, BM4 as default, BM4 as BMSOrdinal }

// Expressions use explicit BMS[...] literals inside arithmetic so that
// parentheses also work for grouping. No JavaScript evaluation is involved.
function parseExpression(source: string): BM4 {
  const tokens = source.match(/BMS\[[^\]]*\]|omega|ε[₀0]|ψ[BM]|ω|\d+|\S/gu) ?? []
  let i = 0

  // The arithmetic parser only finds the end of the tagged operand. Its
  // indices and nested arguments must be handled together by the OCF parser.
  function taggedOperand(): BM4 {
    const start = i - 1
    const stack: string[] = []
    for (; i < tokens.length; i++) {
      const t = tokens[i]
      if (t === '(' || t === '[' || t === '{') stack.push(t === '(' ? ')' : t === '[' ? ']' : '}')
      else if (t === ')' || t === ']' || t === '}') {
        if (stack.pop() !== t) throw new SyntaxError('Mismatched OCF delimiters')
        if (!stack.length && t === ')') {
          if (tokens[start + 1] === '_' && tokens[start + 2] === '(' && tokens[i + 1] === '(') continue
          return BM4.fromOCF(tokens.slice(start, ++i).join(''))
        }
      }
    }
    throw new SyntaxError('Expected a complete ψB or ψM argument')
  }

  function expression(min: number, depth: number): BM4 {
    if (depth > 512) throw new RangeError('Expression too deeply nested')
    const token = tokens[i++]
    let result: BM4
    if (token === '(') {
      result = expression(0, depth + 1)
      if (tokens[i++] !== ')') throw new SyntaxError('Expected closing parenthesis')
    } else if (token === 'ψB' || token === 'ψM') result = taggedOperand()
    else if (token === 'ω' && tokens[i] === '{') {
      i++
      result = BM4.omegaPow(expression(0, depth + 1))
      if (tokens[i++] !== '}') throw new SyntaxError('Expected closing brace')
    } else if (token === 'ω' || token === 'omega') result = BM4.OMEGA
    else if (token === 'ε₀' || token === 'ε0') result = BM4.EPSILON_0
    else if (token?.startsWith('BMS[')) result = new BM4(read(token.slice(4, -1)))
    else if (token && /^\d+$/.test(token)) result = new BM4(BigInt(token))
    else throw new SyntaxError('Expected ordinal at token ' + i)
    while (i < tokens.length) {
      const op = tokens[i]
      const precedence =
        op === '^' ? 3 : op === '*' || op === '·' || op === '×' ? 2 : op === '+' || op === '⊕' ? 1 : -1
      if (precedence < min) break
      i++
      const rhs = expression(precedence + Number(op !== '^'), depth + 1)
      if (op === '^') result = result.pow(rhs)
      else if (op === '⊕') result = result.naturalAdd(rhs)
      else if (op === '+') result = result.add(rhs)
      else result = result.mul(rhs)
    }
    return result
  }
  const result = expression(0, 0)
  if (i < tokens.length) throw new SyntaxError('Unexpected token ' + tokens[i])
  return result
}
