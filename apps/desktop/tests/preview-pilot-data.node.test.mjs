import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import { join } from 'node:path'
import test from 'node:test'
import { archivePreviewData, isolatedAcceptancePreviewRoot } from '../scripts/preview-pilot-data.ts'
import { migrateLegacyPreviewData } from '../scripts/legacy-preview-data.ts'
import { makeDesktopPilotTemp } from './fixtures/desktop-pilot-temp.mjs'

test('an isolated acceptance root stays beside the installer and reopens only its own profile', async t => {
  const root = makeDesktopPilotTemp('dce-preview-test-root-')
  t.after(() => rm(root, { recursive: true, force: true }))
  const installer = join(root, 'DCE SUPER HARNESS.exe')
  await writeFile(installer, '')
  const fresh = join(root, 'dce-preview-acceptance-fresh')
  const existing = join(root, 'dce-preview-acceptance-existing')
  const junction = join(root, 'dce-preview-acceptance-junction')
  await Promise.all([mkdir(fresh), mkdir(existing)])
  await writeFile(join(existing, 'user-data.json'), '{}')
  await symlink(fresh, junction, process.platform === 'win32' ? 'junction' : 'dir')
  await assert.rejects(isolatedAcceptancePreviewRoot(existing, installer), /验收/u)
  await assert.rejects(isolatedAcceptancePreviewRoot(junction, installer), /验收/u)
  await assert.rejects(isolatedAcceptancePreviewRoot(join(root, 'preview'), installer), /验收/u)
  assert.equal(await isolatedAcceptancePreviewRoot(fresh, installer), fresh)
  await mkdir(join(fresh, 'local-data'))
  assert.equal(await isolatedAcceptancePreviewRoot(fresh, installer), fresh)
})

test('reset archives the program-local preview data and can run again on an empty preview', async (t) => {
  const root = makeDesktopPilotTemp('dce-preview-reset-test-')
  t.after(() => rm(root, { recursive: true, force: true }))
  for (const name of ['preview/local-data/electron', 'preview/local-data/profile', 'preview/local-data/skills', 'local-data', 'workspace']) {
    await mkdir(join(root, name), { recursive: true })
    await writeFile(join(root, name, 'marker.txt'), name)
  }
  const preview = join(root, 'preview')
  const backup = await archivePreviewData(preview)
  assert.ok(backup)
  for (const name of ['local-data/electron', 'local-data/profile', 'local-data/skills']) {
    assert.equal(await readFile(join(backup, name, 'marker.txt'), 'utf8'), 'preview/' + name)
    await assert.rejects(readFile(join(preview, name, 'marker.txt')), { code: 'ENOENT' })
  }
  for (const name of ['local-data', 'workspace']) {
    assert.equal(await readFile(join(root, name, 'marker.txt'), 'utf8'), name)
  }
  assert.equal(await archivePreviewData(preview), undefined)
})

test('reset refuses redirected preview directories before moving anything', async (t) => {
  const root = makeDesktopPilotTemp('dce-preview-reset-link-test-')
  t.after(() => rm(root, { recursive: true, force: true }))
  const preview = join(root, 'preview')
  await mkdir(preview)
  await writeFile(join(preview, 'marker.txt'), 'live preview')
  await mkdir(join(root, 'outside'))
  await symlink(join(root, 'outside'), join(preview, 'local-data'), process.platform === 'win32' ? 'junction' : 'dir')
  await assert.rejects(archivePreviewData(preview), /预览目录/u)
  assert.equal(await readFile(join(preview, 'marker.txt'), 'utf8'), 'live preview')
})

test('reset retries a brief Windows sharing violation without losing profile data', { skip: process.platform !== 'win32' }, async t => {
  const root = makeDesktopPilotTemp('dce-preview-reset-sharing-')
  t.after(() => rm(root, { recursive: true, force: true }))
  const source = join(root, 'local-data')
  await mkdir(source)
  await writeFile(join(source, 'marker.txt'), 'preview data')
  const rename = fs.rename
  let attempts = 0
  const mocked = t.mock.method(fs, 'rename', async (from, to) => {
    if (from === source && ++attempts === 1) {
      assert.equal(await readFile(join(source, 'marker.txt'), 'utf8'), 'preview data')
      throw Object.assign(new Error('sharing violation'), { code: 'EPERM' })
    }
    await rename(from, to)
  })
  syncBuiltinESMExports()
  try {
    const backup = await archivePreviewData(root)
    assert.ok(backup)
    assert.equal(attempts, 2)
    assert.equal(await readFile(join(backup, 'local-data', 'marker.txt'), 'utf8'), 'preview data')
    await assert.rejects(readFile(join(source, 'marker.txt')), { code: 'ENOENT' })
  } finally {
    mocked.mock.restore()
    syncBuiltinESMExports()
  }
})

