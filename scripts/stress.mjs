import { cpus } from 'node:os'
import assert from 'node:assert/strict'
import BM4 from '../dist/index.js'
import { createFactory } from './factory.mjs'
import { factoryChecks } from './check-factory.mjs'

const args = process.argv.slice(2)
const flags = args.filter(arg => arg.startsWith('--'))
const values = args.filter(arg => !arg.startsWith('--'))
const seconds = Number(values[0] ?? 3600)
const lines = Number(values[1] ?? 8)
const saveEvery = flags.includes('--save-each-second') ? 1 : 60
if (values.length > 2 || ![seconds, lines].every(n => Number.isSafeInteger(n) && n > 0)
  || flags.some(f => !['--json', '--uncached', '--save-each-second'].includes(f))) {
  throw new Error('Usage: npm run stress -- [seconds] [lines] [--uncached] [--save-each-second] [--json]')
}
const options = { lines, cachePowers: !flags.includes('--uncached') }
const round = n => Number(n.toFixed(4))
const mib = bytes => round(bytes / (1024 * 1024))

// Allocate timing buffers up front. Sorting and correctness checks run outside
// the measured calls. Percentiles use the nearest-rank definition.
function timings(size) {
  const values = new Float64Array(size)
  let count = 0, sum = 0, overBudget = 0
  return {
    add(dt) {
      values[count++] = dt
      sum += dt
      if (dt > 1000 / game.fps) overBudget++
    },
    result() {
      assert.equal(count, size)
      values.sort()
      const p = fraction => round(values[Math.ceil(count * fraction) - 1])
      return {
        count, totalMs: round(sum), meanMs: round(sum / count), p50Ms: p(0.5), p95Ms: p(0.95),
        p99Ms: p(0.99), p999Ms: p(0.999), maxMs: p(1), overBudget,
      }
    },
  }
}

// Warm up every world on a separate save, including the expensive mixed base.
const warmup = createFactory(BM4, options)
while (warmup.state.resets < warmup.worlds.length) {
  warmup.advance()
  warmup.advance(warmup.fps - 1)
}
const game = createFactory(BM4, options)
let replay = createFactory(BM4, options)
const check = factoryChecks(BM4, game)
const samples = {
  tick: timings(seconds * game.fps),
  settlement: timings(seconds),
  offline: timings(seconds),
  display: timings(seconds),
  save: timings(Math.ceil(seconds / saveEvery)),
  load: timings(Math.ceil(seconds / saveEvery)),
}
const byWorld = game.worlds.map(base => ({
  base: base.eq(BM4.EBO) ? 'EBO' : base.gt(BM4.EBO) ? '0 1111' : base.toCNF(),
  seconds: 0, totalMs: 0, maxSettlementMs: 0, overBudget: 0,
}))
let maxSaveBytes = 0, maxColumns = 0n, longestDisplay = 0
global.gc?.()
const startHeap = process.memoryUsage().heapUsed
let maxHeap = startHeap
const started = performance.now()
for (let s = 1; s <= seconds; s++) {
  let tickMs = 0, settlementMs = 0, overBudget = 0, event
  for (let frame = 0; frame < game.fps; frame++) {
    const t = performance.now()
    event = game.advance()
    const dt = performance.now() - t
    samples.tick.add(dt)
    tickMs += dt
    if (dt > 1000 / game.fps) overBudget++
    if (event) {
      samples.settlement.add(dt)
      settlementMs = dt
    }
  }
  const t = performance.now()
  const batch = replay.advance(replay.fps)
  samples.offline.add(performance.now() - t)
  const world = byWorld[check(event, batch, replay)]
  world.seconds++
  world.totalMs += tickMs
  world.maxSettlementMs = Math.max(settlementMs, world.maxSettlementMs)
  world.overBudget += overBudget
  const draw = performance.now()
  const label = event.score.toCNF()
  samples.display.add(performance.now() - draw)
  longestDisplay = Math.max(longestDisplay, label.length)
  const width = event.score.width
  if (width > maxColumns) maxColumns = width
  if (s % saveEvery === 0 || s === seconds) {
    const write = performance.now()
    const save = game.serialize()
    samples.save.add(performance.now() - write)
    assert.equal(save, replay.serialize())
    maxSaveBytes = Math.max(maxSaveBytes, Buffer.byteLength(save))
    const read = performance.now()
    replay = createFactory(BM4, { ...options, save })
    samples.load.add(performance.now() - read)
    assert.equal(replay.serialize(), save)
  }
  maxHeap = Math.max(maxHeap, process.memoryUsage().heapUsed)
}
const elapsedMs = round(performance.now() - started)
global.gc?.()
const endHeap = process.memoryUsage().heapUsed
const metrics = Object.fromEntries(Object.entries(samples).map(([name, sample]) => [name, sample.result()]))
const result = {
  node: process.version, cpu: cpus()[0].model.trim(), seconds, fps: game.fps, saveEvery, ...options,
  resets: game.state.resets, purchases: game.state.purchases,
  maxColumns: maxColumns.toString(), longestDisplay, maxSaveBytes,
  elapsedMs, speedup: round(metrics.tick.totalMs / metrics.offline.totalMs),
  memoryMiB: {
    forcedGCBeforeAndAfter: Boolean(global.gc),
    heapBefore: mib(startHeap), heapSampleMax: mib(maxHeap), heapAfter: mib(endHeap),
    maxRSS: round(process.resourceUsage().maxRSS / 1024),
  },
  metrics,
  worlds: byWorld.filter(w => w.seconds).map(w => ({
    base: w.base, seconds: w.seconds, meanTickMs: round(w.totalMs / w.seconds / game.fps),
    maxSettlementMs: round(w.maxSettlementMs), overBudget: w.overBudget,
  })),
}
if (flags.includes('--json')) console.log(JSON.stringify(result, null, 2))
else {
  const { metrics, worlds, ...summary } = result
  console.log(summary)
  console.table(metrics)
  console.table(worlds)
  console.log('PASS: per-second replay, log intervals, single purchases and save round trips')
}
