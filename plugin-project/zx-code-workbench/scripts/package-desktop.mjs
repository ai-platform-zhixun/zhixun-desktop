/** Build or open the optional workbench without replacing the normal pilot installer. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { access, mkdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values } = parseArgs({ options: { preview: { type: 'boolean' } } })
const plugin = resolve(import.meta.dirname, '..')
const root = resolve(plugin, '../..')
const desktop = join(root, 'apps/desktop')
const cache = join(desktop, '.desktop-build')
const json = async file => JSON.parse(await readFile(file, 'utf8'))
const { name, version } = await json(join(plugin, 'package.json'))
assert.equal(name, 'zx-code-workbench')
assert.match(version, /^\d+\.\d+\.\d+$/u)
const candidate = name + '-candidate-' + version
const delivery = join(root, 'dist', candidate)
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  !/key|token|secret|password|^GIT_CONFIG_|^DSH_|^ZX_CODE_WORKBENCH_|^NODE_OPTIONS$|^ELECTRON_RUN_AS_NODE$/iu.test(key)))

if (values.preview) {
  const installer = await realpath(join(delivery, 'DCE SUPER HARNESS.exe'))
  const server = await realpath(resolve(root, '../zhixun-server'))
  await access(join(server, 'src/server.ts'))
  const profile = join(delivery, 'dce-preview-acceptance-workbench')
  await mkdir(profile, { recursive: true })
  execFileSync(process.execPath, ['--import', 'tsx', 'apps/desktop/scripts/preview-pilot.ts',
    '--installer', installer, '--preview-root', profile], {
    cwd: root, stdio: 'inherit', env: {
      ...env, DSH_TELEMETRY_DISABLED: '1', ZHIXUN_MARKET_URL: 'http://127.0.0.1:1',
      ZX_CODE_WORKBENCH_PROJECTS: JSON.stringify([root, server]),
      ZX_CODE_WORKBENCH_STORAGE: resolve(root, '../../AI_Project_Dev/knowledge'),
    },
  })
} else {
  // The runtime builder can fetch cache misses, so validate all its locked inputs first.
  const runtime = await json(join(root, 'scripts/primary-runtime/lock.json'))
  const target = runtime.targets['win-x64']
  const wheels = [...runtime.wheels, ...target.wheels]
  for (const sha of [target.nodeSha256, target.pythonSha256, ...wheels.map(wheel => wheel.sha256)]) {
    const bytes = await readFile(join(cache, 'downloads', sha))
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha, 'Invalid offline runtime archive')
  }
  const manifest = await json(join(desktop, 'config/windows-packaging/pilot-preinstalled-plugins.json'))
  assert.ok(!manifest.plugins.some(entry => entry.name === name), 'Code workbench is already pinned')
  manifest.plugins.push({
    name, directory: name, version, artifact: 'release/' + name + '-' + version + '.tgz',
    patch: 'cordis.patch.yml',
    files: ['dist/index.js', 'dist/client.js', 'dist/index-worker.js', 'dist/typescript.cjs',
      'dist/LICENSE.typescript.txt', 'dist/NOTICE.typescript.txt',
      'dist/structure/index.js','dist/structure/parse-worker.js','dist/structure/NOTICE.txt','dist/structure/package.json',
      'dist/structure/tree-sitter.wasm','dist/structure/schema.sql','dist/structure/wasm/tree-sitter-tsx.wasm',
      'dist/structure/wasm/tree-sitter-typescript.wasm','dist/structure/wasm/tree-sitter-javascript.wasm'],
  })
  for (const entry of manifest.plugins) {
    for (const file of [entry.artifact, ...(entry.dependencyArtifacts ?? [])]) {
      await access(join(root, 'plugin-project', entry.directory, file))
    }
  }
  const build = join(cache, candidate)
  const snapshot = join(build, 'candidate-plugins.json')
  await mkdir(build, { recursive: true })
  await writeFile(snapshot, JSON.stringify(manifest, null, 2) + '\n')
  // Client compilation and package validation must share the same starting commit.
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, env, encoding: 'utf8' }).trim()
  execFileSync(process.execPath, ['node_modules/pnpm/bin/pnpm.cjs',
    '--config.verify-deps-before-run=false', 'run', 'package:desktop:win:x64:pilot'], {
    cwd: root, stdio: 'inherit', windowsHide: true, env: {
      ...env, COREPACK_ENABLE_NETWORK: '0', CARGO_NET_OFFLINE: 'true', npm_config_offline: 'true',
      DSH_CLIENT_COMMIT_HASH: commit,
      DSH_DESKTOP_OFFLINE: '1', ELECTRON_BUILDER_CACHE: join(cache, 'electron-builder-cache'),
      DSH_DESKTOP_TARGET_BUILD_DIR: build, DSH_DESKTOP_PLUGINS_MANIFEST: snapshot,
      DSH_DESKTOP_PILOT_DELIVERY_DIR: delivery,
    },
  })
}
