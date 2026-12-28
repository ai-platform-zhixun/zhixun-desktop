import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { verifyPreviewPeople } from '../../../apps/desktop/scripts/preview-hr.ts'

void test('P15 default desktop checks only the active data pair and stays usable during an HR rebuild', async () => {
  const project = mkdtempSync(join(tmpdir(), 'hr preview '))
  try {
    const data = join(project, 'data')
    const settings = { ZHIXUN_HR_PREVIEW_PROJECT: project, ZHIXUN_HR_DATA_DIR: data, ZHIXUN_HR_PREVIEW_FALLBACK: '0' }
    mkdirSync(join(data, 'engine'), { recursive: true })
    writeFileSync(join(data, 'engine', 'hr-data.duckdb'), 'fixture')
    await assert.rejects(verifyPreviewPeople(settings), /hr-profile.duckdb/)
    writeFileSync(join(data, 'engine', 'hr-profile.duckdb'), 'fixture')
    assert.equal(await verifyPreviewPeople(settings), true)
    await assert.rejects(verifyPreviewPeople({ ...settings, ZHIXUN_HR_DATA_DIR: join(data, 'monthly') }), /数据目录/)
    await assert.rejects(verifyPreviewPeople({ ...settings, ZHIXUN_HR_PREVIEW_FALLBACK: '1' }), /数据目录/)
    // Simulate a pending source upgrade. The accepted desktop remains usable without build pins.
    writeFileSync(join(project, 'package.json'), JSON.stringify({ name: 'zx-hr-profile', version: '9.0.0' }))
    assert.equal(await verifyPreviewPeople(settings), true)
    assert.equal(await verifyPreviewPeople({}), false)
    writeFileSync(join(data, 'engine', 'hr-data.duckdb'), '')
    await assert.rejects(verifyPreviewPeople(settings), /hr-data.duckdb/)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})
