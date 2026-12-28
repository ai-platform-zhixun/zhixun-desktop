/** Load the Windows pilot candidates against the built target CLI without starting any employee services. */
import assert from 'node:assert/strict'
import { satisfies } from 'semver'
import { DESKTOP_PILOT_REACT } from '../../apps/desktop/src/core-package-set.ts'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { x } from 'tar'
import { resolveDesktopPilotPlugins, assertDesktopPilotPluginIdentity } from '../../apps/desktop/scripts/pilot-preinstalled-plugins.ts'
import { withCandidatePlugins } from '../../apps/desktop/scripts/pilot-candidate.ts'
import { assertOfflinePlugin } from '../../apps/desktop/scripts/prepare-package-set.ts'

const root = resolve(import.meta.dirname, '../..')
const version = JSON.parse(readFileSync(join(root, 'apps/cli/package.json'), 'utf8')).version
const workbench = process.argv.find(arg => arg.startsWith('--workbench='))?.slice('--workbench='.length)
const custom = process.argv.includes('--integrated') || workbench !== undefined
if (custom) {
  const path = process.env.DSH_DESKTOP_PLUGINS_MANIFEST
  assert(path, 'Provide the generated preview manifest')
  const expected = workbench !== undefined
    ? await (await import('../zhixun-workbench-manifest.mjs')).workbenchManifest(workbench)
    : await (await import('../zhixun-preview-manifest.mjs')).previewManifest({ frozen: process.argv.includes('--frozen') })
  assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), expected)
} else {
  assert(!process.env.DSH_DESKTOP_PLUGINS_MANIFEST, 'Run against the default pilot manifest')
}
// Filter before extraction. Disabling the other workbenches after loading them
// would leave their assets and their registrations available to the target.
const isolation = process.argv.slice(2).filter(arg => arg === '--alone' || arg.startsWith('--alone='))
assert(isolation.length <= 1 && !isolation.includes('--alone'), 'Provide one --alone=plugin-name')
const alone = isolation[0]?.slice('--alone='.length)
const selected = resolveDesktopPilotPlugins(root)
if (alone !== undefined) {
  assert(['zx-office', 'zx-governance', 'zx-data-workbench', 'zx-visual-workbench', 'zx-code-workbench', 'zx-hr-profile'].includes(alone), 'Unknown workbench')
  assert(selected.some(plugin => plugin.name === alone), 'Choose a manifest containing ' + alone)
}
const keep = new Set([alone, 'zhixun_sidebar'])
if (alone && !['zx-office', 'zx-hr-profile', 'zx-visual-workbench'].includes(alone)) keep.add('dsh-worktable')
const plugins = alone ? selected.filter(plugin => keep.has(plugin.name)) : selected
if (alone) assert.deepEqual(new Set(plugins.map(plugin => plugin.name)), keep, 'Incomplete standalone manifest')
function standaloneAsset(owner, manifest) {
  return owner === 'zx-visual-workbench' && manifest.name === 'zx-visual-workbench-echarts-samples'
    && manifest.version === '1.0.0' && !manifest.dsh
}

