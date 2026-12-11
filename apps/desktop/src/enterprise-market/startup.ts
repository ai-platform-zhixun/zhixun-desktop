/** Resolve the installed market configuration without delaying workspace startup on network access. */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isMarketEmployeeToken, marketDeploymentDigest, marketDeploymentFileName, parseMarketDeployment, parseMarketOrigin } from './deployment.ts'
import { openEnterpriseMarket, type EnterpriseMarket } from './sync.ts'

interface MarketStartupOptions {
  resources: string
  deploymentDigest?: unknown
  directory: string
  environment: NodeJS.ProcessEnv
  fetchResponse?: typeof fetch
  onError?: (error: unknown) => void
}

interface MarketStartup {
  readonly synchronizer?: EnterpriseMarket
  readonly hostEnvironment: NodeJS.ProcessEnv
}

const disabledMarketEnvironment = {
  ZHIXUN_MARKET_URL: undefined,
  ZHIXUN_MARKET_TOKEN: undefined,
  ZHIXUN_MARKET_ORGANIZATION_ID: undefined,
  ZHIXUN_MARKET_PUBLIC_KEY_FILE: undefined,
  ZHIXUN_MARKET_PUBLIC_KEY_PEM: undefined,
  ZHIXUN_MARKET_STARTUP_ERROR: undefined,
}

async function readDeployment(resources: string, digest: unknown) {
  if (digest === undefined) return undefined
  const raw = await readFile(join(resources, marketDeploymentFileName))
  if (typeof digest !== 'string' || marketDeploymentDigest(raw) !== digest) {
    throw new Error('Enterprise market configuration does not match the installed package.')
  }
  return parseMarketDeployment(JSON.parse(raw.toString('utf8')))
}

/** Resolve the same trusted origin for employee sign-in and market policy requests. */
export async function resolveDesktopMarketOrigin(resources: string, digest: unknown, origin: string | undefined): Promise<string | undefined> {
  const deployment = await readDeployment(resources, digest)
  if (!deployment && origin === undefined) return undefined
  return parseMarketOrigin(deployment?.origin ?? origin, deployment === undefined)
}

/**
 * Resolve one authoritative endpoint for Desktop and Host. An invalid deployment disables managed resources.
 * @param options Bundle resources, launch credentials, and Desktop state location.
 * @returns Market synchronization and the scoped Host environment, with market-only errors contained.
 */
export async function prepareDesktopMarket(options: MarketStartupOptions): Promise<MarketStartup> {
  const { environment, directory, resources, deploymentDigest, fetchResponse, onError } = options
  const token = environment.ZHIXUN_MARKET_TOKEN
  try {
    const deployment = await readDeployment(resources, deploymentDigest)
    const rawOrigin = deployment?.origin ?? environment.ZHIXUN_MARKET_URL
    const organization = deployment?.organizationId ?? environment.ZHIXUN_MARKET_ORGANIZATION_ID
    const keyFile = deployment === undefined ? environment.ZHIXUN_MARKET_PUBLIC_KEY_FILE : undefined
    if (rawOrigin === undefined && token === undefined && organization === undefined && keyFile === undefined) {
      return { hostEnvironment: disabledMarketEnvironment }
    }
    const origin = parseMarketOrigin(rawOrigin, deployment === undefined)
    if (!isMarketEmployeeToken(token)) {
      return { hostEnvironment: { ...disabledMarketEnvironment, ZHIXUN_MARKET_STARTUP_ERROR: 'credential' } }
    }
    const hostEnvironment = {
      ...disabledMarketEnvironment,
      ZHIXUN_MARKET_URL: origin,
      ZHIXUN_MARKET_TOKEN: token,
      ZHIXUN_MARKET_ORGANIZATION_ID: organization,
      ZHIXUN_MARKET_PUBLIC_KEY_FILE: keyFile,
      ZHIXUN_MARKET_PUBLIC_KEY_PEM: deployment?.publicKey,
    }
    const synchronizer = await openEnterpriseMarket(hostEnvironment, directory, fetchResponse, deployment?.publicKey)
    return { hostEnvironment, ...(synchronizer === undefined ? {} : { synchronizer }) }
  } catch (error) {
    onError?.(error)
    return { hostEnvironment: { ...disabledMarketEnvironment, ZHIXUN_MARKET_STARTUP_ERROR: 'configuration' } }
  }
}
