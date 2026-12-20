// Generated from docs/docs.html and scripts/factory.mjs by npm run build.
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
  },
  "factory": {
    "title": "增量游戏压力测试",
    "code": "const seconds = 95, lines = 8\nif (![seconds, lines].every(n => Number.isSafeInteger(n) && n > 0))\n  throw new RangeError('模拟秒数和生产线数均须为正整数')\nconst game = createFactory(BM4, { lines })\nconst offline = createFactory(BM4, { lines })\nconst frames = seconds * game.fps\nconst times = new Float64Array(frames)\nconst now = () => performance.now()\nconst start = now()\nlet missed = 0\nfor (let s = 1; s <= seconds; s++) {\n  let tick\n  for (let i = 0; i < game.fps; i++) {\n    const t = now()\n    tick = game.advance()\n    const ms = now() - t\n    times[(s - 1) * game.fps + i] = ms\n    if (ms > 1000 / game.fps) missed++\n  }\n  const batch = offline.advance(offline.fps)\n  if (!tick.score.eq(batch.score) || !tick.rank.eq(batch.rank))\n    throw new Error('结算不一致，秒数 ' + s)\n  if (tick.prestige) {\n    const b = tick.base\n    const name = b.eq(BM4.EBO) ? 'EBO' : b.gt(BM4.EBO) ? '0 1111' : b.toCNF()\n    console.log(s + 's', name, '重置')\n  }\n}\nif (game.serialize() !== offline.serialize()) throw new Error('存档不一致')\nconst elapsed = now() - start\ntimes.sort()\nconsole.log(frames, '帧，升级', game.state.purchases, '次')\nconsole.log('单帧 P99', times[Math.ceil(frames * 0.99) - 1].toFixed(2), 'ms，最慢', times.at(-1).toFixed(2), 'ms，超预算', missed, '帧')\nconsole.log('离线结算一致，总耗时', Math.round(elapsed), 'ms')\n\nfunction createFactory(BM4, { lines = 8, save, cachePowers = true } = {}) {\n  const worlds = [256, 'ω', 'ω+1', 'ω·2+3', 'ω^(ω+1)+ω+3', 'ε₀', BM4.EBO, '0 1111'].map(BM4.from)\n  const fps = 60\n  const goal = 8\n  const makeLine = () => ({ level: 0, coins: BM4.ZERO, points: BM4.ZERO })\n  const state = save ? JSON.parse(save) : {\n    seconds: 0, resets: 0, purchases: 0, relics: BM4.ZERO, record: BM4.ZERO,\n    lines: Array.from({ length: lines }, makeLine),\n  }\n  if (save) {\n    state.relics = BM4.from(state.relics)\n    state.record = BM4.from(state.record)\n    for (const line of state.lines) {\n      line.coins = BM4.from(line.coins)\n      line.points = BM4.from(line.points)\n    }\n  }\n\n  let frame = 0\n  let base = worlds[state.resets % worlds.length]\n  const total = () => state.lines.reduce((sum, line) => sum.naturalAdd(line.points), BM4.ZERO)\n  const rankOf = points => points.isZero() ? BM4.ZERO : points.log(base)\n  function rates(rank) {\n    const powers = []\n    const boost = rank.add(1)\n    return state.lines.map(({ level }, i) => {\n      const coins = BM4.pow(level + 1, 2).mul(i + 1).mul(boost)\n      const tier = Math.floor(level / 3)\n      const power = cachePowers ? (powers[tier] ??= base.pow(tier)) : base.pow(tier)\n      return { coins, points: power.mul(coins) }\n    })\n  }\n  let income = rates(rankOf(total()))\n\n  function advance(ticks = 1) {\n    if (!Number.isInteger(ticks) || ticks < 1 || frame + ticks > fps)\n      throw new RangeError('Advance only up to the next purchase')\n    for (const [i, line] of state.lines.entries()) {\n      const rate = income[i]\n      // Repeating ordinal addition n times is right multiplication by n.\n      line.coins = line.coins.add(ticks === 1 ? rate.coins : rate.coins.mul(ticks))\n      line.points = line.points.add(ticks === 1 ? rate.points : rate.points.mul(ticks))\n    }\n    const score = total()\n    const rank = rankOf(score)\n    state.record = state.record.max(score)\n    frame += ticks\n    if (frame < fps) return\n    frame = 0\n    state.seconds++\n    const prestige = rank.gte(goal)\n    const result = { base, score, rank, prestige }\n    if (prestige) {\n      state.relics = state.relics.naturalAdd(base.fs(3, { offset: 0 }))\n      state.resets++\n      base = worlds[state.resets % worlds.length]\n      state.lines = state.lines.map(makeLine)\n    } else {\n      for (const line of state.lines) {\n        // Levels L through N-1 cost 2^N - 2^L. Coins are always finite.\n        const budget = line.coins.add(BM4.pow(2, line.level))\n        const next = budget.log(2)\n        line.coins = BM4.from(budget.toBigInt() - BM4.pow(2, next).toBigInt())\n        const level = Number(next.toBigInt())\n        state.purchases += level - line.level\n        line.level = level\n      }\n    }\n    income = rates(prestige ? BM4.ZERO : rank)\n    return result\n  }\n\n  // A save is a second boundary. Derived rates are recomputed when loading.\n  function serialize() {\n    if (frame) throw new RangeError('Save after a complete second')\n    return JSON.stringify({\n      ...state, record: state.record.toString(), relics: state.relics.toString(),\n      lines: state.lines.map(({ level, coins, points }) =>\n        ({ level, coins: coins.toString(), points: points.toString() })),\n    })\n  }\n  return { state, fps, goal, worlds, advance, serialize }\n}"
  }
}
