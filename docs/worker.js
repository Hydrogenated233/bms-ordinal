// Serialize only trusted, self-contained functions. User input is sent separately.
function workerSource() {
  return 'var BM4 = (' + createBM4Library + ')();\n(' + runPlayground + ')()'
}

// Runs inside the sandboxed frame. Blob workers also work from file://.
function hostWorker() {
  window.onmessage = ({ source, data, ports }) => {
    if (source !== parent || !ports.length) return
    const [port] = ports
    const url = URL.createObjectURL(new Blob([data.script], { type: 'text/javascript' }))
    try {
      const worker = new Worker(url)
      port.onmessage = () => {
        worker.terminate()
        port.close()
      }
      worker.onmessage = event => port.postMessage(event.data)
      worker.onerror = event => port.postMessage({ error: event.message || '执行环境加载失败' })
      worker.postMessage(data.code)
    } catch (error) {
      port.postMessage({ error: String(error) })
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}

function runPlayground() {
  const send = self.postMessage.bind(self)
  let remaining = 65536
  let lines = 0

  function format(value, parents = []) {
    if (typeof value === 'bigint') return value + 'n'
    if (typeof value === 'string' && parents.length) return JSON.stringify(value)
    if (value === null || typeof value !== 'object') return String(value)
    if (value instanceof BM4 || value instanceof Error) return value.toString()
    if (parents.includes(value)) return '[Circular]'
    if (parents.length >= 6) return '…'
    const nested = parents.concat([value])
    if (Array.isArray(value)) {
      const items = value.slice(0, 100).map(item => format(item, nested))
      if (value.length > 100) items.push('…')
      return '[' + items.join(', ') + ']'
    }
    const keys = Object.keys(value)
    const entries = keys.slice(0, 100).map(key => key + ': ' + format(value[key], nested))
    if (keys.length > 100) entries.push('…')
    return entries.length ? '{ ' + entries.join(', ') + ' }' : '{}'
  }

  function print(...args) {
    if (remaining < 0) return
    if (lines >= 1000 || remaining === 0) {
      remaining = -1
      send({ line: '… 输出已截断' })
      return
    }
    const line = args.map(value => format(value)).join(' ')
    send({ line: line.slice(0, remaining) })
    lines++
    remaining -= line.length
    if (remaining < 0) send({ line: '… 输出已截断' })
  }

  for (const name of ['log', 'info', 'warn', 'error', 'debug']) console[name] = print
  self.onmessage = async ({ data }) => {
    self.onmessage = null
    try {
      // Indirect eval preserves the completion value without parsing or rerunning the code.
      const value = await (0, eval)(data)
      if (value !== undefined) print(value)
      send({ done: true })
    } catch (error) {
      send({ error: String(error).slice(0, 4096) || '运行出错' })
    }
  }
}
