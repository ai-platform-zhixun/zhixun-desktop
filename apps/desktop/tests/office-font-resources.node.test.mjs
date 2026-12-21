import assert from 'node:assert/strict'
import test from 'node:test'
import { copyFile, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { prepareOfficeFonts } from '../scripts/office-font-resources.mjs'

test('a missing optional font pack is skipped and unverified files cannot enter the installer', async () => {
  const root = await mkdtemp(join(tmpdir(), 'office-fonts-'))
  try {
    const archive = join(root, 'unknown.zip')
    assert.equal(prepareOfficeFonts({}, root, archive), undefined)
    await writeFile(archive, 'unverified')
    assert.throws(() => prepareOfficeFonts({}, root, archive), /SHA256/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

const archive = process.env.DSH_DESKTOP_OFFICE_FONT_ARCHIVE
test('offline packaging rejects a partial or corrupted companion set', { skip: !archive }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'office-companions-'))
  try {
    const source = join(root, 'HarmonyOS-Sans.zip')
    await copyFile(archive, source)
    const buildRoot = join(root, 'build')
    assert.equal(prepareOfficeFonts({}, buildRoot, source).filter.length, 3)
    await writeFile(join(root, 'InsomniaFangSong-LICENSE.txt'), 'partial')
    assert.throws(() => prepareOfficeFonts({}, buildRoot, source), /SourceHanSerifSC-Regular/)
    await writeFile(join(root, 'SourceHanSerifSC-Regular.otf'), 'invalid')
    assert.throws(() => prepareOfficeFonts({}, buildRoot, source), /unexpected SHA256/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