test('legacy preview is copied once with sessions and skills kept on the new drive', async (t) => {
  const root = makeDesktopPilotTemp('dce-preview-migration-')
  t.after(() => rm(root, { recursive: true, force: true }))
  const legacy = join(root, 'legacy')
  const preview = join(root, 'preview')
  const legacyHome = join(legacy, 'dce-harness-preview-data')
  const legacySkills = join(legacyHome, 'skills-manager', 'library', 'personal', 'qa-skill')
  await mkdir(legacySkills, { recursive: true })
  await mkdir(join(legacyHome, 'sessions'))
  await mkdir(join(legacy, 'dce-harness-preview', 'desktop'), { recursive: true })
  await mkdir(preview)
  await writeFile(join(legacySkills, 'SKILL.md'), 'legacy skill')
  await writeFile(join(legacyHome, 'sessions', 'chat.log'), 'legacy session')
  await symlink(join(legacySkills, 'SKILL.md'), join(legacyHome, 'sessions', 'linked.log'), 'file')
    .catch(async () => symlink(legacySkills, join(legacyHome, 'sessions', 'linked.log'), process.platform === 'win32' ? 'junction' : 'dir'))
  await writeFile(join(legacy, 'dce-harness-preview', 'desktop', 'settings.json'), '{}')
  assert.equal(await migrateLegacyPreviewData(legacy, preview, 'dce-harness'), true)
  assert.equal(await readFile(join(preview, 'local-data', 'skills', 'personal', 'qa-skill', 'SKILL.md'), 'utf8'), 'legacy skill')
  assert.equal(await readFile(join(preview, 'local-data', 'profile', 'sessions', 'chat.log'), 'utf8'), 'legacy session')
  await assert.rejects(readFile(join(preview, 'local-data', 'profile', 'sessions', 'linked.log')), { code: 'ENOENT' })
  await archivePreviewData(preview)
  assert.equal(await migrateLegacyPreviewData(legacy, preview, 'dce-harness'), false)
  assert.equal(await readFile(join(legacySkills, 'SKILL.md'), 'utf8'), 'legacy skill')
})

test('legacy preview retries a Windows sharing violation while publishing the copied directory', {
  skip: process.platform !== 'win32',
}, async (t) => {
  const root = makeDesktopPilotTemp('dce-preview-rename-retry-')
  t.after(() => rm(root, { recursive: true, force: true }))
  const legacy = join(root, 'legacy')
  const preview = join(root, 'preview')
  const session = join(legacy, 'dce-harness-preview-data', 'sessions', 'chat.log')
  const target = join(preview, 'local-data')
  await mkdir(join(legacy, 'dce-harness-preview-data', 'sessions'), { recursive: true })
  await mkdir(preview)
  await writeFile(session, 'legacy session')

  const rename = fs.rename
  let attempts = 0
  const mockedRename = t.mock.method(fs, 'rename', async (from, to) => {
    if (to === target && ++attempts <= 2) {
      assert.equal(await readFile(session, 'utf8'), 'legacy session')
      await assert.rejects(readFile(join(preview, '.legacy-preview-copied')), { code: 'ENOENT' })
      throw Object.assign(new Error('sharing violation'), { code: 'EPERM' })
    }
    await rename(from, to)
  })
  syncBuiltinESMExports()
  try {
    assert.equal(await migrateLegacyPreviewData(legacy, preview, 'dce-harness'), true)
    assert.equal(attempts, 3)
    assert.equal(await readFile(join(target, 'profile', 'sessions', 'chat.log'), 'utf8'), 'legacy session')
    assert.equal(await readFile(join(preview, '.legacy-preview-copied'), 'utf8'), '1\n')
  } finally {
    mockedRename.mock.restore()
    syncBuiltinESMExports()
  }
})
