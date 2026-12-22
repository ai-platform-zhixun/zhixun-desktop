import { generateKeyPairSync } from 'node:crypto'
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { expect, it, onTestFinished } from 'vitest'
import { marketDeploymentDigest, marketDeploymentFileName, serializeMarketDeployment } from '../src/enterprise-market/deployment.ts'
import { prepareDesktopMarket } from '../src/enterprise-market/startup.ts'
import { signEmergencyPolicy } from '../src/enterprise-market/protocol/signing.ts'
import { readEnterpriseMarketPackageSettings, writeEnterpriseMarketResource } from '../scripts/enterprise-market-deployment.mjs'
import { loadDesktopPackageEnvironment } from '../scripts/desktop-package-environment.mjs'

const origin = 'https://192.168.14.10:8443'
const deploymentKey = generateKeyPairSync('ed25519')
const publicKey = deploymentKey.publicKey.export({ type: 'spki', format: 'pem' }).toString()
const deployment = { schemaVersion: 1 as const, origin, organizationId: 'fixture-company', publicKey }
const deploymentText = serializeMarketDeployment(deployment)
const deploymentDigest = marketDeploymentDigest(deploymentText)

async function fixture() {
  const base = new URL('../.desktop-build/test-temp/', import.meta.url)
  await mkdir(base, { recursive: true })
  const root = await realpath(base)
  const directory = await mkdtemp(join(root, 'market-deployment-'))
  onTestFinished(async () => {
    const resolved = await realpath(directory)
    if (dirname(resolved) === root) await rm(resolved, { recursive: true })
  })
  return { directory, state: join(directory, 'local-data'), resource: join(directory, marketDeploymentFileName) }
}

it('packages the fixed address and public trust settings without shipping an employee credential', async () => {
  const { directory, resource } = await fixture()
  const keyFile = join(directory, 'public.pem')
  await writeFile(keyFile, publicKey)
  await writeFile(join(directory, '.env.windows'), [
    `ZHIXUN_MARKET_URL=${origin}`, `ZHIXUN_MARKET_ORGANIZATION_ID=${deployment.organizationId}`, 'ZHIXUN_MARKET_PUBLIC_KEY_FILE=public.pem',
  ].join('\n'))
  const settings = loadDesktopPackageEnvironment('win32', {
    ZHIXUN_MARKET_URL: 'https://other.example.test', ZHIXUN_MARKET_TOKEN: 'fixture-do-not-bundle',
  }, directory)
  const initial = readEnterpriseMarketPackageSettings(settings)
  await writeEnterpriseMarketResource(directory, initial)
  expect(JSON.parse(await readFile(resource, 'utf8'))).toEqual(deployment)
  const upgraded = readEnterpriseMarketPackageSettings({ ...settings, ZHIXUN_MARKET_URL: 'https://192.168.14.11:8443' })
  await writeEnterpriseMarketResource(directory, upgraded)
  expect(JSON.parse(await readFile(resource, 'utf8'))).toEqual({ ...deployment, origin: upgraded.origin })
  expect(() => readEnterpriseMarketPackageSettings({ ...settings, ZHIXUN_MARKET_URL: 'https://market.example.test' })).toThrow(/IP/u)
  expect(() => readEnterpriseMarketPackageSettings({ ...settings, ZHIXUN_MARKET_URL: 'http://192.168.14.10:8443' })).toThrow(/HTTPS/u)
})

it('uses the packaged endpoint for policy and Host reads even if the launch environment names another server', async () => {
  const { directory, state, resource } = await fixture()
  await writeFile(resource, deploymentText)
  const urls: string[] = []
  const fetchResponse: typeof fetch = async (url) => {
    urls.push(new URL(String(url)).origin)
    return new Response(null, { status: 503 })
  }
  const started = await prepareDesktopMarket({ resources: directory, deploymentDigest, directory: state,
    environment: { ZHIXUN_MARKET_URL: 'https://other.example.test', ZHIXUN_MARKET_TOKEN: 'fixture-employee',
      ZHIXUN_MARKET_ORGANIZATION_ID: 'other-org', ZHIXUN_MARKET_PUBLIC_KEY_FILE: 'other.pem' }, fetchResponse })
  expect(started.hostEnvironment).toMatchObject({ ZHIXUN_MARKET_URL: origin,
    ZHIXUN_MARKET_ORGANIZATION_ID: deployment.organizationId, ZHIXUN_MARKET_PUBLIC_KEY_PEM: publicKey })
  expect(started.hostEnvironment.ZHIXUN_MARKET_PUBLIC_KEY_FILE).toBeUndefined()
  expect(started.synchronizer).toBeDefined()
  if (!started.synchronizer) throw new Error('Expected enterprise policy synchronization')
  onTestFinished(() => started.synchronizer?.dispose())
  await expect(started.synchronizer.refresh({ apply: async () => { throw new Error('No accepted policy') },
    restart: async () => { throw new Error('No Host restart expected') } })).rejects.toThrow('503')
  expect(urls).toEqual([origin])
})

