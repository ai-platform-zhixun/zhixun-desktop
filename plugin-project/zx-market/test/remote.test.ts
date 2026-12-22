import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { createMarketServer } from '../../../../zhixun-server/src/server.ts'
import {
  adminMarketRoutes, parseAdminUploadStatus, parseAuthorizationContext,
} from '../../../../zhixun-server/packages/protocol/src/index.ts'
import { createMarketProvider, RemoteProvider } from '../src/remote-provider.ts'
import { LocalProvider } from '../src/local-provider.ts'

const example = JSON.parse(readFileSync(new URL(
  '../../../../zhixun-server/packages/protocol/examples/admin-lifecycle.json', import.meta.url,
), 'utf8'))

test('the Host keeps local preview by default and rejects partial remote configuration', () => {
  assert.ok(createMarketProvider({}, '/unused', 'unused', '0.1.0') instanceof LocalProvider)
  assert.throws(() => createMarketProvider({ ZHIXUN_MARKET_URL: 'http://127.0.0.1:4318' }, '/unused', 'unused', '0.1.0'))
  assert.throws(() => new RemoteProvider('http://market.example.test', 'employee', '0.1.0'))
})

test('the Host adapter shows the employee catalog and reflects a withdrawal on the same Server', async t => {
  const base = await realpath(tmpdir())
  const directory = await mkdtemp(join(base, 'zx-market-remote-test-'))
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const identities = example.authorizationContexts.map(parseAuthorizationContext)
  const server = await createMarketServer({
    directory, organizationId: 'zhixun-test', privateKey, maximumArtifactBytes: 1024,
    authenticate: header => header === 'Bearer admin' ? identities[0] : header === 'Bearer employee' ? identities[1] : undefined,
  })
  t.after(async () => {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
    const resolved = await realpath(directory)
    assert.equal(dirname(resolved), base)
    await rm(resolved, { recursive: true })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const origin = `http://127.0.0.1:${address.port}`
  const post = (path: string, body: unknown) => fetch(origin + path, {
    method: 'POST', headers: { authorization: 'Bearer admin', 'content-type': 'application/json' }, body: JSON.stringify(body),
  })
  const registration = await post(adminMarketRoutes.uploads, example.uploadRequest)
  const { uploadId } = parseAdminUploadStatus(await registration.json())
  assert.equal((await fetch(origin + adminMarketRoutes.uploadArtifact(uploadId), {
    method: 'PUT', headers: { authorization: 'Bearer admin', 'content-type': 'application/octet-stream' },
    body: 'Zhixun protocol example\n',
  })).status, 200)
  assert.equal((await post(adminMarketRoutes.review(uploadId), example.reviewRequest)).status, 200)
  assert.equal((await post(adminMarketRoutes.publish(uploadId), example.publishRequest)).status, 200)
  const provider = new RemoteProvider(origin, 'employee', '0.1.0')
  const upgradePolicy = await provider.resourceUpgradePolicy(publicKey, 'zhixun-test', AbortSignal.timeout(10_000))
  assert.deepEqual(upgradePolicy?.payload, { schemaVersion: 1, organizationId: 'zhixun-test', credentialHash: provider.credentialHash,
    sequence: 0, targets: [] })
  await assert.rejects(provider.resourceUpgradePolicy(publicKey, 'other-organization', AbortSignal.timeout(10_000)), /organization/)
  const catalog = await provider.browse()
  assert.equal(catalog.version, '0.1.0')
  assert.deepEqual(catalog.resources.map(item => ({ id: item.id, version: item.version })), [{ id: 'report-helper', version: '1.0.0' }])
  assert.equal(Object.hasOwn(catalog.resources[0] ?? {}, 'artifact'), false)
  await assert.rejects(new RemoteProvider(origin, 'wrong-token', '0.1.0').browse())
  const release = await provider.approvedRelease('report-helper', '1.0.0')
  const approved = await provider.approval('report-helper', '1.0.0', publicKey, 'zhixun-test')
  assert.deepEqual(approved.release, release)
  assert.throws(() => new RemoteProvider(origin, 'different-token', '0.1.0').verifyApproval(approved.envelope, publicKey, 'zhixun-test'))
  assert.deepEqual(await provider.download(release), Buffer.from('Zhixun protocol example\n'))
  await assert.rejects(provider.download({ ...release, artifact: { ...release.artifact, sha256: '0'.repeat(64) } }), /SHA-256/)
  assert.equal((await post(adminMarketRoutes.withdrawals, example.withdrawalRequest)).status, 200)
  assert.deepEqual((await provider.browse()).resources, [])
  await assert.rejects(provider.approvedRelease('report-helper', '1.0.0'), /404/)
  await assert.rejects(provider.approval('report-helper', '1.0.0', publicKey, 'zhixun-test'), /404/)
  await assert.rejects(provider.download(release), /404/)
})
