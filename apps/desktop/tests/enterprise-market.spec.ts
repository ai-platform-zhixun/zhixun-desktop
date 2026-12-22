import { generateKeyPairSync } from 'node:crypto'
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { expect, it, onTestFinished, vi } from 'vitest'
import { openEnterpriseMarket, type MarketPolicyApplication, type MarketPolicyHost } from '../src/enterprise-market/sync.ts'
import { marketRoutes } from '../src/enterprise-market/protocol/protocol.ts'
import { signEmergencyPolicy } from '../src/enterprise-market/protocol/signing.ts'
import { parseRuntimeLeaseChallenge, runtimeLeaseRequestHeader, signRuntimeLease } from '../src/enterprise-market/protocol/runtime-lease.ts'

async function fixture() {
  const root = await realpath(tmpdir())
  const directory = await mkdtemp(join(root, 'desktop-market-test-'))
  onTestFinished(async () => {
    const resolved = await realpath(directory)
    if (dirname(resolved) === root) await rm(resolved, { recursive: true })
  })
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const keyFile = join(directory, 'market-public.pem')
  await writeFile(keyFile, publicKey.export({ format: 'pem', type: 'spki' }))
  const opts = { ZHIXUN_MARKET_URL: 'http://127.0.0.1:4318', ZHIXUN_MARKET_TOKEN: 'fixture-employee',
    ZHIXUN_MARKET_PUBLIC_KEY_FILE: keyFile, ZHIXUN_MARKET_ORGANIZATION_ID: 'fixture' }
  const targets = [{ pluginId: 'reports', version: '1.0.0' }]
  let policy = signEmergencyPolicy({ schemaVersion: 1, organizationId: 'fixture', sequence: 4,
    issuedAt: '2026-12-08T01:00:00.000Z', blocked: [{ scope: 'plugin', pluginId: 'reports' }] }, privateKey)
  let offeredSequence = 4
  const receipts: unknown[] = []
  const ids: Array<string | null> = []
  const applied: Array<string | null> = []
  const versions: Array<[string | null, string | null]> = []
  const inventories: unknown[] = []
  const request: typeof fetch = async (url, init) => {
    const path = new URL(String(url)).pathname
    if (path === marketRoutes.policyVersion) {
      const headers = new Headers(init?.headers)
      ids.push(headers.get('x-zhixun-instance-id'))
      applied.push(headers.get('x-zhixun-applied-policy-sequence'))
      versions.push([headers.get('x-zhixun-client-version'), headers.get('x-zhixun-runtime-version')])
      const inventory = headers.get('x-zhixun-bundled-plugins')
      if (inventory !== null) inventories.push(JSON.parse(Buffer.from(inventory, 'base64url').toString('utf8')))
      return Response.json({ schemaVersion: 1, sequence: offeredSequence }, { headers: { etag: `"fixture-${offeredSequence}"` } })
    }
    if (path === marketRoutes.emergencyPolicy) return Response.json(policy)
    if (path !== marketRoutes.withdrawalReceipts || typeof init?.body !== 'string') throw new Error(`Unexpected request ${path}`)
    receipts.push(JSON.parse(init.body))
    return new Response(null, { status: 204 })
  }
  return { directory, opts, receipts, ids, applied, versions, inventories, targets, request, policy, privateKey,
    advertise(sequence: number) { offeredSequence = sequence }, replacePolicy(value: typeof policy) { policy = value } }
}

it('persists a verified policy before restarting the Host and only acknowledges confirmed stops', async () => {
  const test = await fixture()
  const market = await openEnterpriseMarket(test.opts, test.directory, test.request)
  expect(market).toBeDefined()
  if (market === undefined) throw new Error('Expected configured market')
  const bundledPlugins = [{ packageName: '@michengai/dsh-skills-manager', version: '1.5.7+zx.22' }]
  market.setVersions({ clientVersion: '1.2.3', runtimeVersion: '0.2.2-rc.5', bundledPlugins })
  const apply = vi.fn<() => Promise<MarketPolicyApplication>>().mockResolvedValueOnce({ sequence: 4, stopped: false, targets: test.targets })
    .mockResolvedValueOnce({ sequence: 4, stopped: true, targets: test.targets })
  const restart = vi.fn(async () => {
    expect(JSON.parse(await readFile(market.policyFile, 'utf8'))).toEqual(test.policy)
    expect(test.receipts).toEqual([])
  })
  await market.refresh({ apply, restart })
  expect(restart).toHaveBeenCalledOnce()
  expect(test.receipts).toEqual([{ schemaVersion: 1, policySequence: 4, instanceId: test.ids[0], ...test.targets[0], status: 'deactivated' }])
  await market.refresh({ apply, restart })
  expect(test.receipts).toHaveLength(1)
  expect(test.applied).toEqual([null, '4'])
  expect(test.versions).toEqual([['1.2.3', '0.2.2-rc.5'], ['1.2.3', '0.2.2-rc.5']])
  expect(test.inventories).toEqual([bundledPlugins, bundledPlugins])

  const reopened = await openEnterpriseMarket(test.opts, test.directory, test.request)
  expect(reopened?.policyFile).toBe(market.policyFile)
  await reopened?.refresh({ apply: async () => ({ sequence: 4, stopped: true, targets: test.targets }), restart })
  expect(new Set(test.ids).size).toBe(1)
})

