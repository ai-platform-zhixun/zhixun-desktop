// Assemble one workbench on the pilot with its reviewed development drawer.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const config = join(root, 'apps/desktop/config/windows-packaging')
const json = async file => JSON.parse(await readFile(file, 'utf8'))
const definitions = new Map([
  ['zx-hr-profile', {
    folder: 'hr-profile', override: 'DSH_DESKTOP_HR_DRAWER', drawer: '0.1.14',
    shared: true, files: ['README.md'],
  }],
  ['zx-governance', {
    folder: 'governance-060', override: 'DSH_DESKTOP_GOVERNANCE_DRAWER',
    files: ['LICENSE', 'docs/pilot.md', 'docs/weknora.md'],
  }],
  ['zx-data-workbench', {
    folder: 'ontology-013', override: 'DSH_DESKTOP_ONTOLOGY_DRAWER',
    files: ['dist/ontology-worker.exe', 'dist/NOTICE.txt', 'docs/development.md'],
  }],
])

export async function workbenchManifest(name, write = false) {
  const spec = definitions.get(name)
  assert(spec, 'Unknown pilot workbench')
  const plugin = spec.shared
    ? resolve(process.env.ZHIXUN_PLUGIN_ROOT || join(root, '..', 'zhixun-plugin'), 'plugins', name)
    : join(root, 'plugin-project', name)
  const selected = await json(join(config, 'pilot-preinstalled-plugins.json'))
  const pins = await json(join(config, 'pilot-inputs.json'))
  const entry = selected.plugins.find(p => p.name === 'dsh-worktable')
  const version = spec.drawer ?? pins.minimumDevelopmentVersions[entry.name + '@' + entry.version]
  const file = pins.candidates[entry.name + '@' + version]
  assert(file && pins.sha256[file], 'Unregistered development drawer')
  const artifact = 'release/' + file
  const bytes = await readFile(join(root, 'plugin-project', entry.directory, artifact))
  assert.equal(createHash('sha256').update(bytes).digest('hex'), pins.sha256[file])
  Object.assign(entry, { version, artifact, artifactOverride: spec.override })

  const pkg = await json(join(plugin, 'package.json'))
  assert.equal(pkg.name, name)
  const archive = 'release/' + name + '-' + pkg.version + '.tgz'
  await realpath(join(plugin, archive))
  selected.plugins.push({
    name, version: pkg.version, directory: name, artifact: archive,
    ...(spec.shared ? { artifactOverride: 'DSH_DESKTOP_HR_ARCHIVE' } : {}),
    patch: 'cordis.patch.yml', files: ['dist/index.js', 'dist/client.js', ...spec.files],
  })
  if (write) {
    const location = join(root, 'apps/desktop/.desktop-build', spec.folder)
    await mkdir(location, { recursive: true })
    await writeFile(join(location, file), bytes)
    await writeFile(join(location, 'plugins.json'), JSON.stringify(selected, null, 2) + '\n')
    console.log(location)
  }
  return selected
}
