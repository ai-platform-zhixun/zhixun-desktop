import assert from 'node:assert/strict'
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { verifyResourceUpgradePolicy, type ResourceUpgradeReceipt, type ResourceUpgradeTarget } from '../src/resource-upgrade-policy.ts'
import { ResourceUpgradeRuntime } from '../src/resource-upgrade-runtime.ts'

const { privateKey, publicKey } = generateKeyPairSync('ed25519')
const organizationId = 'test-organization'
const credentialHash = createHash('sha256').update('employee-test-token').digest('hex')
const required = { kind: 'skill', id: 'managed-skill', version: '2.0.0', sha256: 'f'.repeat(64), mode: 'required' } as const
const optional = { ...required, id: 'optional-skill', mode: 'optional' } as const

function signed(sequence: number, targets: ResourceUpgradeTarget[] = [required, optional]) {
  const payload = { schemaVersion: 1, organizationId, credentialHash, sequence, targets }
  const digest = createHash('sha256').update(JSON.stringify(payload)).digest('hex')
  const value = sign(null, Buffer.from(`zhixun.resource-upgrades.v1:${digest}`), privateKey).toString('base64')
  return { payload, signature: { algorithm: 'ed25519', value } }
}

function verify(value: unknown) {
  return verifyResourceUpgradePolicy(value, { publicKey, organizationId, credentialHash })
}

test('the signed resource upgrade feed binds every decision to its credential and contents', () => {
  const envelope = signed(7)
  assert.equal(verify(envelope).payload.sequence, 7)
  assert.throws(() => verify({ ...envelope, payload: { ...envelope.payload, sequence: 8 } }), /signature/)
  assert.throws(() => verifyResourceUpgradePolicy(envelope, { publicKey, organizationId, credentialHash: 'a'.repeat(64) }), /credential/)
})

test('required policy survives server rollback and a failed receipt retries across restart', async t => {
  const base = await realpath(tmpdir())
  const directory = await mkdtemp(join(base, 'zhixun-resource-upgrades-'))
  t.after(async () => {
    const resolved = await realpath(directory)
    assert.equal(dirname(resolved), base)
    await rm(resolved, { recursive: true })
  })
  let remote = signed(7)
  let applications = 0
  let online = false
  const receipts: ResourceUpgradeReceipt[] = []
  const callbacks = {
    fetch: async () => verify(remote), verify,
    apply: async (target: ResourceUpgradeTarget) => {
      assert.deepEqual(target, required)
      if (++applications === 1) throw new Error('replacement unavailable')
      return 'applied' as const
    },
    report: async (receipt: ResourceUpgradeReceipt) => {
      receipts.push(receipt)
      if (!online) throw new Error('receipt unavailable')
      return true
    },
  }
  const initial = new ResourceUpgradeRuntime(directory, credentialHash, 'test-instance', callbacks)
  await initial.sync()
  assert.equal(initial.target('skill', required.id)?.version, '2.0.0')
  assert.deepEqual(receipts.map(item => item.status), ['failed'])
  await initial.close()

  online = true
  remote = signed(6)
  const restarted = new ResourceUpgradeRuntime(directory, credentialHash, 'test-instance', callbacks)
  await restarted.sync()
  await restarted.close()
  assert.equal(restarted.target('skill', required.id)?.version, '2.0.0')
  assert.equal(applications, 2)
  assert.deepEqual(receipts.map(item => [item.sequence, item.status]), [[7, 'failed'], [7, 'failed'], [7, 'applied']])
})

test('accepts a newly signed audience at the same sequence and refetches an unreadable cache', async t => {
  const base = await realpath(tmpdir())
  const directory = await mkdtemp(join(base, 'zhixun-resource-audience-'))
  t.after(async () => {
    const resolved = await realpath(directory)
    assert.equal(dirname(resolved), base)
    await rm(resolved, { recursive: true })
  })
  await writeFile(join(directory, `resource-upgrades-${credentialHash}.json`), '{ invalid JSON')
  let remote = signed(8)
  const observed: string[] = []
  const runtime = new ResourceUpgradeRuntime(directory, credentialHash, 'test-instance', {
    fetch: async () => verify(remote), verify,
    apply: async (target: ResourceUpgradeTarget) => { observed.push(target.id); return 'absent' },
    report: async () => true,
  })
  await runtime.sync()
  assert.deepEqual(observed, [required.id])
  remote = signed(8, [optional])
  await runtime.sync()
  assert.equal(runtime.target(required.kind, required.id), undefined)
  assert.deepEqual(observed, [required.id])
  await runtime.close()
})

test('an unrelated policy change rebases an undelivered result for an unchanged target', async t => {
  const base = await realpath(tmpdir())
  const directory = await mkdtemp(join(base, 'zhixun-resource-receipts-'))
  t.after(async () => {
    const resolved = await realpath(directory)
    assert.equal(dirname(resolved), base)
    await rm(resolved, { recursive: true })
  })
  let remote = signed(3)
  let online = false
  const accepted: ResourceUpgradeReceipt[] = []
  const runtime = new ResourceUpgradeRuntime(directory, credentialHash, 'test-instance', {
    fetch: async () => verify(remote), verify,
    apply: async () => online ? 'current' : 'applied',
    report: async receipt => {
      if (!online) throw new Error('receipt unavailable')
      accepted.push(receipt)
      return true
    },
  })
  await runtime.sync()
  assert.equal(accepted.length, 0)
  online = true
  remote = signed(4, [required])
  await runtime.sync()
  assert.deepEqual(accepted.map(item => [item.sequence, item.id, item.status]), [[4, required.id, 'applied']])
  await runtime.close()
})
