/** Signed runtime authorization bound to an authenticated employee and one Desktop launch. */
import { createHash, sign, verify, type KeyObject } from 'node:crypto'
import { identifier, integer, invalid, list, ProtocolError, record, requireVersion, text } from './validation.ts'
import { parseReleaseVersion } from './protocol.ts'

/** Maximum production lifetime of a runtime authorization. */
export const MARKET_RUNTIME_LEASE_MS = 24 * 60 * 60 * 1_000
export const runtimeLeaseRequestHeader = 'x-zhixun-runtime-lease-request'
export const runtimeLeaseCapabilityHeader = 'x-zhixun-runtime-lease-capable'

export interface RuntimeLeaseChallenge { sessionId: string; nonce: string; uptimeMs: number }
export interface RuntimeLease extends RuntimeLeaseChallenge {
  schemaVersion: 1
  organizationId: string
  instanceId: string
  audienceBinding: string
  sequence: number
  issuedAt: number
  expiresAt: number
  grants: { pluginId: string; version: string }[]
}

interface Trust { publicKey: KeyObject; organizationId: string; token: string; instanceId: string; sessionId: string }

function challengeFields(row: Record<string, unknown>, path: string): RuntimeLeaseChallenge {
  return { sessionId: identifier(row.sessionId, `${path}.sessionId`), nonce: identifier(row.nonce, `${path}.nonce`),
    uptimeMs: integer(row.uptimeMs, `${path}.uptimeMs`, 0) }
}

function binding(token: string): string {
  const credential = text(token, '$.token', /^[A-Za-z0-9._~+/-]+=*$/u, 4_096)
  return createHash('sha256').update('zhixun-market:runtime-lease-audience:v1\0').update(credential).digest('hex')
}

function parseRuntimeLease(input: unknown): RuntimeLease {
  const row = record(input, '$.payload', ['schemaVersion', 'organizationId', 'instanceId', 'audienceBinding', 'sequence',
    'issuedAt', 'expiresAt', 'sessionId', 'nonce', 'uptimeMs', 'grants'])
  const issuedAt = integer(row.issuedAt, '$.payload.issuedAt', 0)
  const expiresAt = integer(row.expiresAt, '$.payload.expiresAt', 0)
  if (expiresAt <= issuedAt || expiresAt - issuedAt > MARKET_RUNTIME_LEASE_MS) invalid('$.payload.expiresAt', 'invalid runtime lease lifetime')
  return { schemaVersion: requireVersion(row, '$.payload'), organizationId: identifier(row.organizationId, '$.payload.organizationId'),
    instanceId: identifier(row.instanceId, '$.payload.instanceId'), audienceBinding: text(row.audienceBinding, '$.payload.audienceBinding', /^[a-f0-9]{64}$/u, 64),
    sequence: integer(row.sequence, '$.payload.sequence', 0), issuedAt, expiresAt, ...challengeFields(row, '$.payload'),
    grants: list(row.grants, '$.payload.grants', (value, path) => {
      const release = record(value, path, ['pluginId', 'version'])
      return { pluginId: identifier(release.pluginId, `${path}.pluginId`), version: parseReleaseVersion(release.version, `${path}.version`) }
    }) }
}

function signedBytes(payload: RuntimeLease): Buffer {
  return Buffer.from('zhixun-market:runtime-lease:v1\0' + JSON.stringify(payload), 'utf8')
}

/** Encode a small challenge or signed response as a single HTTP header value. */
export function encodeRuntimeLeaseHeader(value: object): string {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url')
}

/** Decode the header before applying the challenge or signature validation. */
export function decodeRuntimeLeaseHeader(header: unknown): unknown {
  const value = text(header, '$.runtimeLeaseHeader', /^[A-Za-z0-9_-]+$/u, 2_048)
  try { return JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) }
  catch (error) {
    if (!(error instanceof SyntaxError)) throw error
    return invalid('$.runtimeLeaseHeader', 'expected encoded runtime lease JSON')
  }
}

/** Parse the one-time challenge supplied on a policy heartbeat. */
export function parseRuntimeLeaseChallenge(header: unknown): RuntimeLeaseChallenge {
  return challengeFields(record(decodeRuntimeLeaseHeader(header), '$.challenge', ['sessionId', 'nonce', 'uptimeMs']), '$.challenge')
}

/** Issue authorization for an authenticated employee, using the current emergency policy sequence. */
export function signRuntimeLease(input: Omit<RuntimeLease, 'schemaVersion' | 'audienceBinding'> & { token: string }, privateKey: KeyObject) {
  if (privateKey.type !== 'private' || privateKey.asymmetricKeyType !== 'ed25519') throw new ProtocolError('invalid-key', '$', 'expected an Ed25519 private key')
  const { token, ...claims } = input
  const payload = parseRuntimeLease({ schemaVersion: 1, ...claims, audienceBinding: binding(token) })
  return { payload, signature: sign(null, signedBytes(payload), privateKey).toString('base64') }
}

/** Verify the pinned deployment signature and the authorization's local recipient and launch. */
export function verifyRuntimeLease(input: unknown, trust: Trust): RuntimeLease {
  if (trust.publicKey.type !== 'public' || trust.publicKey.asymmetricKeyType !== 'ed25519') throw new ProtocolError('invalid-key', '$', 'expected an Ed25519 public key')
  const row = record(input, '$', ['payload', 'signature'])
  const payload = parseRuntimeLease(row.payload)
  const encoded = text(row.signature, '$.signature', /^[A-Za-z0-9+/]{86}==$/u, 88)
  const signature = Buffer.from(encoded, 'base64')
  if (signature.toString('base64') !== encoded || !verify(null, signedBytes(payload), trust.publicKey, signature)) {
    throw new ProtocolError('invalid-signature', '$.signature', 'runtime lease signature did not verify')
  }
  if (payload.organizationId !== trust.organizationId || payload.instanceId !== trust.instanceId
    || payload.sessionId !== trust.sessionId || payload.audienceBinding !== binding(trust.token)) {
    return invalid('$.payload', 'runtime lease binding does not match this employee and Desktop launch')
  }
  return payload
}

/** Use the earliest deadline from server UTC and local monotonic uptime. */
export function runtimeLeaseRemaining(lease: RuntimeLease, now: number, uptime: number): number {
  if (uptime < lease.uptimeMs) return 0
  return Math.max(0, Math.min(lease.expiresAt - now, lease.expiresAt - lease.issuedAt - (uptime - lease.uptimeMs)))
}
