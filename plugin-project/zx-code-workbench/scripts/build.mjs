import { execFileSync } from 'node:child_process'
import { buildEngine, networkModules } from './sdk-build.mjs'
import { copyFile, mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const plugin = fileURLToPath(new URL('../', import.meta.url))
const workspace = resolve(plugin, '../..')
const require = createRequire(import.meta.url)
const esbuild = require(join(workspace, 'node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild'))
const compiler = require.resolve('typescript')
const compilerRoot = resolve(dirname(compiler), '..')
await mkdir(join(plugin, 'dist'), { recursive: true })
await buildEngine(esbuild)
await copyFile(compiler, join(plugin, 'dist/typescript.cjs'))
await copyFile(join(compilerRoot, 'LICENSE.txt'), join(plugin, 'dist/LICENSE.typescript.txt'))
await copyFile(join(compilerRoot, 'ThirdPartyNoticeText.txt'), join(plugin, 'dist/NOTICE.typescript.txt'))

await esbuild.build({
  absWorkingDir: plugin,
  entryPoints: {index:'src/index.ts','index-worker':'src/host/index-worker.ts'}, outdir: 'dist', bundle: true, platform: 'node', target: 'node24', format: 'esm',
  external: ['@deepseek-ai/*'],
  plugins: [{
    name: 'offline-typescript-runtime',
    setup(build) {
      build.onResolve({ filter: /^typescript$/ }, () => ({ path: './typescript.cjs', external: true }))
    },
  }],
})
await esbuild.build({
  absWorkingDir: plugin, nodePaths:[networkModules],
  entryPoints: ['src/client.tsx'], outfile: 'dist/client.js', bundle: true, platform: 'browser', target: 'es2022',
  format: 'cjs', minify:true, jsx: 'automatic', external: ['react', 'react/jsx-runtime'], loader: { '.css': 'text' },
  banner: { js: "window.__ModuleLoader__.load({ id: 'zx-code-workbench', factory(require) { const module = { exports: {} }; const exports = module.exports;" },
  footer: { js: 'return module.exports; } });' },
})

if (process.argv.includes('--pack')) {
  await mkdir(join(plugin, 'release'), { recursive: true })
  execFileSync(process.execPath, [process.env.npm_execpath, 'pack', '--offline', '--pack-destination', 'release'], {
    cwd: plugin, stdio: 'inherit',
  })
}
