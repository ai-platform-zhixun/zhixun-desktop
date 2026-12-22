/** Load the Windows pilot candidates against the built target CLI without starting any employee services. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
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
const plugins = resolveDesktopPilotPlugins(root)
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
        if (archive === plugin.tarball) assertDesktopPilotPluginIdentity(plugin, manifest, version)
        assert.match(manifest.name, /^(@[\w-]+\/)?[\w-]+$/)
        assert(!names.has(manifest.name))
        names.add(manifest.name)
        const cwd = join(modules, manifest.name)
        mkdirSync(cwd, { recursive: true })
        x({ file: archive, cwd, sync: true, strip: 1, strict: true })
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
    execFileSync(process.execPath, [
      join(root, 'node_modules/vitest/vitest.mjs'), 'run', '--retry', '0',
      '--config', 'vitest.web.config.ts', 'apps/web/tests/zhixun-pilot.e2e.ts',
    ], {
      cwd: root, stdio: 'inherit', windowsHide: true,
      env: {
        ...process.env, DSH_SNAPSHOT: 'replay', DSH_HOME: join(scratch, 'home'), DSH_TELEMETRY_DISABLED: '1',
        // Match the desktop-host launcher's managed overlay switch.
        DSH_ZHIXUN_SKILL_LIBRARY: '1',
        ZHIXUN_PILOT_FROZEN: process.argv.includes('--frozen') ? '1' : '0',
        ZHIXUN_PILOT_BUNDLES: JSON.stringify(plugins.map(plugin => join(modules, plugin.name))),
      },
    })
  }
  console.log('Host', version, 'plugins', plugins.length, 'archives', names.size)
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
