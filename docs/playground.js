'use strict'

const $ = id => document.getElementById(id)
const editor = $('code')
const output = $('output')
const picker = $('example')
const sandbox = $('sandbox')
let active
let timeout

function finish(status) {
  clearTimeout(timeout)
  active?.postMessage('stop')
  active?.close()
  active = undefined
  $('run').disabled = false
  $('stop').disabled = true
  $('status').textContent = status
}

function run() {
  if ($('run').disabled) return
  output.replaceChildren()
  $('run').disabled = true
  $('stop').disabled = false
  $('status').textContent = '运行中…'
  const { port1, port2 } = new MessageChannel()
  active = port1
  port1.onmessage = ({ data }) => {
    if (active !== port1 || !data) return
    if (typeof data.error === 'string') {
      output.append(data.error)
      finish('运行出错')
    } else if (data.done) {
      finish('已完成')
      if (!output.hasChildNodes()) output.textContent = '（无输出）'
    } else if (typeof data.line === 'string') {
      output.append(data.line + '\n')
    }
  }
  timeout = setTimeout(() => finish('运行超过 15 秒，已停止'), 15000)
  sandbox.contentWindow.postMessage({ script: workerSource(), code: editor.value }, '*', [port2])
}

function loadExample() {
  const id = location.hash.slice(1)
  const example = Object.hasOwn(examples, id) ? examples[id] : examples.start
  if (active) finish('')
  editor.value = example.code
  $('status').textContent = ''
  output.replaceChildren()
}

for (const [id, example] of Object.entries(examples)) {
  picker.add(new Option(example.title, id))
}
picker.onchange = () => {
  if (!picker.value) return
  history.replaceState(null, '', '#' + picker.value)
  picker.value = ''
  loadExample()
  editor.focus()
}
editor.onkeydown = event => {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.isComposing) {
    event.preventDefault()
    run()
  }
}
$('run').onclick = run
$('stop').onclick = () => finish('已停止')
window.addEventListener('hashchange', loadExample)
sandbox.onload = () => { $('run').disabled = Boolean(active) }
// Only the opaque-origin frame needs to create workers and evaluate code.
// Its HTML is fixed. Neither editor content nor URL parameters are interpolated.
sandbox.srcdoc = `<!doctype html>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; worker-src blob:; connect-src 'none'">
<script>(${hostWorker})()</script>`
loadExample()
