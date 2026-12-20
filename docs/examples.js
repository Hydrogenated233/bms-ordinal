// Generated from docs/docs.html by npm run build.
const examples = {
  "start": {
    "title": "记号转换与乘方",
    "code": "const a = BM4.fromOCF(\n  'ψM(ψB[1](0))'\n)\n\nconsole.log(a.toBMS())\nconsole.log(a.toBOCF())\nconsole.log(a.toMOCF())\n\nBM4.OMEGA.add(1).pow(2).toCNF()"
  },
  "input": {
    "title": "构造与表达式",
    "code": "const a = new BM4('0 11')\nconsole.log(a.eq([[0, 0], [1, 1]])) // true\nconsole.log(BM4.fromString('1 ⊕ ω').toCNF()) // ω + 1\nBM4.from('BMS[0 11] + (ω+1)^2').toCNF() // ε₀ + ω^2 + ω + 1"
  },
  "normalize": {
    "title": "标准化与父地址",
    "code": "const raw = '()(1,1)(2,2,1)'\nconst a = BM4.normalize(raw)\nconsole.log(BM4.isStandard(raw)) // false\nconsole.log(a.toBMS()) // (0,0,0)(1,1,1)\nconsole.log(BM4.isStandard(a.toArray())) // true\nBM4.fromParents('()(1,1)(2,2,2)').eq(a) // true"
  },
  "types": {
    "title": "常量与类型判断",
    "code": "for (const a of [BM4.ZERO, BM4.ONE, BM4.OMEGA, BM4.EPSILON_0]) {\n  console.log(a.toCNF(), a.height, a.width, a.isFinite(), a.isLimit())\n}"
  },
  "add": {
    "title": "序数加法与自然和",
    "code": "const w = BM4.OMEGA\nconsole.log(BM4.add(1, w).toCNF())        // ω\nconsole.log(w.add(1).toCNF())             // ω + 1\nconsole.log(BM4.naturalAdd(1, w).toCNF()) // ω + 1\nw.naturalSum(1).toCNF()                   // ω + 1"
  },
  "mul": {
    "title": "序数乘法",
    "code": "const w = BM4.OMEGA\nconsole.log(BM4.mul(2, w).toCNF()) // ω\nw.mul(2).toCNF()                   // ω·2"
  },
  "pow": {
    "title": "序数乘方",
    "code": "const w = BM4.OMEGA\nconsole.log(w.add(1).pow(2).toCNF()) // ω^2 + ω + 1\nconsole.log(BM4.pow(2, 'ω + 3').toCNF()) // ω·8\nw.pow(w).toBMS() // (0)(1)(2)"
  },
  "omegaPow": {
    "title": "ω 乘方与首项指数",
    "code": "const degree = BM4.from('ω^3·4 + 5').logOmega()\nconsole.log(degree.toBigInt()) // 3n\nBM4.omegaPow(degree).toCNF() // ω^3"
  },
  "log": {
    "title": "任意底的序数对数",
    "code": "const b = BM4.from('ω + 1')\nconsole.log(BM4.log(80, 3).toCNF()) // 3\nconsole.log(BM4.log('ω·8', 2).toCNF()) // ω + 3\nconsole.log(BM4.from('ω^2').log(b).toCNF()) // 1\nconsole.log(b.pow(2).log(b).toCNF()) // 2\nBM4.from('ω^ω').log(b).toCNF() // ω"
  },
  "compare": {
    "title": "比较与极值",
    "code": "const w = BM4.OMEGA\nconsole.log(w.cmp('ε₀'), w.gt(5)) // -1 true\nconsole.log(BM4.eq('0 11', 'ψM(0)')) // true\nconsole.log(w.min('ε₀', 5).toCNF()) // 5\nBM4.max(5, w, 'ε₀').toCNF() // ε₀"
  },
  "fs": {
    "title": "基本列",
    "code": "const a = BM4.EPSILON_0\nfor (let n = 0; n <= 3; n++) {\n  console.log(n, a.fs(n).toCNF())\n}\na.expand(3, { offset: 1 }).toCNF() // ω^ω^ω"
  },
  "offset": {
    "title": "设置默认偏移",
    "code": "const w = BM4.OMEGA\nconsole.log(w.fs(3).toBigInt()) // 3n\nBM4.setFSOffset(1)\nconsole.log(w.fs(3).toBigInt()) // 4n\nconsole.log(BM4.expand(w, 3, { offset: 0 }).toBigInt()) // 3n\nconsole.log(BM4.fsOffset) // 1\nBM4.setFSOffset(0)"
  },
  "ocf": {
    "title": "BOCF 与 MOCF 互转",
    "code": "const a = BM4.from('0 111 211 31')\nconsole.log(a.toBOCF()) // ψB(Ω_{Ω})\nconsole.log(a.toMOCF()) // ψM(Ω[Ω])\nconsole.log(BM4.fromOCF('ψB(Ω[Ω])').eq(a)) // true\nconsole.log(BM4.fromOCF('ψM(Ω_{Ω})').eq(a)) // true\nBM4.fromOCF('ψ(0)', { defaultPsi: 'M' }).toCNF() // ε₀"
  },
  "mixed": {
    "title": "混合 ψB 与 ψM",
    "code": "const a = BM4.fromOCF('ψM(ψB_1(0))')\nconsole.log(a.eq(BM4.fromOCF('ψM(ψB[1](0))'))) // true\nconsole.log(BM4.fromOCF('ψB(Ω)').toMOCF()) // ψM(0)\nBM4.fromOCF('ψB(Ω[ψM(0)])').toMOCF() // ψM(Ω[ψM(0)])"
  },
  "json": {
    "title": "矩阵与 JSON 往返",
    "code": "const a = BM4.fromOCF('ψM(0)')\nconst json = JSON.stringify(a)\nconsole.log(a.toArray(), a.toParents())\nconsole.log(json) // \"(0,0)(1,1)\"\nconsole.log(json === JSON.stringify(BM4.from('0 1100'))) // true\nBM4.from(JSON.parse(json)).eq(a) // true"
  },
  "large": {
    "title": "大系数与压缩表示",
    "code": "const n = 10n ** 24n\nconst a = BM4.fs('ω^2', n)\nconsole.log(a.width === 2n * n) // true\nconsole.log(a.eq(BM4.OMEGA.mul(n))) // true\na.toBMS()"
  }
}
