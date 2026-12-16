// Assemble from the current host's pilot list, never a previous build directory.
import { readFile, mkdir, writeFile, access, realpath, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { createBasicOfficeManifest } from '../apps/desktop/scripts/create-basic-office-manifest.mjs'
import { dirname, join, resolve } from 'node:path'
import { strict as assert } from 'node:assert'
import { pathToFileURL } from 'node:url'

const repo = resolve(import.meta.dirname, '..')
const plugins = join(repo, 'plugin-project')
const json = async file => JSON.parse(await readFile(file, 'utf8'))
const version = async name => (await json(join(plugins, name, 'package.json'))).version

export async function previewManifest() {
  const base = await json(join(plugins, 'dsh-skills-manager-original/release/office-baseline/plugins.json'))
  const market = base.plugins.find(item => item.name === 'dsh-market-pro')
  const marketVersion = await version('dsh-market-pro')
  Object.assign(market, { version: marketVersion, artifact: 'release/dsh-market-pro-' + marketVersion + '.tgz' })
  const office = await mkdtemp(join(tmpdir(), 'zhixun-office-selection-'))
  let selected
  try {
    const input = join(office, 'plugins.json')
    const output = join(office, 'selected.json')
    await writeFile(input, JSON.stringify(base))
    await createBasicOfficeManifest(input, output)
    selected = await json(output)
  } finally {
    await rm(office, { recursive: true, force: true })
  }
  const entries = new Map(selected.plugins.map(item => [item.name, item]))
  assert.equal(entries.size, selected.plugins.length)
  const pilot = await json(join(repo, 'apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json'))
  const memory = pilot.plugins.find(item => item.name === 'dsh-mnemon')
  assert.ok(memory && memory.version === await version('zx-mnemon'), 'Check the pinned Mnemon Lite release')
  assert.deepEqual(entries.get(memory.name), memory, 'Rebuild the Office baseline for the pinned Mnemon dependencies')
  const drawer = entries.get('dsh-worktable')
  const skills = entries.get('@michengai/dsh-skills-manager')
  delete skills.artifactOverride
  // Only the preview drawer contains the document workbench icon.
  Object.assign(drawer, { directory: 'zx-office', version: '0.1.7', artifact: 'release/dsh-worktable-0.1.7.tgz' })
  delete drawer.artifactOverride
  async function register(name, files, dependencies = []) {
    const v = await version(name)
    entries.set(name, { name, directory: name, version: v, artifact: 'release/' + name + '-' + v + '.tgz',
      patch: 'cordis.patch.yml', files, ...(dependencies.length ? { dependencyArtifacts: dependencies } : {}) })
  }
  await register('zx-code-workbench', ['dist/client.js','dist/index.js','dist/typescript.cjs',
    'dist/LICENSE.typescript.txt','dist/NOTICE.typescript.txt'])
  await register('zx-visual-workbench', ['LICENSE','dist/index.js','dist/client.js','dist/spreadsheet.js',
    'dist/assets/icon.svg'], ['release/zx-visual-workbench-echarts-samples-1.0.0.tgz'])
  await register('zx-office', ['dist/index.js','dist/client.js','dist/LICENSE','dist/NOTICE'])
  for (const name of ['zhixun_sidebar','@michengai/dsh-skills-manager','dsh-worktable','dsh-market-pro']) {
    assert.ok(entries.has(name), 'Missing built-in plugin ' + name)
  }
  for (const entry of entries.values()) {
    for (const file of [entry.artifactOverride ?? entry.artifact, ...(entry.dependencyArtifacts ?? [])]) {
      await access(join(plugins, entry.directory, file))
    }
  }
  return { ...selected, edition: 'integrated-preview', plugins: [...entries.values()] }
}

if (process.argv[1] && import.meta.url === pathToFileURL(await realpath(process.argv[1])).href) {
  const manifest = await previewManifest()
  const out = resolve(process.argv[2] ?? join(repo, 'apps/desktop/.desktop-build/integration-evidence/preview-plugins.json'))
  await mkdir(dirname(out), { recursive: true })
  await writeFile(out, JSON.stringify(manifest, null, 2) + '\n')
  console.log(manifest.plugins.map(p => p.name + '@' + p.version).join(', '))
}
