import { fileURLToPath } from 'node:url'
import { dirname, join, relative } from 'node:path'
import { createPublicKey } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-typert-registry'
import type {} from '@deepseek-ai/dsh-app-boot'
import type { SkillSummary } from '@deepseek-ai/dsh-skill'
import { RemoteError, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import type { MarketSkillsResult } from './contract.ts'
import { browseInvocations, marketNamespace, marketPackage, type LocalCatalog, type LocalInstalled, type ManagedInstallRequest, type ManagedChange,
  type ManagedSkillInstallation, type ApprovedMcpAction, type ApprovedMcpOutcome } from './local-contract.ts'
import { createMarketProvider, RemoteProvider } from './remote-provider.ts'
import { ManagedMarketRuntime } from './managed-runtime.ts'
import { LocalProvider } from './local-provider.ts'
import { ApprovedSkillInstaller } from './approved-skills.ts'
import { ApprovedMcpRuntime } from './approved-mcp.ts'
import type { PersonalSkillLibrary } from '../../dsh-skills-manager-original/src/host-types.ts'
import { ConfigurationRuntime, type ConfigurationDiff } from './configuration-runtime.ts'
import type { ConfigurationSelection } from '../../../../zhixun-server/packages/protocol/src/configuration.ts'
import { identifier } from '../../../../zhixun-server/packages/protocol/src/validation.ts'
import type { ConfigurationRequest } from './local-contract.ts'

declare const MARKET_DIGEST: string
declare const MARKET_PACKAGE_VERSION: string
const resourcesDirectory = fileURLToPath(new URL('./resources', import.meta.url))
declare module '@deepseek-ai/dsh-typert-protocol' {
  interface RemoteErrorDetailsMap {
    'zhixun-market/unavailable': Record<string, never>
    'zhixun-market/configuration-invalid': Record<string, never>
    'zhixun-market/credential-required': Record<string, never>
    'zhixun-market/install-failed': Record<string, never>
  }
}

class CatalogService extends TypertRemoteService {
  private readonly provider = createMarketProvider(
    process.env, resourcesDirectory, MARKET_DIGEST, MARKET_PACKAGE_VERSION,
  )

  private managed?: ManagedMarketRuntime
  private approvedSkills?: ApprovedSkillInstaller
  private approvedMcp?: ApprovedMcpRuntime
  private configuration?: ConfigurationRuntime
  private readonly bundled = new LocalProvider(resourcesDirectory, MARKET_DIGEST)

  constructor(ctx: Context) { super(ctx, marketNamespace) }

  async manage(): Promise<(() => Promise<void>) | undefined> {
    const file = process.env.ZHIXUN_MARKET_POLICY_FILE
    const key = process.env.ZHIXUN_MARKET_PUBLIC_KEY_FILE
    const pem = process.env.ZHIXUN_MARKET_PUBLIC_KEY_PEM
    const organization = process.env.ZHIXUN_MARKET_ORGANIZATION_ID
    const profile = this.ctx.get('profileContext')
    if (!(this.provider instanceof RemoteProvider) || !file || !organization || profile?.name !== 'desktop') return undefined
    const keyText = pem || (key ? await readFile(key, 'utf8') : undefined)
    if (keyText === undefined) throw new Error('Enterprise market verification key is unavailable.')
    const publicKey = createPublicKey(keyText)
    const directory = join(profile.dir, 'enterprise-market')
    const instanceText = await readFile(join(dirname(file), 'instance-id'), 'utf8')
    const instanceId = identifier(instanceText.trim(), '$.instanceId')
    const managed = new ManagedMarketRuntime(this.ctx, this.provider, directory, { file, publicKey, organization, instanceId,
      runtimeSessionId: process.env.ZHIXUN_MARKET_RUNTIME_SESSION })
    await managed.open()
    this.managed = managed
    const provider = this.provider
    const mcp = new ApprovedMcpRuntime(this.ctx, provider)
    this.approvedMcp = mcp
    const configuration = new ConfigurationRuntime(directory, instanceId, {
      fetch: () => provider.configuration(publicKey, organization), diff: change => this.configurationDiff(managed, change),
      apply: change => this.applyConfigurationChange(managed, change), report: receipt => provider.reportConfiguration(receipt),
      onError: error => this.ctx.logger.warn('zhixun enterprise configuration: %s', error),
    })
    this.configuration = configuration
    const release = this.ctx.reflect.provide('zhixunMarketRuntime', managed)
    return async () => {
      this.configuration = undefined
      await configuration.close()
      this.managed = undefined
      this.approvedSkills = undefined
      this.approvedMcp = undefined
      release()
      try { await mcp.close() } finally { await managed.close() }
    }
  }

  async previewConfiguration() {
    return await this.configuration?.preview() ?? null
  }

  async confirmConfiguration(request: ConfigurationRequest) {
    try {
      if (!this.configuration) throw new Error('Enterprise configuration is unavailable for this profile.')
      return await this.configuration.confirm(request.confirmation, request.decision)
    } catch (error) {
      throw new RemoteError('zhixun-market/install-failed', error instanceof Error ? error.message : 'Enterprise configuration failed.', {})
    }
  }

  private async configurationDiff(managed: ManagedMarketRuntime, change: ConfigurationSelection): Promise<ConfigurationDiff> {
    if (change.kind === 'plugin') {
      const local = managed.installed().find(item => item.packageName === change.packageName)
      const currentVersion = local?.version ?? null
      if (change.action === 'disable') return { currentVersion, operation: !local?.selectedEnabled ? 'none'
        : local.version === change.version ? 'disable' : 'blocked' }
      if (local?.version === change.version) return { currentVersion, operation: local.blocked ? 'blocked' : local.enabled ? 'none' : 'install' }
      const provided = !local && Array.from(this.ctx.loader.entries()).some(entry => entry.options.name === change.packageName)
      return { currentVersion, operation: provided ? 'blocked' : 'install' }
    }
    const personal = await this.openPersonalLibrary()
    if (!personal) return { currentVersion: null, operation: 'blocked' }
    const local = (await personal.installer.list()).find(item => item.id === change.id)
    const currentVersion = local?.version ?? null
    if (change.action === 'remove') return { currentVersion, operation: local?.version === change.version ? 'remove' : 'none' }
    return { currentVersion, operation: local?.version === change.version ? 'none' : local ? 'blocked' : 'install' }
  }

  private async applyConfigurationChange(managed: ManagedMarketRuntime, change: ConfigurationSelection): Promise<void> {
    if (change.kind === 'plugin') {
      if (change.action === 'install') await managed.install(change.id, change.version, change.sha256)
      else {
        if (!change.packageName) throw new Error('The configured plugin package name is absent.')
        await managed.disableVersion(change.packageName, change.id, change.version)
      }
    } else if (change.action === 'remove') await this.uninstallSkill(change)
    else await this.installSkill(change, AbortSignal.timeout(90_000), change.sha256)
  }

  async installApproved(request: ManagedInstallRequest): Promise<true> {
    try {
      if (!this.managed) throw new Error('Approved installation is unavailable for this profile.')
      await this.managed.install(request.id, request.version)
      return true
    } catch (error) {
      this.ctx.logger.warn('zhixun market installation refused: %s', error)
      throw new RemoteError('zhixun-market/install-failed', error instanceof Error ? error.message : 'Market installation failed.', {})
    }
  }

  async changeInstalled(request: ManagedChange): Promise<true> {
    try {
      if (!this.managed) throw new Error('Approved plugin management is unavailable for this profile.')
      if (request.action === 'uninstall') await this.managed.uninstall(request.packageName)
      else await this.managed.setEnabled(request.packageName, request.action === 'enable')
      return true
    } catch (error) {
      this.ctx.logger.warn('zhixun market change refused: %s', error)
      throw new RemoteError('zhixun-market/install-failed', error instanceof Error ? error.message : 'Market change failed.', {})
    }
  }

  async listInstalled(): Promise<LocalInstalled> {
    const { resources } = await this.bundled.browse('plugin')
    const entries = Array.from(this.ctx.loader.entries())
    const installed = resources.flatMap(item => {
      if (item.type !== 'plugin' || item.packageName === undefined) return []
      const matching = entries.filter(entry => entry.options.name === item.packageName)
      return matching.length === 0 ? [] : [{ packageName: item.packageName, version: item.version,
        enabled: matching.some(entry => entry.fiber?.state === 2) }]
    })
    return [...installed, ...this.managed?.installed() ?? []]
  }

  async listSkills(signal: AbortSignal): Promise<MarketSkillsResult> {
    try {
      const personal = await this.openPersonalLibrary()
      const observation = await this.ctx.skills.snapshot({ signal })
      const approved = new Map((await personal?.installer.list() ?? []).map(item => [item.name, item]))
      const skills = observation.skills.map(entry => ({
        name: entry.name, description: entry.description ?? '', whenToUse: entry.whenToUse ?? '', provider: entry.provider,
        ...(entry.source ? { source: entry.source } : {}),
        ...this.approvedSkillMetadata(entry, approved),
        modelInvocable: entry.invocation.modelInvocable, userInvocable: entry.invocation.userInvocable,
      }))
      return { skills, complete: observation.complete, error: '' }
    } catch (error) {
      this.ctx.logger.warn('zhixun market skill registry unavailable: %s', error)
      return { skills: [], complete: false, error: 'The Host skill registry is unavailable' }
    }
  }

  private approvedSkillMetadata(entry: SkillSummary, approved: ReadonlyMap<string, ManagedSkillInstallation>) {
    if (entry.source === 'bundled') return { featuredId: entry.name }
    const item = approved.get(entry.name)
    return item && entry.resourceBase?.kind === 'directory' && relative(item.directory, entry.resourceBase.path) === ''
      ? { source: 'user-dsh', featuredId: `${item.id}@${item.version}`, sourcePath: item.directory }
      : {}
  }

  private async openPersonalLibrary() {
    const provider = this.provider
    const library = this.ctx.reflect.get('zhixunPersonalSkillLibrary') as PersonalSkillLibrary | undefined
    if (!this.managed || !(provider instanceof RemoteProvider) || !library) return undefined
    await library.ready()
    const installer = this.approvedSkills ??= new ApprovedSkillInstaller({ skillsRoot: library.directory,
      download: (id, version, signal) => provider.downloadApprovedSkill(id, version, signal) })
    return { library, installer }
  }

  async installSkill(request: ManagedInstallRequest, signal: AbortSignal, expectedHash?: string): Promise<ManagedSkillInstallation> {
    try {
      const personal = await this.openPersonalLibrary()
      if (!personal) throw new Error('The Desktop personal Skill library is unavailable.')
      const { library, installer } = personal
      const observation = await this.ctx.skills.snapshot({ signal })
      if (observation.skills.some(entry => entry.name === request.id && (entry.resourceBase?.kind !== 'directory'
        || relative(join(library.directory, request.id), entry.resourceBase.path) !== ''))) {
        throw new Error('A Skill with this name is already supplied by another provider.')
      }
      const result = await installer.install(request, signal, expectedHash)
      library.refresh()
      return result
    } catch (error) {
      throw new RemoteError('zhixun-market/install-failed', error instanceof Error ? error.message : 'Skill installation failed.', {})
    }
  }

  async uninstallSkill(request: ManagedInstallRequest): Promise<boolean> {
    try {
      const personal = await this.openPersonalLibrary()
      if (!personal) throw new Error('The Desktop personal Skill library is unavailable.')
      const { library, installer } = personal
      const removed = await installer.uninstall(request)
      if (removed) library.refresh()
      return removed
    } catch (error) {
      throw new RemoteError('zhixun-market/install-failed', error instanceof Error ? error.message : 'Skill removal failed.', {})
    }
  }

  async manageMcp({ id, version, action }: ApprovedMcpAction, signal: AbortSignal): Promise<ApprovedMcpOutcome> {
    if (!this.approvedMcp) return { status: 'failed', reason: 'unavailable' }
    switch (action) {
      case 'probe': return this.approvedMcp.probe(id, version, signal)
      case 'connect': return this.approvedMcp.connect(id, version, signal)
      case 'disconnect': return this.approvedMcp.disconnect(id, version)
    }
  }

  async browse(): Promise<LocalCatalog> {
    const startupError = process.env.ZHIXUN_MARKET_STARTUP_ERROR
    if (startupError === 'configuration') throw new RemoteError('zhixun-market/configuration-invalid', 'Enterprise market configuration is invalid.', {})
    if (startupError === 'credential') throw new RemoteError('zhixun-market/credential-required', 'Enterprise market requires an employee credential.', {})
    try {
      const catalog = await this.provider.browse()
      const available = this.provider instanceof RemoteProvider
        ? this.mergeBundledSkills(catalog.resources, (await this.bundled.browse('skill')).resources)
        : catalog.resources
      return { ...catalog, resources: available, installed: await this.listInstalled(),
        ...(this.managed ? { managedInstall: true } : {}) }
    } catch (error) {
      this.ctx.logger.warn('zhixun market catalog unavailable: %s', error)
      throw new RemoteError('zhixun-market/unavailable', 'The market catalog is unavailable', {})
    }
  }

  private mergeBundledSkills(remote: LocalCatalog['resources'], bundled: LocalCatalog['resources']): LocalCatalog['resources'] {
    const ids = new Set(remote.filter(resource => resource.type === 'skill').map(resource => resource.id))
    return [...remote, ...bundled.filter(resource => !ids.has(resource.id))]
  }
}

export const name = marketPackage
export const inject = ['typert', 'loader', 'skills'] as const

/** Register the catalog read on the current Host and release the descriptor on teardown. */
export function apply(ctx: Context): void {
  const service = new CatalogService(ctx)
  ctx.effect(async function* () {
    const dispose = await service.manage()
    if (dispose) yield dispose
  }, 'zx-market: managed releases')
  ctx.effect(() => {
    const dispose = ctx.typert.register({ package: marketPackage, face: 'host', schemas: [], model: {
        services: [{ key: marketNamespace, exportName: 'CatalogService', description: 'Read the market catalog.', tags: [],
        types: [], members: [
          { kind: 'method', name: 'browse', signature: 'browse(): Promise<LocalCatalog>' },
          { kind: 'method', name: 'listSkills', signature: 'listSkills(signal: AbortSignal): Promise<MarketSkillsResult>' },
          { kind: 'method', name: 'installApproved', signature: 'installApproved(request: ManagedInstallRequest): Promise<true>' },
          { kind: 'method', name: 'listInstalled', signature: 'listInstalled(): Promise<LocalInstalled>' },
          { kind: 'method', name: 'changeInstalled', signature: 'changeInstalled(request: ManagedChange): Promise<true>' },
          { kind: 'method', name: 'installSkill', signature: 'installSkill(request: ManagedInstallRequest, signal: AbortSignal): Promise<ManagedSkillInstallation>' },
          { kind: 'method', name: 'uninstallSkill', signature: 'uninstallSkill(request: ManagedInstallRequest): Promise<boolean>' },
          { kind: 'method', name: 'manageMcp', signature: 'manageMcp(request: ApprovedMcpAction, signal: AbortSignal): Promise<ApprovedMcpOutcome>' },
          { kind: 'method', name: 'previewConfiguration', signature: 'previewConfiguration(): Promise<ConfigurationPreview | null>' },
          { kind: 'method', name: 'confirmConfiguration', signature: 'confirmConfiguration(request: ConfigurationRequest): Promise<ConfigurationOutcome>' },
        ] }], events: [], objects: [],
    }, invocations: browseInvocations })
    return () => { void dispose() }
  }, 'zx-market: catalog browse')
}
