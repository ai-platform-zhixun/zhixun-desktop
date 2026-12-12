/** Read the approved employee catalog through the Host and expose display metadata. */
import { createHash, type KeyObject } from 'node:crypto'
import { marketRoutes, parseCatalog, parsePluginRelease, type PluginRelease } from '../../../../zhixun-server/packages/protocol/src/protocol.ts'
import { publicationApprovalRoute, verifyPublicationApproval } from '../../../../zhixun-server/packages/protocol/src/approval.ts'
import { desktopProCatalogRoute, parseDesktopProCatalog } from '../../../../zhixun-server/packages/protocol/src/desktop-pro-catalog.ts'
import { configurationCredentialHash, configurationRoutes, verifyConfiguration, type ConfigurationReceipt } from '../../../../zhixun-server/packages/protocol/src/configuration.ts'
import { runtimeLeaseCapabilityHeader, verifyRuntimeLease, type RuntimeLease } from '../../../../zhixun-server/packages/protocol/src/runtime-lease.ts'
import {
  approvedResourceRoutes, parseApprovedResource, parseApprovedResourceCatalog, parseKeylessMcpTemplate,
  type ApprovedResource, type ApprovedResourceKind, type KeylessMcpTemplate,
} from '../../../../zhixun-server/packages/protocol/src/resources.ts'
import type { LocalCatalog } from './local-contract.ts'
import { LocalProvider, type ResourceProvider } from './local-provider.ts'
import { resourceUpgradeRoutes, verifyResourceUpgradePolicy, type ResourceUpgradeReceipt } from './resource-upgrade-policy.ts'

const catalogByteLimit = 1_048_576
const catalogTimeoutMs = 10_000
const archiveByteLimit = 64 * 1024 * 1024

class MarketResponseError extends Error {
  readonly status: number

  constructor(status: number) {
    super(`The enterprise market response is unavailable (HTTP ${status}).`)
    this.status = status
  }
}

/** The employee credential, exact publication details, and verified artifact bytes stay in the Host. */
export class RemoteProvider implements ResourceProvider {
  private readonly origin: string
  private readonly token: string
  private readonly packageVersion: string