const scratch = mkdtempSync(join(root, 'apps/cli/.pilot-probe-'))
try {
  // The app provides its dependencies through node_modules. These packages are hoisted only in the installed product.
  const modules = join(scratch, 'node_modules')
  mkdirSync(join(modules, '@deepseek-ai'), { recursive: true })
  for (const name of ['@deepseek-ai/dsh-typert-protocol', '@deepseek-ai/cosmokit', 'yaml']) {
    const local = join(plugins.find(p => p.name === 'zhixun_sidebar').source, 'node_modules', name)
    const dependency = name === 'yaml' && existsSync(local) ? local : join(root, 'node_modules/.pnpm/node_modules', name)
    const manifest = JSON.parse(readFileSync(join(dependency, 'package.json'), 'utf8'))
    assert.equal(manifest.name, name)
    if (name.startsWith('@deepseek-ai/dsh-')) assert.equal(manifest.version, version)
    symlinkSync(dependency, join(modules, name), process.platform === 'win32' ? 'junction' : 'dir')
  }
  const names = new Set()
  withCandidatePlugins(plugins, prepared => {
    for (const plugin of prepared) {
      for (const archive of [plugin.tarball, ...plugin.dependencyArtifacts ?? []]) {
        const manifest = JSON.parse(execFileSync('tar', ['-xOf', archive, 'package/package.json'], { encoding: 'utf8', windowsHide: true }))
        assertOfflinePlugin(manifest)
        for (const [peer, range] of Object.entries(manifest.peerDependencies ?? {})) {
          if (peer === 'react' || peer === 'react-dom') {
            assert(satisfies(DESKTOP_PILOT_REACT, range), `${manifest.name} requires ${peer} ${range}`)
          }
          if (peer.startsWith('@deepseek-ai/dsh-')) {
            assert(satisfies(version, range, { includePrerelease: true }), `${manifest.name} requires ${peer} ${range}`)
          }
        }
        if (alone && archive !== plugin.tarball) {
          // Visual's offline chart samples are data, not an independently activated bundle.
          assert(standaloneAsset(plugin.name, manifest), 'Unexpected dependency in single-workbench test')
        }
        if (archive === plugin.tarball) assertDesktopPilotPluginIdentity(plugin, manifest, version)
        assert.match(manifest.name, /^(@[\w-]+\/)?[\w-]+$/)
        assert(!names.has(manifest.name))
        names.add(manifest.name)
        const cwd = join(modules, manifest.name)
        mkdirSync(cwd, { recursive: true })
        x({ file: archive, cwd, sync: true, strip: 1, strict: true })
        if (manifest.name === 'zx-office' && manifest.version === '0.30.0') {
          const icon = readFileSync(new URL('../../apps/desktop/resources/dce-harness/icon.png', import.meta.url)).toString('base64')
          const client = readFileSync(join(cwd, 'dist/client.js'), 'utf8')
          const mark = /var icon_default = "data:image\/png;base64,([^"]+)";/.exec(client)
          assert(mark && mark[1] === icon, 'Office homepage must use the Desktop employee brand')
          for (const [app, title] of [['sheets', '智询表格'], ['slides', '智询演示']]) {
            const html = readFileSync(join(cwd, 'dist/engine', app, 'out/renderer/index.html'), 'utf8')
            assert(html.includes(`<title>${title}</title>`), 'Invalid Office editor title for ' + app)
          }
        }
        if (archive === plugin.tarball) {
          for (const file of plugin.files) assert(existsSync(join(cwd, file)), plugin.name + ' missing ' + file)
        }
      }
    }
  }, { custom })
  const local = createRequire(join(scratch, 'package.json'))
  for (const plugin of plugins) {
    const host = await import(pathToFileURL(local.resolve(plugin.name)).href)
    assert.equal(typeof host.apply, 'function', plugin.name)
    assert(existsSync(local.resolve(plugin.name + '/client')))
    console.log('OK', plugin.name, plugin.version, 'Host import and client entry')
  }
  if (process.argv.includes('--browser')) {
    const sample = join(scratch, 'sample-repo')
    if (plugins.some(plugin => plugin.name === 'zx-code-workbench')) {
      mkdirSync(join(sample, 'src'), { recursive: true })
      writeFileSync(join(sample, 'src/total.ts'), 'export function total(a: number, b: number) { return a + b }\n')
      writeFileSync(join(sample, 'src/report.ts'), "import { total } from './total'\nexport function report() { return total(3, 4) }\n")
    }
    const environment = Object.fromEntries(Object.entries(process.env)
      .filter(([name]) => !/^(WEKNORA_|ZX_GOVERNANCE_|ZX_CODE_WORKBENCH_)/i.test(name)))
    execFileSync(process.execPath, [
      join(root, 'node_modules/vitest/vitest.mjs'), 'run', '--retry', '0',
      '--config', 'vitest.web.config.ts', 'apps/web/tests/zhixun-pilot.e2e.ts',
    ], {
      cwd: root, stdio: 'inherit', windowsHide: true,
      env: {
        ...environment, DSH_SNAPSHOT: 'replay', DSH_HOME: join(scratch, 'home'), DSH_TELEMETRY_DISABLED: '1',
        // Match the desktop-host launcher's managed overlay switch.
        DSH_ZHIXUN_SKILL_LIBRARY: '1',
        // Never index a developer's authorized projects in this disposable profile.
        ZX_CODE_WORKBENCH_PROJECTS: JSON.stringify([sample]), ZX_CODE_WORKBENCH_REPO: sample,
        ZX_CODE_WORKBENCH_STORAGE: join(scratch, 'knowledge'),
        ZHIXUN_PILOT_ALONE: alone ?? '',
        ZHIXUN_PILOT_FROZEN: process.argv.includes('--frozen') ? '1' : '0',
        ZHIXUN_PILOT_BUNDLES: JSON.stringify(plugins.map(plugin => join(modules, plugin.name))),
      },
    })
  }
  console.log('Host', version, 'plugins', plugins.length, 'archives', names.size)
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
