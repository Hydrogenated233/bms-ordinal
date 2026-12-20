import assert from 'node:assert/strict'

// Independent checks for the two decisions. Do not reuse log or pow here.
// Repeated multiplication brackets the score, and a native bigint wallet
// buys each upgrade separately, without relying on the bulk purchase formula.
export function factoryChecks(BM4, game) {
  const powers = game.worlds.map(base => {
    const p = [BM4.ONE]
    while (p.length <= game.goal + 1) p.push(p.at(-1).mul(base))
    return p
  })
  const wallets = game.state.lines.map(() => ({ price: 1n, coins: 0n, level: 0 }))
  let rank = 0, resets = 0, purchases = 0
  return (online, batch, other) => {
    const a = game.state
    const b = other.state
    const world = resets % powers.length
    const table = powers[world]
    const boost = BigInt(rank + 1)
    assert.ok(online.base.eq(game.worlds[world]) && online.base.eq(batch.base))
    assert.ok(online.score.eq(batch.score) && online.rank.eq(batch.rank))
    while (table.at(-1).lte(online.score)) table.push(table.at(-1).mul(online.base))
    rank = table.findIndex(power => power.gt(online.score)) - 1
    assert.ok(rank >= 0 && online.rank.eq(rank), 'Score outside the log interval')
    assert.equal(online.prestige, rank >= game.goal)
    assert.equal(online.prestige, batch.prestige)
    for (const [i, wallet] of wallets.entries()) {
      const line = a.lines[i]
      const copy = b.lines[i]
      if (online.prestige) {
        wallet.price = 1n
        wallet.coins = 0n
        wallet.level = 0
      } else {
        wallet.coins += BigInt(game.fps * (i + 1)) * BigInt(wallet.level + 1) ** 2n * boost
        while (wallet.coins >= wallet.price) {
          wallet.coins -= wallet.price
          wallet.price *= 2n
          wallet.level++
          purchases++
        }
      }
      assert.equal(line.level, wallet.level)
      assert.equal(line.coins.toBigInt(), wallet.coins)
      assert.equal(line.level, copy.level)
      assert.ok(line.coins.eq(copy.coins) && line.points.eq(copy.points))
    }
    if (online.prestige) {
      resets++
      rank = 0
    }
    assert.equal(a.purchases, purchases)
    assert.equal(a.resets, resets)
    assert.equal(a.purchases, b.purchases)
    assert.equal(a.resets, b.resets)
    assert.equal(a.seconds, b.seconds)
    assert.ok(a.relics.eq(b.relics) && a.record.eq(b.record))
    return world
  }
}
