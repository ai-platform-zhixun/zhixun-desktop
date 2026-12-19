import { execFileSync } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const plugin = fileURLToPath(new URL('../', import.meta.url))
const require = createRequire(import.meta.url)
const { build } = createRequire(require.resolve('tsx'))('esbuild')
const { name } = require('../package.json')

await build({
  absWorkingDir: plugin, entryPoints: ['src/index.ts'], outfile: 'dist/index.js',
  bundle: true, platform: 'node', target: 'node24', format: 'esm', external: ['@deepseek-ai/*'],
})
await build({
  absWorkingDir: plugin, entryPoints: ['src/client.tsx'], outfile: 'dist/client.js',
  bundle: true, platform: 'browser', target: 'es2022', format: 'cjs', jsx: 'automatic',
  external: ['react', 'react/jsx-runtime'], loader: { '.css': 'text' },
  banner: { js: `window.__ModuleLoader__.load({ id: ${JSON.stringify(name)}, factory(require) { const module = { exports: {} }; const exports = module.exports;` },
  footer: { js: 'return module.exports; } });' },
})

if (process.argv.includes('--pack')) {
  await mkdir(new URL('../release/', import.meta.url), { recursive: true })
  execFileSync(process.execPath, [process.env.npm_execpath, 'pack', '--offline', '--ignore-scripts', '--pack-destination', 'release'], {
    cwd: plugin, stdio: 'inherit',
  })
}