  constructor(origin: string, token: string, packageVersion: string) {
    const url = new URL(origin)
    const secure = url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === '127.0.0.1')
    if (!secure || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      throw new Error('ZHIXUN_MARKET_URL must be an HTTPS origin or an HTTP origin on 127.0.0.1.')
    }
    if (token.length > 4096 || !/^[A-Za-z0-9._~+/-]+=*$/.test(token)) {
      throw new Error('ZHIXUN_MARKET_TOKEN must contain a valid bearer token.')
    }
    this.origin = url.origin
    this.token = token
    this.packageVersion = packageVersion
  }

  async browse(): Promise<Omit<LocalCatalog, 'installed'>> {
    const [catalog, resources, listings] = await Promise.all([
      this.readJson(marketRoutes.catalog).then(parseCatalog),
      this.approvedResources(),
      this.readJson(desktopProCatalogRoute).then(parseDesktopProCatalog).catch((error: unknown) => {
        if (error instanceof MarketResponseError && error.status === 404) return []
        throw error
      }),
    ])
    const signed = new Set(catalog.plugins.map(plugin => `${plugin.packageName}@${plugin.version}`))
    const listingsOnly = listings.filter(plugin => !signed.has(`${plugin.packageName}@${plugin.version}`))
    return {
      schemaVersion: 1,
      version: this.packageVersion,
      resources: [...catalog.plugins.map(plugin => ({
        id: plugin.id,
        type: 'plugin' as const,
        name: plugin.name,
        packageName: plugin.packageName,
        version: plugin.version,
        description: plugin.description,
        category: '插件',
        source: plugin.packageName,
        available: true,
      })), ...listingsOnly.map(({ category, ...plugin }) => ({
        ...plugin, type: 'plugin' as const, category: category?.titleZh ?? '插件', ...(category ? { categoryEn: category.titleEn } : {}),
        source: 'Desktop Pro', available: true, listingOnly: true as const,
      })), ...resources],
    }
  }

  /** Fetch the employee-visible exact release immediately before installation. */
  async approvedRelease(id: string, version: string): Promise<PluginRelease> {
    const path = marketRoutes.artifact(id, version).slice(0, -'/artifact'.length)
    const release = parsePluginRelease(await this.readJson(path))
    if (release.id !== id || release.version !== version) throw new Error('The market returned another plugin release.')
    return release
  }

  /** Request a signed, employee-bound approval for one precise version. */
  async approval(id: string, version: string, publicKey: KeyObject, organizationId: string) {
    const envelope = await this.readJson(publicationApprovalRoute(id, version))
    const release = this.verifyApproval(envelope, publicKey, organizationId)
    if (release.id !== id || release.version !== version) throw new Error('The market signed approval for another plugin release.')
    return { envelope, release }
  }

  /** Revalidate the publisher's approval before loading a cached archive. */
  verifyApproval(value: unknown, publicKey: KeyObject, organizationId: string): PluginRelease {
    return verifyPublicationApproval(value, { publicKey, organizationId, token: this.token })
  }

  /** Validate a runtime authorization addressed to this local market credential. */
  verifyRuntimeAuthorization(value: unknown, publicKey: KeyObject, organizationId: string, instanceId: string, sessionId: string): RuntimeLease {
    return verifyRuntimeLease(value, { publicKey, organizationId, token: this.token, instanceId, sessionId })
  }

  /** Keep the signed employee configuration and its credential binding in the Host. */
  async configuration(publicKey: KeyObject, organizationId: string) {
    try {
      const value = await this.readJson(configurationRoutes.desired)
      return verifyConfiguration(value, { publicKey, organizationId, credentialHash: configurationCredentialHash(this.token) })
    } catch (error) {
      if (error instanceof MarketResponseError && error.status === 404) return undefined
      throw error
    }
  }

  async reportConfiguration(receipt: ConfigurationReceipt): Promise<boolean> {
    const response = await fetch(new URL(configurationRoutes.receipts, this.origin), {
      method: 'POST', body: JSON.stringify(receipt), redirect: 'error', signal: AbortSignal.timeout(catalogTimeoutMs),
      headers: { authorization: `Bearer ${this.token}`, 'content-type': 'application/json' },
    })
    await response.body?.cancel()
    if (response.status === 409) return false
    if (response.status !== 204) throw new MarketResponseError(response.status)
    return true
  }

  get credentialHash(): string { return configurationCredentialHash(this.token) }

  async resourceUpgradePolicy(publicKey: KeyObject, organizationId: string, signal: AbortSignal) {
    try {
      return this.verifyResourceUpgradePolicy(await this.readJson(resourceUpgradeRoutes.policy, signal), publicKey, organizationId)
    } catch (error) {
      if (error instanceof MarketResponseError && error.status === 404) return undefined
      throw error
    }
  }

  verifyResourceUpgradePolicy(value: unknown, publicKey: KeyObject, organizationId: string) {
    return verifyResourceUpgradePolicy(value, { publicKey, organizationId, credentialHash: this.credentialHash })
  }

  async reportResourceUpgrade(receipt: ResourceUpgradeReceipt, signal: AbortSignal): Promise<boolean> {
    const response = await fetch(new URL(resourceUpgradeRoutes.receipts, this.origin), {
      method: 'POST', body: JSON.stringify(receipt), redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(catalogTimeoutMs)]),
      headers: { authorization: `Bearer ${this.token}`, 'content-type': 'application/json' },
    })
    await response.body?.cancel()
    if (response.status === 409) return false
    if (response.status !== 204) throw new MarketResponseError(response.status)
    return true
  }

  /** Obtain bytes only from the configured market and compare both size and SHA-256 to the release. */
  async download(release: PluginRelease): Promise<Buffer> {
    const { size, sha256 } = release.artifact
    if (size > archiveByteLimit) throw new Error('The market plugin archive exceeds the size limit.')
    const path = marketRoutes.artifact(release.id, release.version)
    return this.verifiedBytes(path, size, sha256, 60_000)
  }

  /** Read the permitted Skill and check the server-authorized artifact before it reaches the installer. */
  async downloadApprovedSkill(id: string, version: string, signal?: AbortSignal) {
    const resource = await this.approvedResource('skill', id, version, signal)
    if (resource.artifact.size > archiveByteLimit) throw new Error('The approved Skill exceeds the artifact size limit.')
    const { bytes, contentType } = await this.verifiedArtifact(resource.artifact.downloadPath, resource.artifact.size,
      resource.artifact.sha256, 60_000, signal)
    return { resource, bytes, contentType }
  }

  /** Read the exact approved connection template for a user-initiated Host action. */
  async approvedMcpTemplate(id: string, version: string, signal?: AbortSignal, expectedHash?: string): Promise<KeylessMcpTemplate> {
    const resource = await this.approvedResource('mcp', id, version, signal)
    if (resource.kind !== 'mcp' || (expectedHash !== undefined && resource.artifact.sha256 !== expectedHash)) {
      throw new Error('The MCP template does not match the approved release.')
    }
    return this.verifyTemplate(resource, signal)
  }

  private async approvedResource(kind: ApprovedResourceKind, id: string, version: string, signal?: AbortSignal) {
    const resource = parseApprovedResource(await this.readJson(approvedResourceRoutes.detail(kind, id, version), signal))
    if (resource.kind !== kind || resource.id !== id || resource.version !== version) {
      throw new Error('The market returned a different approved resource.')
    }
    return resource
  }

  private async approvedResources(): Promise<LocalCatalog['resources']> {
    const value = await this.readJson(approvedResourceRoutes.catalog).catch((error: unknown) => {
      if (error instanceof MarketResponseError && error.status === 404) return { schemaVersion: 1, resources: [] }
      throw error
    })
    const { resources } = parseApprovedResourceCatalog(value)
    return Promise.all(resources.map(async resource => {
      const { id, name, version, description, category, kind, icon } = resource
      const common = { id, type: kind, name, version, description, category, source: '智询市场', available: true, approvedResource: true as const,
        ...(icon ? { icon } : {}) }
      if (resource.kind === 'skill') return common
      const template = await this.verifyTemplate(resource)
      return { ...common, templateUrl: template.url }
    }))
  }

  private async verifyTemplate(resource: ApprovedResource & { kind: 'mcp' }, signal?: AbortSignal) {
    const { artifact } = resource
    if (artifact.size > catalogByteLimit) throw new Error('The approved MCP template exceeds the size limit.')
    const { bytes } = await this.verifiedArtifact(artifact.downloadPath, artifact.size, artifact.sha256, catalogTimeoutMs, signal)
    const template = parseKeylessMcpTemplate(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)))
    if (template.url !== resource.template.url) throw new Error('The approved MCP template does not match its catalog entry.')
    return template
  }

  private async verifiedBytes(path: string, size: number, sha256: string, timeout: number): Promise<Buffer> {
    const { bytes } = await this.verifiedArtifact(path, size, sha256, timeout)
    return bytes
  }

  private async verifiedArtifact(path: string, size: number, sha256: string, timeout: number, signal?: AbortSignal) {
    const response = await this.read(path, size, timeout, signal)
    const { bytes } = response
    if (bytes.byteLength !== size) throw new Error('The market artifact size does not match the approved release.')
    if (createHash('sha256').update(bytes).digest('hex') !== sha256) {
      throw new Error('The market artifact SHA-256 does not match the approved release.')
    }
    return response
  }

  private async readJson(path: string, signal?: AbortSignal): Promise<unknown> {
    const { bytes } = await this.read(path, catalogByteLimit, catalogTimeoutMs, signal)
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  }

  private async read(path: string, limit: number, timeout: number, signal?: AbortSignal) {
    const deadline = AbortSignal.timeout(timeout)
    const response = await fetch(new URL(path, this.origin), {
      headers: { authorization: `Bearer ${this.token}`, [runtimeLeaseCapabilityHeader]: '1' },
      redirect: 'error',
      signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
    })
    if (!response.ok || response.body === null) {
      await response.body?.cancel()
      throw new MarketResponseError(response.status)
    }
    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let bytes = 0
    try {
      for (;;) {
        const part = await reader.read()
        if (part.done) break
        bytes += part.value.byteLength
        if (bytes > limit) throw new Error('The enterprise market response exceeds the size limit.')
        chunks.push(part.value)
      }
    } catch (error) {
      await reader.cancel()
      throw error
    } finally {
      reader.releaseLock()
    }
    return { bytes: Buffer.concat(chunks, bytes), contentType: response.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase() ?? '' }
  }
}

/**
 * Choose the configured Host source. Partial remote configuration fails at startup.
 * @param environment Host environment.
 * @param directory Directory containing the packaged local catalog.
 * @param digest Build-pinned SHA-256 of the local catalog.
 * @param packageVersion Version of the installed market plugin.
 * @returns The selected catalog source.
 */
export function createMarketProvider(
  environment: NodeJS.ProcessEnv, directory: string, digest: string, packageVersion: string,
): ResourceProvider {
  const origin = environment.ZHIXUN_MARKET_URL || undefined
  const token = environment.ZHIXUN_MARKET_TOKEN || undefined
  if (origin === undefined && token === undefined) return new LocalProvider(directory, digest)
  if (origin === undefined || token === undefined) throw new Error('Set both ZHIXUN_MARKET_URL and ZHIXUN_MARKET_TOKEN.')
  return new RemoteProvider(origin, token, packageVersion)
}
