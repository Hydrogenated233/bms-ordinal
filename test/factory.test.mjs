import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import BM4 from '../dist/index.js'
import { createFactory } from '../scripts/factory.mjs'
import { factoryChecks } from '../scripts/check-factory.mjs'

test('a full factory cycle agrees at each second with batched income, single purchases and reloading', () => {
  const game = createFactory(BM4)
  let batch = createFactory(BM4, { cachePowers: false })
  const check = factoryChecks(BM4, game)
  const resetTimes = []
  for (let s = 1; s <= 95; s++) {
    for (let frame = 1; frame < game.fps; frame++) assert.equal(game.advance(), undefined)
    const event = game.advance()
    const off = batch.advance(batch.fps)
    check(event, off, batch)
    if (event.prestige) resetTimes.push(s)
    assert.equal(game.serialize(), batch.serialize())
    if (s % 7 === 0) batch = createFactory(BM4, { cachePowers: false, save: batch.serialize() })
  }
  assert.deepEqual(resetTimes, [4, 17, 30, 43, 56, 69, 82, 95])
  assert.equal(game.state.purchases, 1386)
  assert.ok(game.state.record.gt(BM4.EBO))
})

test('partial batches preserve ordinal addition and cannot skip an upgrade', () => {
  const a = createFactory(BM4)
  const b = createFactory(BM4)
  for (let i = 0; i < 48; i++) {
    a.advance(60)
    b.advance(13)
    assert.throws(() => b.advance(48), RangeError)
    assert.throws(() => b.serialize(), RangeError)
    b.advance(47)
    assert.equal(a.serialize(), b.serialize())
  }
})

test('lines in the same tier reuse powers within one settlement', t => {
  const game = createFactory(BM4, { lines: 64 })
  const seen = new Set()
  const pow = BM4.prototype.pow
  t.mock.method(BM4.prototype, 'pow', function (exponent) {
    if (this === game.worlds[0]) {
      assert.ok(!seen.has(exponent), 'duplicate tier power')
      seen.add(exponent)
    }
    return pow.call(this, exponent)
  })
  game.advance(60)
  assert.ok(seen.size > 0)
})

test('stress report counts each tick once and separates settlement, batch and save timings', () => {
  const cli = fileURLToPath(new URL('../scripts/stress.mjs', import.meta.url))
  const report = JSON.parse(execFileSync(process.execPath, [
    cli, '10', '8', '--save-each-second', '--uncached', '--json',
  ], { encoding: 'utf8' }))
  assert.equal(report.cachePowers, false)
  assert.equal(report.resets, 1)
  assert.equal(report.metrics.tick.count, 600)
  for (const key of ['settlement', 'offline', 'save', 'load', 'display'])
    assert.equal(report.metrics[key].count, 10)
  assert.deepEqual(report.worlds.map(w => w.seconds), [4, 6])
  assert.equal(report.worlds.reduce((n, w) => n + w.overBudget, 0), report.metrics.tick.overBudget)
  for (const stats of Object.values(report.metrics)) {
    assert.ok(stats.p50Ms <= stats.p95Ms && stats.p95Ms <= stats.p99Ms && stats.p99Ms <= stats.maxMs)
    assert.ok(stats.overBudget >= 0 && stats.overBudget <= stats.count)
  }
})
