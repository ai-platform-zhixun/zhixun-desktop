/** Ed25519 signing for a complete emergency policy snapshot. */
import { createHash, createPublicKey, sign, verify, type KeyObject } from 'node:crypto'
import { parseEmergencyPolicy, type EmergencyPolicy } from './protocol.ts'
import { integer, invalid, ProtocolError, record, text } from './validation.ts'

/** The wire envelope. Verification resolves the key from trusted local configuration. */
export interface SignedEmergencyPolicy {
  payload: EmergencyPolicy
  signature: { algorithm: 'ed25519'; keyId: string; value: string }
}

/** Organization and rollback information supplied by the client, outside the signed response. */
export interface EmergencyPolicyTrust {
  publicKey: KeyObject
  organizationId: string
  minimumSequence: number
}

function keyId(publicKey: KeyObject): string {
  return createHash('sha256').update(publicKey.export({ type: 'spki', format: 'der' })).digest('hex')
}

// Schema version 1 signs UTF-8 JSON with lexically ordered object keys and preserves list order.
function signedBytes(policy: EmergencyPolicy): Buffer {
  return Buffer.from(JSON.stringify({
    blocked: policy.blocked.map(block => ({
      pluginId: block.pluginId,
      scope: block.scope,
      ...(block.scope === 'version' ? { version: block.version } : {}),
    })),
    issuedAt: policy.issuedAt,
    organizationId: policy.organizationId,
    schemaVersion: policy.schemaVersion,
    sequence: policy.sequence,
  }), 'utf8')
}

/**
 * Produce a versioned policy envelope for transmission.
 * @param policy The complete policy snapshot.
 * @param privateKey The service's configured Ed25519 private key.
 * @returns The policy and signature.
 */
export function signEmergencyPolicy(policy: EmergencyPolicy, privateKey: KeyObject): SignedEmergencyPolicy {
  if (privateKey.type !== 'private' || privateKey.asymmetricKeyType !== 'ed25519') {
    throw new ProtocolError('invalid-key', '$', 'expected an Ed25519 private key')
  }
  const payload = parseEmergencyPolicy(policy)
  return {
    payload,
    signature: {
      algorithm: 'ed25519',
      keyId: keyId(createPublicKey(privateKey)),
      value: sign(null, signedBytes(payload), privateKey).toString('base64'),
    },
  }
}

/**
 * Verify a response before it can affect Host admission.
 * @param value The decoded policy response.
 * @param trust Pinned public key, organization, and highest accepted policy sequence.
 * @returns The validated, verified policy.
 * @throws ProtocolError when the envelope, signature, organization, or sequence is invalid.
 */
export function verifyEmergencyPolicy(value: unknown, trust: EmergencyPolicyTrust): EmergencyPolicy {
  const minimumSequence = integer(trust.minimumSequence, '$.trust.minimumSequence', 0)
  if (trust.publicKey.type !== 'public' || trust.publicKey.asymmetricKeyType !== 'ed25519') {
    throw new ProtocolError('invalid-key', '$', 'expected a trusted Ed25519 public key')
  }
  const envelope = record(value, '$', ['payload', 'signature'])
  const payload = parseEmergencyPolicy(envelope.payload)
  const signature = record(envelope.signature, '$.signature', ['algorithm', 'keyId', 'value'])
  if (signature.algorithm !== 'ed25519') invalid('$.signature.algorithm', 'unsupported signature algorithm')
  const id = text(signature.keyId, '$.signature.keyId', /^[a-f0-9]{64}$/, 64)
  const encoded = text(signature.value, '$.signature.value', /^[A-Za-z0-9+/]{86}==$/, 88)
  const bytes = Buffer.from(encoded, 'base64')
  if (id !== keyId(trust.publicKey) || bytes.toString('base64') !== encoded
    || !verify(null, signedBytes(payload), trust.publicKey, bytes)) {
    throw new ProtocolError('invalid-signature', '$.signature', 'policy signature did not verify')
  }
  if (payload.organizationId !== trust.organizationId) {
    throw new ProtocolError('wrong-organization', '$.payload.organizationId', 'policy is for a different organization')
  }
  if (payload.sequence < minimumSequence) {
    throw new ProtocolError('stale-policy', '$.payload.sequence', 'policy predates the highest accepted sequence')
  }
  return payload
}