it('disables only the market when the required resource cannot be read or employee access has not been provisioned', async () => {
  const { directory, state, resource } = await fixture()
  const options = { resources: directory, deploymentDigest, directory: state,
    environment: { ZHIXUN_MARKET_URL: 'http://127.0.0.1:4318' }, onError: () => {} }
  const missing = await prepareDesktopMarket(options)
  expect(missing.synchronizer).toBeUndefined()
  expect(missing.hostEnvironment).toMatchObject({ ZHIXUN_MARKET_URL: undefined, ZHIXUN_MARKET_STARTUP_ERROR: 'configuration' })
  await writeFile(resource, deploymentText.replace('192.168.14.10', '192.168.14.11'))
  const modified = await prepareDesktopMarket({ ...options, environment: { ZHIXUN_MARKET_TOKEN: 'fixture-employee' } })
  expect(modified.hostEnvironment.ZHIXUN_MARKET_STARTUP_ERROR).toBe('configuration')
  await writeFile(resource, deploymentText)
  const unsignedIn = await prepareDesktopMarket(options)
  expect(unsignedIn.synchronizer).toBeUndefined()
  expect(unsignedIn.hostEnvironment).toMatchObject({ ZHIXUN_MARKET_URL: undefined, ZHIXUN_MARKET_STARTUP_ERROR: 'credential' })
})

it('retains the terminal identity and rollback floor when an upgrade changes only the market address', async () => {
  const { directory, state } = await fixture()
  await mkdir(state, { recursive: true })
  const saved = signEmergencyPolicy({ schemaVersion: 1, organizationId: deployment.organizationId, sequence: 7,
    issuedAt: '2026-12-09T00:00:00.000Z', blocked: [] }, deploymentKey.privateKey)
  const instance = 'installed-terminal'
  await writeFile(join(state, 'emergency-policy.json'), JSON.stringify(saved))
  await writeFile(join(state, 'instance-id'), instance)
  const upgraded = { ...deployment, origin: 'https://192.168.14.11:8443' }
  await writeEnterpriseMarketResource(directory, upgraded)
  const request: typeof fetch = async (url, init) => {
    expect(new URL(String(url)).origin).toBe(upgraded.origin)
    expect(new Headers(init?.headers).get('X-Zhixun-Instance-Id')).toBe(instance)
    return Response.json({ schemaVersion: 1, sequence: 6 })
  }
  const started = await prepareDesktopMarket({ resources: directory, directory: state,
    deploymentDigest: marketDeploymentDigest(serializeMarketDeployment(upgraded)),
    environment: { ZHIXUN_MARKET_TOKEN: 'fixture-employee' }, fetchResponse: request })
  const market = started.synchronizer
  if (!market) throw new Error('Expected renamed server to retain the accepted policy')
  onTestFinished(() => market.dispose())
  await expect(market.refresh({ apply: async () => { throw new Error('Untrusted policy update') },
    restart: async () => { throw new Error('No Host restart expected') } })).rejects.toThrow(/older emergency policy/u)
  expect(JSON.parse(await readFile(market.policyFile, 'utf8'))).toEqual(saved)
})

it('keeps local preview available and contains an invalid preview URL before Host startup', async () => {
  const { directory, state } = await fixture()
  const options = { resources: directory, directory: state, onError: () => {} }
  const preview = await prepareDesktopMarket({ ...options, environment: {
    ZHIXUN_MARKET_URL: 'http://127.0.0.1:4318', ZHIXUN_MARKET_TOKEN: 'fixture-employee',
  } })
  expect(preview.hostEnvironment.ZHIXUN_MARKET_URL).toBe('http://127.0.0.1:4318')
  const invalid = await prepareDesktopMarket({ ...options, environment: {
    ZHIXUN_MARKET_URL: 'invalid url', ZHIXUN_MARKET_TOKEN: 'fixture-employee',
  } })
  expect(invalid.hostEnvironment).toMatchObject({ ZHIXUN_MARKET_URL: undefined, ZHIXUN_MARKET_STARTUP_ERROR: 'configuration' })
})
