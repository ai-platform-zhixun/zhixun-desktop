import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { verifyPreviewPeople } from '../../../apps/desktop/scripts/preview-hr.ts'

void test('P15 default desktop checks the active data pair and installed HR before reset or launch', async () => {
  const project = mkdtempSync(join(tmpdir(), 'hr preview '))
  try {
    const data = join(project, 'data')
    const settings = { ZHIXUN_HR_PREVIEW_PROJECT: project, ZHIXUN_HR_DATA_DIR: data, ZHIXUN_HR_PREVIEW_FALLBACK: '0' }
    const version = '1.0.55'
    const archive = (installed = version, code = 'verified') => ({
      readJson: async () => ({ name: 'zx-hr-profile', version: installed }),
      readFile: async () => Buffer.from(code),
    })
    const file = join(project, 'pins.json')
    const files = { 'dist/client.js': createHash('sha256').update('verified').digest('hex') }
    writeFileSync(file, JSON.stringify({ basic: { version, files } }))
    writeFileSync(join(project, 'package.json'), JSON.stringify({ name: 'zx-hr-profile', version }))
    mkdirSync(join(data, 'engine'), { recursive: true })
    writeFileSync(join(data, 'engine', 'hr-data.duckdb'), 'fixture')
    await assert.rejects(verifyPreviewPeople(settings, archive(), file), /hr-profile.duckdb/)
    writeFileSync(join(data, 'engine', 'hr-profile.duckdb'), 'fixture')
    assert.equal(await verifyPreviewPeople(settings, archive(), file), version)
    await assert.rejects(verifyPreviewPeople({ ...settings, ZHIXUN_HR_DATA_DIR: join(data, 'monthly') }, archive(), file), /数据目录/)
    await assert.rejects(verifyPreviewPeople({ ...settings, ZHIXUN_HR_PREVIEW_FALLBACK: '1' }, archive(), file), /数据目录/)
    await assert.rejects(verifyPreviewPeople(settings, archive('1.0.53'), file), /版本/)
    await assert.rejects(verifyPreviewPeople(settings, archive(version, 'stale'), file), /摘要/)
    writeFileSync(join(project, 'package.json'), JSON.stringify({ name: 'zx-hr-profile', version: '1.0.56' }))
    await assert.rejects(verifyPreviewPeople(settings, archive(), file), /版本/)
    assert.equal(await verifyPreviewPeople({}, archive(), file), undefined)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})
