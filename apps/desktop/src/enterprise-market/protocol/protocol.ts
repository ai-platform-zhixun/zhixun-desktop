/** Versioned wire data for the first plugin publication and withdrawal flow. */
import { identifier, integer, invalid, list, record, requireVersion, text } from './validation.ts'

const packagePattern = /^(?:@[a-z0-9][a-z0-9_.-]*\/)?[a-z0-9][a-z0-9_.-]*$/
const semanticVersionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/
const timestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
const pluginMetadataKeys = ['id', 'name', 'packageName', 'version', 'description']

/** HTTP paths shared by the initial catalog, artifact, and emergency policy clients. */
export const marketRoutes = {
  catalog: '/v1/market/catalog',
  policyVersion: '/v1/market/emergency-policy/version',
  emergencyPolicy: '/v1/market/emergency-policy',
  withdrawalReceipts: '/v1/market/emergency-policy/receipts',
  /**
   * Return the origin-relative download path for an approved plugin release.
   * @param pluginId The stable catalog identifier.
   * @param version The exact release version.
   * @returns The encoded artifact path.
   */
  artifact(pluginId: string, version: string): string {
    return `/v1/market/plugins/${encodeURIComponent(pluginId)}/versions/${encodeURIComponent(version)}/artifact`
  },
} as const

/** Expected integrity of the complete artifact bytes. */
export interface ArtifactIntegrity {
  sha256: string
  size: number
}

/** Approved artifact download information exposed in the catalog. */
export interface ArtifactReference extends ArtifactIntegrity {
  downloadPath: string
}

/** Common metadata supplied at upload and displayed in the catalog. */
export interface PluginMetadata {
  id: string
  name: string
  packageName: string
  version: string
  description: string
}

/** One approved plugin release visible to the requesting employee. */
export interface PluginRelease extends PluginMetadata {
  artifact: ArtifactReference
}

/** Employee-facing catalog response for the first plugin release flow. */
export interface MarketCatalog {
  schemaVersion: 1
  revision: number
  plugins: PluginRelease[]
}

/** Current emergency policy sequence, returned before downloading a signed policy. */
export interface EmergencyPolicyVersion {
  schemaVersion: 1
  sequence: number
}

/** Disable the specified version or every version of a plugin. */
export type EmergencyBlock =
  | { pluginId: string; scope: 'version'; version: string }
  | { pluginId: string; scope: 'plugin' }

/** A complete emergency block list for one organization and policy sequence. */
export interface EmergencyPolicy extends EmergencyPolicyVersion {
  organizationId: string
  issuedAt: string
  blocked: EmergencyBlock[]
}

type ReceiptFields = {
  schemaVersion: 1
  policySequence: number
  instanceId: string
  pluginId: string
  version: string
}

/**
 * The Host outcome for a specific release. Pending is derived by the server.
 * The instance identifier correlates reports; authentication is independent.
 */
export type WithdrawalReceipt = ReceiptFields & (
  | { status: 'deactivated' }
  | { status: 'failed'; failureCode: string }
)

/**
 * Validate an exact SemVer release version.
 * @param value The candidate version.
 * @param path The field path for diagnostics.
 * @returns The validated version, including any prerelease and build metadata.
 */
export function parseReleaseVersion(value: unknown, path = '$'): string {
  const version = text(value, path, semanticVersionPattern, 120)
  const prerelease = semanticVersionPattern.exec(version)?.[4]
  if (prerelease?.split('.').some(part => /^0[0-9]+$/.test(part))) {
    invalid(path, 'a numeric prerelease identifier cannot have leading zeros')
  }
  return version
}

function readPluginMetadata(row: Record<string, unknown>, path: string): PluginMetadata {
  return {
    id: identifier(row.id, `${path}.id`),
    name: text(row.name, `${path}.name`, /\S/, 200),
    packageName: text(row.packageName, `${path}.packageName`, packagePattern, 214),
    version: parseReleaseVersion(row.version, `${path}.version`),
    description: text(row.description, `${path}.description`, /^[\s\S]*$/, 2000),
  }
}

/**
 * Validate plugin metadata without an artifact.
 * @param value The decoded metadata.
 * @param path The field path for diagnostics.
 * @returns The validated metadata.
 */
export function parsePluginMetadata(value: unknown, path = '$'): PluginMetadata {
  return readPluginMetadata(record(value, path, pluginMetadataKeys), path)
}

function readArtifactIntegrity(row: Record<string, unknown>, path: string): ArtifactIntegrity {
  return {
    sha256: text(row.sha256, `${path}.sha256`, /^[a-f0-9]{64}$/, 64),
    size: integer(row.size, `${path}.size`, 1),
  }
}

/**
 * Validate expected size and SHA-256 before accepting artifact bytes.
 * @param value The decoded integrity data.
 * @param path The field path for diagnostics.
 * @returns The validated integrity data.
 */
export function parseArtifactIntegrity(value: unknown, path = '$'): ArtifactIntegrity {
  return readArtifactIntegrity(record(value, path, ['sha256', 'size']), path)
}

/**
 * Validate an approved release and its origin-relative artifact path.
 * @param value The decoded release.
 * @param path The field path for diagnostics.
 * @returns The validated release.
 */
