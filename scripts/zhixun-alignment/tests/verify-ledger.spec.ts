import { test } from 'node:test'
import assert from 'node:assert/strict'
import { check } from '../verify-ledger.ts'

const item = { id: 'A01', title: '启动', requirement: '仅员工可用', paths: ['apps/a'],
  category: '员工使用', disposition: 'config', targetOwner: '桌面', verification: '验证错误凭据后仍可以重试', status: '未验收' }
test('fails closed on omitted or invented source, duplicate IDs, unknown categories and vague shared cases', () => {
  const verify = (rows: typeof item[]) => check(rows, ['apps/a'], new Set(['apps/a']))
  verify([item])
  for (const patch of [{disposition: ''}, {category: 'other'}, {paths: ['unknown']},
    {disposition: 'shared-plugin', verification: '界面改动'}, {disposition: 'shared-patch', verification: 'check'}]) {
    assert.throws(() => verify([{...item, ...patch}]))
  }
  assert.throws(() => verify([item, item]))
  assert.throws(() => verify([]))
})
