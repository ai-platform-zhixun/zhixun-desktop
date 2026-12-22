import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const pluginVersions = new Map([
  ['zhixun_sidebar', '0.1.3'],
  ['@michengai/dsh-skills-manager', '0.1.3'],
  ['dsh-worktable', '0.1.12'],
  ['zx-office', '0.21.8'],
  ['dsh-market-pro', '0.1.1'],
  ['dsh-mnemon', '0.5.45'],
])
const officeVersions = new Map([
  ['office', '0.1.10'],
  ['office-docx', '0.1.1'],
  ['office-pptx', '0.1.1'],
  ['office-xlsx', '0.1.1'],
])
const assets = fileURLToPath(new URL('../../../packages/skill/skill-office/assets/', import.meta.url))

/**
 * Build a deterministic all-employee Office selection. The caller supplies the
 * paths for the reviewed plugin archives in the standard Windows manifest.
 */
export async function createBasicOfficeManifest(source, output) {
  const input = resolve(source)
  const destination = resolve(output)
  const manifest = JSON.parse(await readFile(input, 'utf8'))
  if (manifest.schemaVersion !== 1 || !Array.isArray(manifest.plugins) || manifest.plugins.length !== pluginVersions.size) {
    throw new Error('Expected exactly the approved basic-office plugins in a Windows manifest')
  }
  const pending = new Map(pluginVersions)
  for (const plugin of manifest.plugins) {
    if (pending.get(plugin.name) !== plugin.version || !plugin.artifact || !plugin.artifact.endsWith('-' + plugin.version + '.tgz')) {
      throw new Error('Basic-office manifest does not pin the approved release of ' + plugin.name)
    }
    pending.delete(plugin.name)
  }
  if (dirname(input) !== dirname(destination)) throw new Error('Write the manifest beside its input so its release paths remain valid')
  const skills = await Promise.all([...officeVersions].map(async ([name, version]) => {
    const bytes = await readFile(join(assets, name, 'SKILL.md'))
    if (/^---\r?\nname: ([a-z-]+)\r?\n/u.exec(bytes.toString('utf8'))?.[1] !== name) {
      throw new Error('Unexpected Office Skill identity for ' + name)
    }
    return { name, version, sha256: createHash('sha256').update(bytes).digest('hex'), content: bytes.toString('base64') }
  }))
  await writeFile(destination, JSON.stringify({ ...manifest, edition: 'basic-office', skills }, null, 2) + '\n', { flag: 'wx' })
  console.log('Created ' + basename(destination) + ' with ' + pluginVersions.size + ' pinned plugins and four Office workflows.')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 4) {
    console.error('Usage: node create-basic-office-manifest.mjs <plugin-manifest.json> <basic-office.json>')
    process.exitCode = 1
  } else {
    await createBasicOfficeManifest(process.argv[2], process.argv[3]).catch(error => {
      console.error(error.message)
      process.exitCode = 1
    })
  }
}
