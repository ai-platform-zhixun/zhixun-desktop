/** Regression gate for desktop memory retirement. Run with the packaged resources for acceptance. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { resolveDesktopPilotPlugins } from '../../apps/desktop/scripts/pilot-preinstalled-plugins.ts'
import { previewManifest } from '../zhixun-preview-manifest.mjs'

const root = resolve(import.meta.dirname, '../..')
const desktop = join(root, 'apps/desktop')
const standard = resolveDesktopPilotPlugins(root, {})
const integrated = await previewManifest()
const frozen = await previewManifest({ frozen: true })
const retired = /(?:dsh|zx)-mnemon/iu
const inputs = readFileSync(join(desktop, 'config/windows-packaging/pilot-inputs.json'), 'utf8')
assert(!retired.test(inputs), 'Retired memory package present in inputs')

for (const [edition, plugins] of [['standard', standard], ['integrated', integrated.plugins], ['frozen', frozen.plugins]]) {
  const expected = ['zhixun_sidebar', '@michengai/dsh-skills-manager', 'dsh-worktable', 'zx-office', 'dsh-market-pro']
  if (edition !== 'standard') expected.push('zx-code-workbench', 'zx-visual-workbench')
  assert.deepEqual(plugins.map(p => p.name).sort(), expected.sort())
  for (const plugin of plugins) {
    for (const file of [plugin.artifact ?? plugin.tarball, ...(plugin.dependencyArtifacts ?? [])]) {
      assert(!retired.test(file), 'Retired memory package present in file')
    }
  }
  console.log('OK', edition, plugins.length, 'plugins')
}

const resources = process.env.ZHIXUN_DESKTOP_TEST_RESOURCES
if (resources) {
  const { readAsar } = createRequire(join(desktop, 'package.json'))('app-builder-lib/out/asar/asar.js')
  const archive = await readAsar(join(resources, 'app.asar'))
  const pkg = await archive.readJson(join('dsh', 'package.json'))
  const runtime = await archive.readJson(join('dsh', 'desktop-runtime.json'))
  assert(pkg.dependencies['dsh-worktable'] && pkg.dependencies['zx-office'])
  assert(!retired.test(JSON.stringify(pkg)), 'Retired memory package present in desktop package manifest')
  assert(!retired.test(JSON.stringify(runtime)), 'Retired memory package present in runtime descriptor')
  assert(!retired.test(JSON.stringify(archive.header.files.dsh.files.node_modules)), 'Retired memory package present in archive module index')
  const market = await archive.readJson(join('dsh', 'node_modules', 'dsh-market-pro', 'dist', 'resources', 'manifest.json'))
  assert(Array.isArray(market.resources))
  assert(!retired.test(JSON.stringify(market)), 'Retired memory package present in local market')
  console.log('OK packaged dependencies, runtime, archive entries and local market')
} else {
  console.log('Packaged check skipped. Set ZHIXUN_DESKTOP_TEST_RESOURCES to the running preview resources.')
}
