import { build } from 'esbuild'
import { copyFile, readFile, writeFile } from 'node:fs/promises'
import { createFactory } from './factory.mjs'
const common = { entryPoints: ['src/index.ts'], bundle: true, target: 'es2022', keepNames: true }
await build({ ...common, format: 'esm', outfile: 'dist/index.js' })
await build({ ...common, format: 'cjs', outfile: 'dist/index.cjs' })
await build({
  ...common,
  format: 'iife',
  globalName: 'BM4',
  outfile: 'dist/bms-ordinal.js',
  // The playground can send this self-contained factory to an offline Blob worker.
  banner: { js: 'function createBM4Library() {' },
  footer: { js: 'return BM4.default;\n}\nvar BM4 = createBM4Library(); var BMSOrdinal = BM4;' },
})
await copyFile('dist/index.d.ts', 'dist/index.d.cts')
// GitHub Pages serves main:/docs. Keep its standalone download in sync.
await copyFile('dist/bms-ordinal.js', 'docs/bms-ordinal.js')

// Keep examples readable in the static docs and available from file:// without fetching HTML.
const docs = await readFile('docs/docs.html', 'utf8')
const examples = {}
const snippet = /<code data-example="([a-zA-Z0-9-]+)" data-title="([^"]+)">([^<]+)<\/code>/g
for (const [, id, title, html] of docs.matchAll(snippet)) {
  if (Object.hasOwn(examples, id)) throw new Error('Duplicate example: ' + id)
  const code = html.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')
  // The game stays editable in the sandbox and uses exactly the CLI simulation.
  examples[id] = { title, code: id === 'factory' ? code + '\n\n' + createFactory.toString() : code }
}
if (!examples.start) throw new Error('Missing default playground example')
const header = '// Generated from docs/docs.html and scripts/factory.mjs by npm run build.\nconst examples = '
await writeFile('docs/examples.js', header + JSON.stringify(examples, null, 2) + '\n')
