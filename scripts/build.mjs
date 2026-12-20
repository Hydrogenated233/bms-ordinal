import { build } from 'esbuild'
import { copyFile } from 'node:fs/promises'
const common = { entryPoints: ['src/index.ts'], bundle: true, target: 'es2022', keepNames: true }
await build({ ...common, format: 'esm', outfile: 'dist/index.js' })
await build({ ...common, format: 'cjs', outfile: 'dist/index.cjs' })
await build({
  ...common,
  format: 'iife',
  globalName: 'BM4',
  outfile: 'dist/bms-ordinal.js',
  footer: { js: 'BM4 = BM4.default; var BMSOrdinal = BM4;' },
})
await copyFile('dist/index.d.ts', 'dist/index.d.cts')
