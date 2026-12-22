/** Public deployment settings packaged with signed enterprise Desktop releases. */
import { createHash, createPublicKey } from 'node:crypto'
import { isIP } from 'node:net'
import { identifier, record, requireVersion } from './protocol/validation.ts'

/** Installed resource name, resolved relative to the application's resources directory. */
export const marketDeploymentFileName = 'enterprise-market.json'

/** Versioned, public settings shared by the packager and Desktop. */
export interface MarketDeployment {
  readonly schemaVersion: 1
  readonly origin: string
  readonly organizationId: string
  readonly publicKey: string
}

/**
 * Serialize the public configuration for the installer and its manifest digest.
 * @param deployment Validated public configuration.
 * @returns Exact installed file text.
 */
export function serializeMarketDeployment(deployment: MarketDeployment): string {
  return JSON.stringify(deployment, null, 2) + '\n'
}

/**
 * Identify the exact resource bytes accepted by the packaged application manifest.
 * @param content Installed or staged JSON.
 * @returns Lowercase SHA-256 digest.
 */
export function marketDeploymentDigest(content: string | Buffer): string {
  return createHash('sha256').update(content).digest('hex')
}

/**
 * Parse a complete market endpoint without credentials, a path, or a query.
 * @param value Candidate origin.
 * @param allowDevelopment Permit HTTP on the local development loopback.
 * @returns Normalized origin.
 */
export function parseMarketOrigin(value: unknown, allowDevelopment: boolean): string {
  if (typeof value !== 'string') throw new Error('Enterprise market address is required.')
  let url: URL
  try { url = new URL(value) }
  catch { throw new Error('Enterprise market address must be a valid URL.') }
  const development = allowDevelopment && url.protocol === 'http:' && url.hostname === '127.0.0.1'
  if ((!development && url.protocol !== 'https:') || url.username || url.password
    || url.pathname !== '/' || url.search || url.hash || url.port === '0') {
    throw new Error('Enterprise market address must be an HTTPS origin. Local development also accepts HTTP on 127.0.0.1.')
  }
  if (!allowDevelopment && isIP(url.hostname.replace(/^\[|\]$/gu, '')) === 0) {
    throw new Error('Packaged enterprise market address must use a fixed IP address.')
  }
  return url.origin
}

/**
 * Load only a public Ed25519 key, keeping private signing material on the server.
 * @param value Candidate PEM text.
 * @returns Parsed verification key.
 */
export function parseMarketPublicKey(value: unknown) {
  if (typeof value !== 'string' || !/^-----BEGIN PUBLIC KEY-----\r?\n[A-Za-z0-9+/=\r\n]+-----END PUBLIC KEY-----\s*$/u.test(value)) {
    throw new Error('Enterprise market requires an Ed25519 public key PEM.')
  }
  const key = createPublicKey(value)
  if (key.asymmetricKeyType !== 'ed25519') throw new Error('Enterprise market requires an Ed25519 public key.')
  return key
}

/**
 * Validate the packaged public configuration before using it for policy or catalog requests.
 * @param input Parsed JSON or build-time settings.
 * @returns Canonical public deployment configuration.
 */
export function parseMarketDeployment(input: unknown): MarketDeployment {
  const row = record(input, '$.marketDeployment', ['schemaVersion', 'origin', 'organizationId', 'publicKey'])
  return {
    schemaVersion: requireVersion(row, '$.marketDeployment'),
    origin: parseMarketOrigin(row.origin, false),
    organizationId: identifier(row.organizationId, '$.marketDeployment.organizationId'),
    publicKey: parseMarketPublicKey(row.publicKey).export({ type: 'spki', format: 'pem' }).toString(),
  }
}

/**
 * Return whether a launch credential can be sent as an employee bearer token.
 * @param value Supplied employee credential.
 * @returns Whether the value can be used as a bearer token.
 */
export function isMarketEmployeeToken(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 4_096 && /^[A-Za-z0-9._~+/-]+=*$/u.test(value)
}
