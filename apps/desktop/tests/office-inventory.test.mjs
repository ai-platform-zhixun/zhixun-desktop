import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { officeAssetFilter, prepareOfficeInventory } from '../scripts/prepare-office-inventory.ts'
import { officeFile, officeNames, readOfficeInventory } from '../src/office-inventory.ts'

test('the selected Word document replaces the packaged asset and inventory rechecks the actual bytes', async t => {
  const parent = await realpath(tmpdir())
  const root = await mkdtemp(join(parent, 'zhixun-office-inventory-'))
  t.after(async () => {
    assert.equal(dirname(await realpath(root)), parent)
    await rm(root, { recursive: true, force: true })
  })
  const manager = join(root, 'node_modules', '@michengai', 'dsh-skills-manager', 'package.json')
  const manifest = join(root, 'selection.json')
  await mkdir(dirname(manager), { recursive: true })
  await writeFile(manager, JSON.stringify({ zhixunOfficeBaseline: 1 }))
  const include = officeAssetFilter(root)
  assert.equal(include(manager), true)
  const skills = []
  for (const name of officeNames) {
    const file = officeFile(root, name)
    await mkdir(dirname(file), { recursive: true })
    const document = '---\nname: ' + name + '\ndescription: Test\n---\nBaseline'
    assert.equal(include(file), false)
    const word = name === 'office-docx'
    const bytes = Buffer.from(document + (word ? ' revised' : ''))
    skills.push({ name, version: word ? '0.1.1' : '0.1.0', content: bytes.toString('base64'), sha256: createHash('sha256').update(bytes).digest('hex') })
  }
  assert.deepEqual(prepareOfficeInventory(root), [])
  await writeFile(manifest, JSON.stringify({ skills: [] }))
  await writeFile(join(root, 'package.json'), JSON.stringify({ zhixunOfficeSkills: prepareOfficeInventory(root, manifest) }))
  assert.deepEqual(readOfficeInventory(root), [])
  await writeFile(manifest, JSON.stringify({ skills: [skills[1], skills[1]] }))
  assert.throws(() => prepareOfficeInventory(root, manifest), /invalid Office selection/)
  await writeFile(manifest, JSON.stringify({ skills: [skills[1]] }))
  assert.equal(prepareOfficeInventory(root, manifest).length, 1)
  assert.throws(() => readOfficeInventory(root), /undeclared/)
  await writeFile(manifest, JSON.stringify({ skills }))
  const inventory = prepareOfficeInventory(root, manifest)
  await writeFile(join(root, 'package.json'), JSON.stringify({ zhixunOfficeSkills: inventory }))
  assert.deepEqual(readOfficeInventory(root), inventory)
  const word = officeFile(root, 'office-docx')
  assert.match(await readFile(word, 'utf8'), /revised$/)
  await writeFile(word, 'changed after packaging')
  assert.throws(() => readOfficeInventory(root), /digest/)
  await writeFile(manager, '{}')
  assert.throws(() => prepareOfficeInventory(root, manifest), /baseline skills manager/)
})
