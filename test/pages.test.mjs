import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import BM4 from '../dist/index.js'

const page = (file) => readFileSync(new URL('../docs/' + file, import.meta.url), 'utf8')
const examples = runInNewContext(page('examples.js') + '\nexamples')
const script = runInNewContext(page('bms-ordinal.js') + '\n' + page('worker.js') + '\nworkerSource()')

// Execute exactly the source that goes into the playground's Blob worker.
async function run(code) {
  const messages = []
  const worker = { performance, postMessage(message) { messages.push(structuredClone(message)) } }
  worker.self = worker
  runInNewContext(script, worker)
  await worker.onmessage({ data: code })
  const last = messages.pop()
  return { output: messages.map(m => m.line).join('\n'), ...last }
}

test('Playground evaluates multiline JavaScript once and prints its completion value', async () => {
  const result = await run(`
    const a = BM4.fromOCF('ψM(ψB[1](0))')
    console.log(a.toBMS(), a.toBOCF(), a.toMOCF())
    let calls = 0
    console.log(++calls)
    BM4.OMEGA.add(1).pow(2).toCNF()
  `)
  assert.deepEqual(result, {
    output: '(0,0)(1,1)(2,1) ψB(ψB_1(Ω)) ψM(Ω)\n1\nω^2 + ω + 1', done: true,
  })
  assert.equal((await run('console.log(1, 2n, null, undefined)')).output, '1 2n null undefined')
  assert.equal((await run('Promise.resolve(BM4.OMEGA)')).output, '(0)(1)')
  assert.equal((await run('BM4.OMEGA.eq(0)')).output, 'false')
})

test('Playground prints ordinals, arrays, objects and cycles and resets the global offset', async () => {
  const { output } = await run(`
    const w = BM4.OMEGA
    BM4.setFSOffset(1)
    console.log(w.fs(3), w.fs(3, { offset: 0 }))
    console.log(w.toArray(), { width: w.width, value: w })
    const obj = {}
    obj.self = obj
    obj
  `)
  assert.equal(output, '4 3\n[[0], [1]] { width: 2n, value: (0)(1) }\n{ self: [Circular] }')
  assert.equal((await run('BM4.fs("ω", 3)')).output, '3')
})

test('Playground preserves previous logs on failure and caps runaway output', async () => {
  assert.match((await run('const =')).error, /^SyntaxError/)
  const failed = await run('console.log("before")\nBM4.EBO.toMOCF()')
  assert.equal(failed.output, 'before')
  assert.match(failed.error, /^RangeError: .*EBO/)
  assert.match((await run('Promise.reject(new Error("oops"))')).error, /oops/)
  const { output } = await run('for (let i = 0; i < 2000; i++) console.log(i)')
  assert.ok(output.length < 8000)
  assert.match(output, /已截断/)
  assert.doesNotMatch((await run('for (let i = 0; i < 1000; i++) console.log(i)')).output, /已截断/)
  assert.match((await run('"x".repeat(65537)')).output, /^x{65536}\n… 输出已截断$/)
})

test('Every linked example runs with the published bundle and returns the documented result', async () => {
  const expected = {
    start: '(0,0)(1,1)(2,1)\nψB(ψB_1(Ω))\nψM(Ω)\nω^2 + ω + 1',
    input: 'true\nω + 1\nε₀ + ω^2 + ω + 1',
    normalize: 'false\n(0,0,0)(1,1,1)\ntrue\ntrue',
    types: '0 1 0n true false\n1 1 1n true false\nω 1 2n false true\nε₀ 2 2n false true',
    add: 'ω\nω + 1\nω + 1\nω + 1',
    mul: 'ω\nω·2',
    pow: 'ω^2 + ω + 1\nω·8\n(0)(1)(2)',
    omegaPow: '3n\nω^3',
    log: '3\nω + 3\n1\n2\nω',
    compare: '-1 true\ntrue\n5\nε₀',
    fs: '0 0\n1 1\n2 ω\n3 ω^ω\nω^ω^ω',
    offset: '3n\n4n\n3n\n1',
    ocf: 'ψB(Ω_{Ω})\nψM(Ω[Ω])\ntrue\ntrue\nε₀',
    mixed: 'true\nψM(0)\nψM(Ω[ψM(0)])',
    json: '[[0, 0], [1, 1]] [[0, 0], [1, 1]]\n"(0,0)(1,1)"\ntrue\ntrue',
    large: 'true\ntrue\nBMS[(0)(1)]*1000000000000000000000000',
    factory: [
      '4s 256 重置', '17s ω 重置', '30s ω + 1 重置', '43s ω·2 + 3 重置',
      '56s ω^(ω + 1) + ω + 3 重置', '69s ε₀ 重置', '82s EBO 重置', '95s 0 1111 重置',
      '5700 帧，升级 1386 次', '单帧 P99 … ms，最慢 … ms，超预算 … 帧', '离线结算一致，总耗时 … ms',
    ].join('\n'),
  }
  assert.deepEqual(Object.keys(examples).sort(), Object.keys(expected).sort())
  for (const [id, { code }] of Object.entries(examples)) {
    assert.ok(page('docs.html').includes('href="playground.html#' + id + '"'), id)
    const result = await run(code)
    if (id === 'factory') {
      result.output = result.output.replace(/\d+\.\d{2} ms/g, '… ms')
        .replace(/超预算 \d+ 帧/, '超预算 … 帧').replace(/\d+ ms$/, '… ms')
    }
    assert.deepEqual(result, { output: expected[id], done: true }, id)
  }
})

test('Pages links, assets and API anchors resolve, including all public methods', () => {
  assert.equal(page('bms-ordinal.js'), page('../dist/bms-ordinal.js'))
  const names = new Set([...Object.getOwnPropertyNames(BM4), ...Object.getOwnPropertyNames(BM4.prototype)])
  for (const name of names) {
    if (!['length', 'name', 'prototype'].includes(name))
      assert.ok(page('docs.html').includes('id="' + name + '"'), name)
  }
  for (const file of ['index.html', 'docs.html', 'playground.html']) {
    const html = page(file)
    const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), match => match[1])
    assert.equal(ids.length, new Set(ids).size, file)
    for (const [, link] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https:|data:)/.test(link)) continue
      const [target, hash] = link.split('#')
      const destination = page(target || file)
      if (hash && target === 'playground.html') assert.ok(Object.hasOwn(examples, hash), link)
      else if (hash) assert.ok(destination.includes('id="' + hash + '"'), link)
    }
  }
})
