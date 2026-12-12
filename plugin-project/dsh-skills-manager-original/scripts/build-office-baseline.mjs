import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const directory = join(root, 'release', 'office-baseline')
const input = join(root, 'src', 'assets', 'library', 'general')
const desktop = fileURLToPath(new URL('../../../apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json', import.meta.url))
const readJson = async path => JSON.parse(await readFile(path, 'utf8'))
const save = (path, obj) => writeFile(path, JSON.stringify(obj, null, 2) + '\n')
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const manager = await readJson(join(root, 'package.json'))
const manifest = await readJson(desktop)
const skillPlugin = manifest.plugins.find(item => item.name === manager.name)
assert.ok(skillPlugin && manager.version === '0.1.0' && skillPlugin.version === manager.version)
const version = '0.1.2'
const archive = 'michengai-dsh-skills-manager-' + version + '.tgz'
const recommended = new Set(['meeting-notes', 'weekly-review', 'team-communication', 'work-plan-milestones',
  'material-check', 'executive-brief', 'data-summary-charts', 'table-clean-merge'])
const specialist = new Set(['evidence-evaluation', 'policy-process-draft', 'batch-document-conversion', 'document-delivery-check',
  'structured-data-delivery', 'offline-html-delivery', 'data-quality-check', 'metric-delta-analysis', 'table-reconciliation', 'synthetic-test-data'])
assert.deepEqual((await readdir(input)).sort(), [...recommended, ...specialist].sort())
execFileSync(process.execPath, [join(root, 'scripts', 'build.mjs'), '--office-baseline'], { cwd: root, stdio: 'inherit', windowsHide: true })
await save(join(directory, 'package.json'), { ...manager, version, zhixunOfficeBaseline: 1 })
for (const file of ['LICENSE', 'cordis.patch.yml', 'README.md']) await copyFile(join(root, file), join(directory, file))
const npmCli = process.env.npm_execpath
assert.ok(npmCli?.endsWith('npm-cli.js'), 'Run using npm run build:office')
const [pack] = JSON.parse(execFileSync(process.execPath, [npmCli, 'pack', '--offline', '--ignore-scripts', '--json'],
  { cwd: directory, encoding: 'utf8', windowsHide: true }))
assert.equal(pack.filename, archive)
assert.ok(!pack.files.some(file => file.path.endsWith('SKILL.md')))
skillPlugin.version = version
skillPlugin.artifact = 'release/office-baseline/' + archive
skillPlugin.artifactOverride = 'DSH_DESKTOP_OFFICE_SKILLS_ARCHIVE'
skillPlugin.files = skillPlugin.files.filter(file => !file.startsWith('dist/assets/library/general/'))
for (const file of skillPlugin.files) assert.ok(pack.files.some(entry => entry.path === file), file)
await save(join(directory, 'plugins.json'), manifest)
const resources = []
for (const id of [...recommended, ...specialist]) {
  const source = join(input, id)
  assert.deepEqual(await readdir(source), ['SKILL.md'])
  const bytes = await readFile(join(source, 'SKILL.md'))
  const document = bytes.toString('utf8')
  assert.equal(/^name: (.+)$/m.exec(document)?.[1], id)
  const name = /^# (.+)$/m.exec(document)?.[1]?.trim()
  const description = /^description: (.+)$/m.exec(document)?.[1]?.trim()
  assert.ok(name && description, id)
  const folder = recommended.has(id) ? 'common' : 'specialist'
  const relative = folder + '/' + id + '/SKILL.md'
  await mkdir(join(directory, folder, id), { recursive: true })
  await writeFile(join(directory, relative), bytes)
  if (recommended.has(id)) resources.push({ kind: 'skill', id, name, description, category: 'office', version: '0.1.0',
    visibility: { scope: 'organization' }, artifact: { file: relative, size: bytes.length, sha256: sha256(bytes) } })
}
await save(join(directory, 'approved-resources.json'), { schemaVersion: 1, organizationId: 'zhixun-test', resources })
console.log(JSON.stringify({ version, archive, sha256: sha256(await readFile(join(directory, archive))),
  recommended: resources.length, specialist: specialist.size }))
