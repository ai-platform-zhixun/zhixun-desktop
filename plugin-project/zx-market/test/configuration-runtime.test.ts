import assert from 'node:assert/strict'
import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { ConfigurationRuntime } from '../src/configuration-runtime.ts'
import type { ConfigurationSelection, DesiredState } from '../../../../zhixun-server/packages/protocol/src/configuration.ts'

test('a configured change needs confirmation, skips successful changes on retry, and records completion only after all changes succeed', async () => {
  const root = resolve(import.meta.dirname, '../../../apps/desktop/.desktop-build/test-temp')
  await mkdir(root, { recursive: true })
  const parent = await realpath(root)
  const directory = await mkdtemp(join(parent, 'ordinary-configuration-'))
  const changes: ConfigurationSelection[] = ['reports', 'analysis'].map(id => ({ kind: 'skill', id, action: 'install', version: '1.0.0', name: id, sha256: 'b'.repeat(64) }))
  const desired: DesiredState = { schemaVersion: 1, organizationId: 'office', credentialHash: 'd'.repeat(64), revision: 1,
    fingerprint: 'a'.repeat(64), profiles: [{ id: 'department', name: 'Department' }], changes }
  const installed = new Set<string>()
  const calls: string[] = []
  let fails = true
  const runtime = new ConfigurationRuntime(directory, 'terminal', {
    fetch: async () => desired,
    diff: async change => ({ operation: installed.has(change.id) ? 'none' : 'install', currentVersion: installed.has(change.id) ? change.version : null }),
    apply: async change => {
      calls.push(change.id)
      if (change.id === 'analysis' && fails) throw new Error('failed operation')
      installed.add(change.id)
    },
    report: async receipt => { calls.push(receipt.status); return true },
  })
  try {
    const preview = await runtime.preview()
    assert.deepEqual(calls, [])
    assert.equal((await runtime.confirm(preview.confirmation, 'decline')).status, 'declined')
    assert.equal(installed.size, 0)
    assert.equal((await runtime.confirm(preview.confirmation, 'apply')).status, 'failed')
    await assert.rejects(runtime.confirm(preview.confirmation, 'apply'), /changed/u)
    assert.equal((await runtime.preview()).lastAppliedRevision, 0)
    fails = false
    const retry = await runtime.preview()
    assert.equal((await runtime.confirm(retry.confirmation, 'apply')).status, 'applied')
    assert.equal((await runtime.preview()).lastAppliedRevision, 1)
    assert.deepEqual(calls, ['declined', 'reports', 'analysis', 'failed', 'analysis', 'applied'])
  } finally {
    const target = await realpath(directory)
    assert.equal(dirname(target), parent)
    await rm(target, { recursive: true })
  }
})