it('checks the local lease deadline before waiting for an unavailable market', async () => {
  const setup = await fixture()
  const issuedAt = Date.now()
  const duration = 120_000
  const calls: string[] = []
  let connected = true
  const request: typeof fetch = async (url, init) => {
    if (new URL(String(url)).pathname !== marketRoutes.policyVersion) return setup.request(url, init)
    calls.push('request')
    if (!connected) return new Response(null, { status: 503 })
    const headers = new Headers(init?.headers)
    const challenge = parseRuntimeLeaseChallenge(headers.get(runtimeLeaseRequestHeader))
    const instanceId = headers.get('x-zhixun-instance-id')
    if (!instanceId) throw new Error('no instance ID')
    const lease = signRuntimeLease({ ...challenge, instanceId, sequence: 4, organizationId: 'fixture', token: 'fixture-employee',
      issuedAt, expiresAt: issuedAt + duration, grants: [] }, setup.privateKey)
    return Response.json({ schemaVersion: 1, sequence: 4, runtimeLease: lease })
  }
  const market = await openEnterpriseMarket(setup.opts, setup.directory, request)
  if (!market) throw new Error('Expected configured market')
  onTestFinished(() => market.dispose())
  const apply = vi.fn<MarketPolicyHost['apply']>(async (mode) => {
    calls.push(mode)
    return { sequence: 4, stopped: mode !== 'lease-expired', targets: [{ pluginId: 'lease-only', version: '1.0.0' }] }
  })
  const restart = vi.fn<MarketPolicyHost['restart']>(async (force) => { calls.push(force ? 'terminate-job' : 'restart') })
  await market.refresh({ apply, restart })
  expect(calls).toEqual(['request', 'hot'])
  calls.length = 0
  connected = false
  const clock = vi.spyOn(Date, 'now').mockReturnValue(issuedAt + duration)
  try {
    await expect(market.refresh({ apply, restart })).rejects.toThrow(/503/u)
    expect(calls).toEqual(['lease-expired', 'terminate-job', 'restarted', 'request'])
    expect(setup.receipts).toEqual([])
  } finally { clock.mockRestore() }
})

it('retains the verified policy after receiving an inconsistent newer policy', async () => {
  const test = await fixture()
  const market = await openEnterpriseMarket(test.opts, test.directory, test.request)
  if (market === undefined) throw new Error('Expected configured market')
  const apply = vi.fn(async () => ({ sequence: 4, stopped: true, targets: test.targets }))
  const restart = vi.fn(async () => {})
  await market.refresh({ apply, restart })
  test.advertise(5)
  test.replacePolicy({ ...test.policy, payload: { ...test.policy.payload, sequence: 5, blocked: [] } })
  await expect(market.refresh({ apply, restart })).rejects.toThrow(/signature/)
  expect(apply).toHaveBeenCalledOnce()
  expect(JSON.parse(await readFile(market.policyFile, 'utf8'))).toEqual(test.policy)
  test.advertise(3)
  await expect(market.refresh({ apply, restart })).rejects.toThrow(/older emergency policy/)
})

it('reports failure if a blocked installed version cannot be confirmed stopped', async () => {
  const test = await fixture()
  const market = await openEnterpriseMarket(test.opts, test.directory, test.request)
  if (market === undefined) throw new Error('Expected configured market')
  const apply = vi.fn<() => Promise<MarketPolicyApplication>>().mockResolvedValueOnce({ sequence: 4, stopped: false, targets: test.targets })
    .mockResolvedValueOnce({ sequence: 4, stopped: true, targets: test.targets })
  const restart = vi.fn(async () => { throw new Error('Host exit timed out') })
  await market.refresh({ apply, restart })
  expect(test.receipts).toMatchObject([{ status: 'failed', failureCode: 'host-isolation-unconfirmed' }])
  await market.refresh({ apply, restart })
  expect(test.receipts).toMatchObject([{ status: 'failed' }, { status: 'deactivated' }])
  expect(test.applied).toEqual([null, null])
})
