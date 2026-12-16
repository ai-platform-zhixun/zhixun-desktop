/** Read the assembled Windows runtime, including its actual client bundle. */
import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { readOfficeInventory } from '../apps/desktop/src/office-inventory.ts'
import { OFFICE_SCENES } from '../packages/client/ui-conversation/src/client/input/office-scenes.ts'
import { previewManifest } from './zhixun-preview-manifest.mjs'

assert.ok(process.argv[2], 'Supply the built dsh directory')
const root = resolve(process.argv[2])
const modules = join(root, 'node_modules')
const json = async file => JSON.parse(await readFile(file, 'utf8'))
const manifest = await previewManifest()
for (const plugin of manifest.plugins) {
  const folder = join(modules, plugin.name)
  const pkg = await json(join(folder, 'package.json'))
  assert.equal(pkg.name, plugin.name)
  assert.equal(pkg.version, plugin.version, plugin.name)
  for (const file of [plugin.patch, ...plugin.files]) await access(join(folder, file))
  console.log('PASS', pkg.name, pkg.version)
}
const workflows = readOfficeInventory(root)
assert.deepEqual(workflows, manifest.skills.map(({name,version,sha256}) => ({name,version,sha256})))
const skills = join(modules, '@michengai/dsh-skills-manager/dist/assets')
const sceneSkills = await json(join(skills, 'office-scene-skills.json'))
assert.deepEqual(sceneSkills, await json(join(import.meta.dirname, '../plugin-project/dsh-skills-manager-original/src/assets/office-scene-skills.json')))
for (const id of sceneSkills) await access(join(skills, 'library/general', id, 'SKILL.md'))
const input = await readFile(join(modules, '@deepseek-ai/dsh-client-ui-conversation/lib/client.js'), 'utf8')
assert.deepEqual(OFFICE_SCENES, ['创作文档','研读资料','分析数据','制作 PPT','整理会议'])
for (const label of [...OFFICE_SCENES, '填入示例', '上传材料']) assert.ok(input.includes(label), label)
console.log('PASS', workflows.length, 'Office workflows,', sceneSkills.length, 'scene skills and', OFFICE_SCENES.length, 'home scenes')
