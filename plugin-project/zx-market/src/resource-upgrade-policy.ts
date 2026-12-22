import { createHash, verify, type KeyObject } from 'node:crypto'
import { z } from 'zod'
import { parseReleaseVersion } from '../../../../zhixun-server/packages/protocol/src/protocol.ts'

export const resourceUpgradeRoutes = {
  policy: '/v1/market/resources/upgrade-policy',
  receipts: '/v1/market/resources/upgrade-policy/receipts',
} as const

const identifier = z.string().max(128).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u)
const kind = z.enum(['skill', 'mcp'])
const hash = z.string().regex(/^[a-f0-9]{64}$/u)
const sequence = z.int().nonnegative()
const version = z.string().transform((value, context) => {
  try { return parseReleaseVersion(value) }
  catch {
    context.addIssue({ code: 'custom', message: 'Invalid resource version' })
    return z.NEVER
  }
})
const targetSchema = z.strictObject({ kind, id: identifier, version, sha256: hash, mode: z.enum(['optional', 'required']) })
const envelopeSchema = z.strictObject({
  payload: z.strictObject({ schemaVersion: z.literal(1), organizationId: identifier, credentialHash: hash,
    sequence, targets: z.array(targetSchema).max(2_000) }),
  signature: z.strictObject({ algorithm: z.literal('ed25519'), value: z.string().regex(/^[A-Za-z0-9+/]{86}==$/u) }),
})
export const resourceUpgradeReceiptSchema = z.strictObject({ instanceId: identifier, sequence, kind, id: identifier, version,
  status: z.enum(['applied', 'failed']) })
export type ResourceUpgradeTarget = z.infer<typeof targetSchema>
export type ResourceUpgradeReceipt = z.infer<typeof resourceUpgradeReceiptSchema>
export type ResourceUpgradePolicy = z.infer<typeof envelopeSchema>

export function resourceUpgradeKey(kind: ResourceUpgradeTarget['kind'], id: string): string { return `${kind}:${id}` }

/** Verify and canonicalize the organization policy before matching employee installations. */
export function verifyResourceUpgradePolicy(value: unknown, trust: { publicKey: KeyObject; organizationId: string; credentialHash: string }): ResourceUpgradePolicy {
  const { payload, signature } = envelopeSchema.parse(value)
  if (payload.organizationId !== trust.organizationId) throw new Error('The resource upgrade policy belongs to another organization.')
  if (payload.credentialHash !== trust.credentialHash) throw new Error('The resource upgrade policy belongs to another employee credential.')
  if (trust.publicKey.asymmetricKeyType !== 'ed25519') throw new Error('The resource upgrade verification key is invalid.')
  const seen = new Set<string>()
  const targets = payload.targets.map(({ kind, id, version, sha256, mode }) => {
    const key = resourceUpgradeKey(kind, id)
    if (seen.has(key)) throw new Error('The resource upgrade policy has a duplicate target.')
    seen.add(key)
    return { kind, id, version, sha256, mode }
  }).sort((left, right) => {
    const a = resourceUpgradeKey(left.kind, left.id)
    const b = resourceUpgradeKey(right.kind, right.id)
    return a < b ? -1 : a > b ? 1 : 0
  })
  const canonical = { schemaVersion: 1 as const, organizationId: payload.organizationId, credentialHash: payload.credentialHash,
    sequence: payload.sequence, targets }
  const digest = createHash('sha256').update(JSON.stringify(canonical)).digest('hex')
  const bytes = Buffer.from(signature.value, 'base64')
  if (bytes.toString('base64') !== signature.value || !verify(null, Buffer.from(`zhixun.resource-upgrades.v1:${digest}`), trust.publicKey, bytes)) {
    throw new Error('The resource upgrade policy signature is invalid.')
  }
  return { payload: canonical, signature }
}
