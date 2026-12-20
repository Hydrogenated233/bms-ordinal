// One step can cover any number of ticks up to the next one-second decision.
// Keep this function self-contained so the Playground can run the same game.
export function createFactory(BM4, { lines = 8, save, cachePowers = true } = {}) {
  const worlds = [256, 'ω', 'ω+1', 'ω·2+3', 'ω^(ω+1)+ω+3', 'ε₀', BM4.EBO, '0 1111'].map(BM4.from)
  const fps = 60
  const goal = 8
  const makeLine = () => ({ level: 0, coins: BM4.ZERO, points: BM4.ZERO })
  const state = save ? JSON.parse(save) : {
    seconds: 0, resets: 0, purchases: 0, relics: BM4.ZERO, record: BM4.ZERO,
    lines: Array.from({ length: lines }, makeLine),
  }
  if (save) {
    state.relics = BM4.from(state.relics)
    state.record = BM4.from(state.record)
    for (const line of state.lines) {
      line.coins = BM4.from(line.coins)
      line.points = BM4.from(line.points)
    }
  }

  let frame = 0
  let base = worlds[state.resets % worlds.length]
  const total = () => state.lines.reduce((sum, line) => sum.naturalAdd(line.points), BM4.ZERO)
  const rankOf = points => points.isZero() ? BM4.ZERO : points.log(base)
  function rates(rank) {
    const powers = []
    const boost = rank.add(1)
    return state.lines.map(({ level }, i) => {
      const coins = BM4.pow(level + 1, 2).mul(i + 1).mul(boost)
      const tier = Math.floor(level / 3)
      const power = cachePowers ? (powers[tier] ??= base.pow(tier)) : base.pow(tier)
      return { coins, points: power.mul(coins) }
    })
  }
  let income = rates(rankOf(total()))

  function advance(ticks = 1) {
    if (!Number.isInteger(ticks) || ticks < 1 || frame + ticks > fps)
      throw new RangeError('Advance only up to the next purchase')
    for (const [i, line] of state.lines.entries()) {
      const rate = income[i]
      // Repeating ordinal addition n times is right multiplication by n.
      line.coins = line.coins.add(ticks === 1 ? rate.coins : rate.coins.mul(ticks))
      line.points = line.points.add(ticks === 1 ? rate.points : rate.points.mul(ticks))
    }
    const score = total()
    const rank = rankOf(score)
    state.record = state.record.max(score)
    frame += ticks
    if (frame < fps) return
    frame = 0
    state.seconds++
    const prestige = rank.gte(goal)
    const result = { base, score, rank, prestige }
    if (prestige) {
      state.relics = state.relics.naturalAdd(base.fs(3, { offset: 0 }))
      state.resets++
      base = worlds[state.resets % worlds.length]
      state.lines = state.lines.map(makeLine)
    } else {
      for (const line of state.lines) {
        // Levels L through N-1 cost 2^N - 2^L. Coins are always finite.
        const budget = line.coins.add(BM4.pow(2, line.level))
        const next = budget.log(2)
        line.coins = BM4.from(budget.toBigInt() - BM4.pow(2, next).toBigInt())
        const level = Number(next.toBigInt())
        state.purchases += level - line.level
        line.level = level
      }
    }
    income = rates(prestige ? BM4.ZERO : rank)
    return result
  }

  // A save is a second boundary. Derived rates are recomputed when loading.
  function serialize() {
    if (frame) throw new RangeError('Save after a complete second')
    return JSON.stringify({
      ...state, record: state.record.toString(), relics: state.relics.toString(),
      lines: state.lines.map(({ level, coins, points }) =>
        ({ level, coins: coins.toString(), points: points.toString() })),
    })
  }
  return { state, fps, goal, worlds, advance, serialize }
}
