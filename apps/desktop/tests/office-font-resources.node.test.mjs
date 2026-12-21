import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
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
