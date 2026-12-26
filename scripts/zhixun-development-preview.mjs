// Windows development only. Keep single-workbench fixtures and employee pins unchanged.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { previewManifest } from './zhixun-preview-manifest.mjs'
import { workbenchManifest } from './zhixun-workbench-manifest.mjs'

const repo = resolve(import.meta.dirname, '..')
const json = async path => JSON.parse(await readFile(path, 'utf8'))
const sha256 = async path => createHash('sha256').update(await readFile(path)).digest('hex')
const find = (manifest, name) => {
  const matches = manifest.plugins.filter(p => p.name === name)
  assert.equal(matches.length, 1, 'Expected one ' + name)
  return matches[0]
}

export function combinePreview(base, hr, version) {
  assert.equal(base.edition, 'integrated-preview')
  assert.match(version, /^\d+\.\d+\.\d+$/)
  assert(version.localeCompare('0.30.21', 'en', { numeric:true }) >= 0, 'Office predates the approved Word home')
  const result = structuredClone(base)
  for (const name of ['zx-code-workbench', 'zx-visual-workbench', '@michengai/dsh-skills-manager']) find(result, name)
  Object.assign(find(result, 'zx-office'), {
    version, artifact: 'release/zx-office-' + version + '.tgz',
    artifactOverride: 'DSH_DESKTOP_ZX_OFFICE_CANDIDATE',
  })
  Object.assign(find(result, 'dsh-worktable'), find(hr, 'dsh-worktable'))
  result.plugins.push(find(hr, 'zx-hr-profile'))
  find(result, 'zx-hr-profile')
  return result
}

export async function prepareDevelopmentPreview(output) {
  const { buildCandidate } = await import('../apps/desktop/scripts/pilot-candidate.ts')
  const base = await previewManifest()
  const hr = await workbenchManifest('zx-hr-profile')
  const source = join(repo, 'plugin-project/zx-office')
  const { version } = await json(join(source,'package.json'))
  const manifest = combinePreview(base, hr, version)
  const office = find(manifest, 'zx-office')
  const tarball = join(source, office.artifact)
  const report = await json(join(source, 'release/zx-office-' + version + '-comparison.json'))
  assert.equal(report.version, version)
  const approved = report.artifacts['zx-office-' + version + '.tgz']
  assert.equal(await sha256(tarball), approved, 'Office archive differs from the verified pair')
  const people = find(manifest, 'zx-hr-profile')
  const plugins = resolve(process.env.ZHIXUN_PLUGIN_ROOT || join(repo, '..', 'zhixun-plugin'), 'plugins')
  const peopleArchive = join(plugins, people.directory, people.artifact)
  const drawer = find(manifest, 'dsh-worktable')
  const folder = resolve(output)
  await mkdir(folder, {recursive:true})
  const scratch = await mkdtemp(join(folder, 'assembly-'))
  try {
    const candidate = buildCandidate({...office,source,tarball}, scratch, approved)
    const env = {
      DSH_DESKTOP_ZX_OFFICE_CANDIDATE: join(folder,'zx-office-' + version + '.tgz'),
      DSH_DESKTOP_HR_ARCHIVE: peopleArchive,
      DSH_DESKTOP_HR_DRAWER: join(repo,'plugin-project',drawer.directory,drawer.artifact),
      DSH_DESKTOP_PLUGINS_MANIFEST: join(folder,'plugins.json'),
      DSH_DESKTOP_PILOT_DELIVERY_DIR: join(folder,'desktop'),
      DSH_DESKTOP_TARGET_BUILD_DIR: join(folder,'build'),
    }
    await copyFile(candidate.tarball,env.DSH_DESKTOP_ZX_OFFICE_CANDIDATE)
    await writeFile(env.DSH_DESKTOP_PLUGINS_MANIFEST,JSON.stringify(manifest,null,2)+'\n')
    await writeFile(join(folder,'environment.json'),JSON.stringify(env,null,2)+'\n')
    return env
  } finally {
    await rm(scratch,{recursive:true,force:true})
  }
}

if (import.meta.main) {
  const [command, folder, expected, ...extra] = process.argv.slice(2)
  if (command === '--accept') {
    assert(folder && expected && !extra.length, 'Provide the accepted candidate folder and its SHA-256')
    const { acceptDevelopmentPreview } = await import('../apps/desktop/scripts/installer-retention.ts')
    await acceptDevelopmentPreview(repo, folder, expected.toLowerCase())
  } else {
    assert(command && !folder, 'Provide an isolated Windows candidate folder')
    const env = await prepareDevelopmentPreview(command)
    console.log(env.DSH_DESKTOP_PLUGINS_MANIFEST)
  }
}
