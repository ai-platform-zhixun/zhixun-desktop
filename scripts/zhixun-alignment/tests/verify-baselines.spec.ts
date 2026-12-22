import assert from 'node:assert/strict'
import { test } from 'node:test'
import baseline from '../../../docs/zhixun-alignment/baselines.json' with { type: 'json' }
import { validateRecord } from '../verify-baselines.ts'

test('accepts the current reference without claiming a frozen desktop snapshot', () => {
  assert.doesNotThrow(() => validateRecord(baseline))
})

test('rejects missing records and truncated commits', () => {
  assert.throws(() => validateRecord({ ...baseline, web: undefined }), /web/)
  assert.throws(() => validateRecord({ ...baseline, web: { ...baseline.web, commit: 'c9d271c' } }), /commit/)
})

test('identical source on a different branch does not select that branch', () => {
  assert.throws(() => validateRecord({ ...baseline, web: { ...baseline.web, branch: 'main' } }), /branch/)
})

test('compares the target DSH with Web, allowing an older current desktop', () => {
  const desktop = { ...baseline.desktop, targetDsh: '0.2.2-rc.5' }
  assert.throws(() => validateRecord({ ...baseline, desktop }), /targetDsh/)
})