export function parsePluginRelease(value: unknown, path = '$'): PluginRelease {
  const row = record(value, path, [...pluginMetadataKeys, 'artifact'])
  const metadata = readPluginMetadata(row, path)
  const artifactPath = `${path}.artifact`
  const artifact = record(row.artifact, artifactPath, ['downloadPath', 'sha256', 'size'])
  const downloadPath = marketRoutes.artifact(metadata.id, metadata.version)
  if (artifact.downloadPath !== downloadPath) invalid(`${artifactPath}.downloadPath`, 'expected the path for this release')
  return { ...metadata, artifact: { ...readArtifactIntegrity(artifact, artifactPath), downloadPath } }
}

/**
 * Validate a catalog and require a unique identity per plugin version.
 * @param value JSON decoded from a catalog response.
 * @returns The validated catalog.
 */
export function parseCatalog(value: unknown): MarketCatalog {
  const row = record(value, '$', ['schemaVersion', 'revision', 'plugins'])
  const schemaVersion = requireVersion(row, '$')
  const revision = integer(row.revision, '$.revision', 0)
  const seen = new Set<string>()
  const plugins = list(row.plugins, '$.plugins', (entry, path) => {
    const plugin = parsePluginRelease(entry, path)
    const key = `${plugin.id}@${plugin.version}`
    if (seen.has(key)) invalid(path, 'duplicate plugin release')
    seen.add(key)
    return plugin
  })
  return { schemaVersion, revision, plugins }
}

/**
 * Validate the lightweight policy version check.
 * @param value JSON decoded from the policy version endpoint.
 * @returns The current policy sequence.
 */
export function parsePolicyVersion(value: unknown): EmergencyPolicyVersion {
  const row = record(value, '$', ['schemaVersion', 'sequence'])
  return { schemaVersion: requireVersion(row, '$'), sequence: integer(row.sequence, '$.sequence', 0) }
}

/**
 * Validate an emergency block selector before it is added to a policy.
 * @param value The decoded selector.
 * @param path The field path for diagnostics.
 * @returns A whole-plugin or exact-version selector.
 */
export function parseEmergencyBlock(value: unknown, path = '$'): EmergencyBlock {
  const row = record(value, path, ['pluginId', 'scope', 'version'])
  const pluginId = identifier(row.pluginId, `${path}.pluginId`)
  if (row.scope === 'version') return { pluginId, scope: 'version', version: parseReleaseVersion(row.version, `${path}.version`) }
  if (row.scope !== 'plugin') invalid(`${path}.scope`, 'expected version or plugin')
  if (Object.hasOwn(row, 'version')) invalid(`${path}.version`, 'omit the version for a whole-plugin block')
  return { pluginId, scope: 'plugin' }
}

/**
 * Validate the policy payload before signing or verifying its envelope.
 * @param value The decoded policy payload.
 * @returns A policy with recognized fields and valid version selectors.
 */
export function parseEmergencyPolicy(value: unknown): EmergencyPolicy {
  const row = record(value, '$', ['schemaVersion', 'organizationId', 'sequence', 'issuedAt', 'blocked'])
  const issuedAt = text(row.issuedAt, '$.issuedAt', timestampPattern, 24)
  const timestamp = new Date(issuedAt)
  if (!Number.isFinite(timestamp.getTime()) || timestamp.toISOString() !== issuedAt) invalid('$.issuedAt', 'invalid UTC timestamp')
  return {
    schemaVersion: requireVersion(row, '$'),
    organizationId: identifier(row.organizationId, '$.organizationId'),
    sequence: integer(row.sequence, '$.sequence', 0),
    issuedAt,
    blocked: list(row.blocked, '$.blocked', parseEmergencyBlock),
  }
}

/**
 * Check a release against an already verified emergency policy.
 * @param policy The verified policy.
 * @param pluginId The stable catalog identifier.
 * @param version The installed or proposed exact version.
 * @returns Whether a version-specific or whole-plugin block applies.
 */
export function isPluginBlocked(policy: EmergencyPolicy, pluginId: string, version: string): boolean {
  return policy.blocked.some(block => block.pluginId === pluginId && (block.scope === 'plugin' || block.version === version))
}

/**
 * Validate a terminal report. Host admission owns the truth of the reported outcome.
 * @param value JSON decoded from an authenticated receipt request.
 * @returns The version-specific terminal outcome.
 */
export function parseWithdrawalReceipt(value: unknown): WithdrawalReceipt {
  const row = record(value, '$', ['schemaVersion', 'policySequence', 'instanceId', 'pluginId', 'version', 'status', 'failureCode'])
  const fields = {
    schemaVersion: requireVersion(row, '$'),
    policySequence: integer(row.policySequence, '$.policySequence', 0),
    instanceId: identifier(row.instanceId, '$.instanceId'),
    pluginId: identifier(row.pluginId, '$.pluginId'),
    version: parseReleaseVersion(row.version, '$.version'),
  }
  if (row.status === 'failed') {
    return { ...fields, status: 'failed', failureCode: identifier(row.failureCode, '$.failureCode', 64) }
  }
  if (row.status !== 'deactivated') invalid('$.status', 'expected a completed Host outcome')
  if (Object.hasOwn(row, 'failureCode')) invalid('$.failureCode', 'omit the code for a completed withdrawal')
  return { ...fields, status: 'deactivated' }
}
