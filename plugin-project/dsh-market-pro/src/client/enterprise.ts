import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-primitives'
import type { RemoteResult } from '@deepseek-ai/dsh-typert-protocol'
import { browseInvocations, marketNamespace, marketPackage, type LocalCatalog, type LocalInstalled, type ManagedChange, type ManagedInstallRequest,
  type ManagedSkillInstallation, type ApprovedMcpAction, type ApprovedMcpOutcome } from '../../../zx-market/src/local-contract.ts'
import { normalizeFeaturedSkillCategory, type FeaturedSkill } from '../skillsFeatured.ts'
import { normalizeFeaturedMcpCategory, type FeaturedMcpServer } from '../mcpFeatured.ts'
import type { MarketCatalog, MarketPlugin, MarketSkillsResult } from '../contract.ts'
import { en, zh, type SafeMarketLocaleKey } from './locales.ts'
import type { MarketSectionInjected, SafeMarketSnapshot } from './MarketSection.tsx'
import { createMcpController } from './mcpController.ts'
import { registerMarketNavigation, registerMarketSidebar } from './sidebar.tsx'
import { adoptStyles } from './styles.ts'
import { createBatchUninstaller } from './batchUninstall.ts'
import type { EmployeeConfiguration } from './ConfigurationButton.tsx'
import type { ConfigurationOutcome, ConfigurationPreview } from '../../../zx-market/src/configuration-runtime.ts'
import type { ConfigurationRequest } from '../../../zx-market/src/local-contract.ts'

const namespace = 'settings.dshMarketPro'
declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap { [namespace]: SafeMarketLocaleKey }
}

interface MarketRemote {
  browse(): Promise<RemoteResult<LocalCatalog>>
  listSkills(): Promise<RemoteResult<MarketSkillsResult>>
  installApproved(request: ManagedInstallRequest): Promise<RemoteResult<true>>
  listInstalled(): Promise<RemoteResult<LocalInstalled>>
  changeInstalled(request: ManagedChange): Promise<RemoteResult<true>>
  installSkill(request: ManagedInstallRequest, signal?: AbortSignal): Promise<RemoteResult<ManagedSkillInstallation>>
  uninstallSkill(request: ManagedInstallRequest): Promise<RemoteResult<boolean>>
  manageMcp(request: ApprovedMcpAction, signal?: AbortSignal): Promise<RemoteResult<ApprovedMcpOutcome>>
  previewConfiguration(): Promise<RemoteResult<ConfigurationPreview | null>>
  confirmConfiguration(request: ConfigurationRequest): Promise<RemoteResult<ConfigurationOutcome>>
}
const source = <T,>(value: T) => ({ getSnapshot: () => value, subscribe: () => () => {} })
const refuse = async (): Promise<never> => { throw new Error('This market profile is read-only') }

export const inject = ['locale', 'slots', 'remote'] as const

/** Connect the upstream market surfaces to the existing client's local Host. */
export function apply(ctx: Context): void {
  const listeners = new Set<() => void>()
  let current: LocalCatalog | undefined
  let pending: Promise<LocalCatalog> | undefined
  let snapshot: SafeMarketSnapshot = {
    value: { enabled: true, aiAssistantEnabled: false, telemetryEnabled: false, featuredRandomEnabled: false },
    settingsReady: true, profile: 'desktop', version: '', telemetrySuppressedByEnv: true,
    featuredSkills: [], featuredMcps: [], enterpriseCatalog: true,
  }
  const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
  const getSnapshot = () => snapshot
  const remote = () => {
    const mounted = ctx.reflect.get(`remote.${marketNamespace}`) as MarketRemote | undefined
    if (mounted === undefined) throw new Error('Market Remote is unavailable')
    return mounted
  }
  const mcp = createMcpController({
    manager: () => undefined, settings: () => undefined, credentials: () => undefined,
    inspect: async () => ({ managerEntry: null, managerActive: false, unmanaged: [], tools: [], toolsError: '' }),
    probe: refuse,
  })
  const read = async (force = false): Promise<LocalCatalog> => {
    if (pending) return pending
    if (!force && current && !snapshot.enterpriseCatalogUnavailable) return current
    pending = Promise.resolve().then(() => remote().browse()).then(reply => {
      if (!reply.ok) {
        const t = ctx.locale.bind(namespace)
        switch (reply.error.code) {
          case 'zhixun-market/configuration-invalid': throw new Error(t('local.marketConfigurationInvalid'))
          case 'zhixun-market/credential-required': throw new Error(t('local.marketCredentialRequired'))
          case 'zhixun-market/unavailable': throw new Error(t('local.marketUnavailable'))
          default: throw new Error(reply.error.message)
        }
      }
      current = reply.value
      snapshot = { ...snapshot, version: current.version, featuredSkills: skillsFrom(current), featuredMcps: mcpsFrom(current),
        enterpriseCatalogUnavailable: false, enterpriseCatalogMessage: '' }
      for (const listener of listeners) listener()
      return current
    }).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : ctx.locale.bind(namespace)('local.marketUnavailable')
      snapshot = { ...snapshot, enterpriseCatalogUnavailable: true, enterpriseCatalogMessage: message }
      for (const listener of listeners) listener()
      throw error
    }).finally(() => { pending = undefined })
    return pending
  }

  const loadCatalog: MarketSectionInjected['loadCatalog'] = async force => ({ catalog: pluginCatalog(await read(force)), stale: false, error: '' })
  const requireMarket = async () => {
    if (snapshot.enterpriseCatalogUnavailable !== false) {
      throw new Error(snapshot.enterpriseCatalogMessage || ctx.locale.bind(namespace)('local.marketUnavailable'))
    }
    await read(true)
  }

  const listInstalled = async () => {
    const result = await remote().listInstalled()
    if (!result.ok) throw new Error(result.error.message)
    return { profile: 'desktop', error: '', packages: result.value.filter(state => state.managed).map(state => {
      const item = current?.resources.find(resource => resource.packageName === state.packageName && resource.version === state.version)
      return { ...state, titleZh: item?.name ?? state.packageName, description: item?.description ?? '',
        repository: '', self: false, inBox: false, unregistered: false, entries: [], error: '', heldDown: false,
        bundleEnabled: state.enabled }
    }) }
  }

  const changeInstalled = async (packageName: string, action: ManagedChange['action']) => {
    if (action === 'enable') await requireMarket()
    const reply = await remote().changeInstalled({ packageName, action })
    if (!reply.ok) throw new Error(reply.error.message)
    return listInstalled()
  }
  const uninstallInstalled = (name: string) => changeInstalled(name, 'uninstall')
  const configuration: EmployeeConfiguration = {
    async preview() {
      const reply = await remote().previewConfiguration()
      if (!reply.ok) throw new Error(reply.error.message)
      return reply.value
    },
    async confirm(request) {
      await requireMarket()
      const reply = await remote().confirmConfiguration(request)
      if (!reply.ok) throw new Error(reply.error.message)
      return reply.value
    },
  }
  const batchUninstaller = createBatchUninstaller(uninstallInstalled)
  let latestSkills: MarketSkillsResult['skills'] = []

  const injectMarket = (): MarketSectionInjected => ({
    hooks: { scope: { getSnapshot, subscribe } },
    batchUninstaller,
    configuration,
    loadCatalog,
    listSkills: async () => {
      const reply = await remote().listSkills()
      if (!reply.ok) throw new Error(reply.error.message)
      latestSkills = reply.value.skills
      return reply.value
    },
    skillsSession: source('catalog'),
    canOpenFolder: async () => false, openFolder: refuse,
    install: async () => ({ ok: false, reason: 'not-ready' }),
    installApproved: async (id, version) => {
      await requireMarket()
      const reply = await remote().installApproved({ id, version })
      if (!reply.ok) throw new Error(reply.error.message)
      current = undefined
    },
    installIntoNewWorkspace: async () => ({ ok: false, reason: 'not-ready' }),
    chooseWorkspace: refuse,
    workspaceReadiness: source('none' as const),
    listInstalled,
    setInstalledEnabled: (name, enabled) => changeInstalled(name, enabled ? 'enable' : 'disable'),
    uninstallInstalled,
    installFeaturedSkill: async (request, signal) => {
      const selection = approvedSkillSelection(request.id)
      const failed = (error: string) => ({ ok: false as const, id: request.id, name: '', scope: request.scope,
        targetPath: '', fileCount: 0, hasScripts: false, error })
      if (!selection || request.scope !== 'user-dsh' || request.overwrite || request.projectDir) {
        return failed(ctx.locale.bind(namespace)('local.skillOptions'))
      }
      try { await requireMarket() }
      catch (error) { return failed(error instanceof Error ? error.message : ctx.locale.bind(namespace)('local.marketUnavailable')) }
      const reply = await remote().installSkill(selection, signal)
      if (!reply.ok) return failed(reply.error.message)
      const { name, directory, fileCount, hasScripts } = reply.value
      return { ok: true, id: request.id, scope: request.scope, name, targetPath: directory, fileCount, hasScripts, error: '' }
    },
    deleteInstalledSkill: async request => {
      const matched = latestSkills.find(skill => skill.name === request.name && skill.sourcePath === request.sourcePath)
      const selection = approvedSkillSelection(matched?.featuredId ?? '')
      const notOwned = { ok: false as const, ...request, targetPath: request.sourcePath, code: 'not-deletable' as const,
        error: ctx.locale.bind(namespace)('local.skillOwnedOnly') }
      if (!selection) return notOwned
      const reply = await remote().uninstallSkill(selection)
      if (!reply.ok) return { ...notOwned, error: reply.error.message }
      return reply.value ? { ok: true, name: request.name, targetPath: request.sourcePath, error: '' } : notOwned
    },
    manageApprovedMcp: async (item, action) => {
      if (!item.approvedVersion) return { status: 'failed', reason: 'not-approved' }
      if (action !== 'disconnect') {
        try { await requireMarket() }
        catch { return { status: 'failed', reason: 'unavailable' } }
      }
      const reply = await remote().manageMcp({ id: item.id, version: item.approvedVersion, action })
      if (reply.ok && (reply.value.status === 'connected' || reply.value.status === 'disconnected')) current = undefined
      return reply.ok ? reply.value : { status: 'failed', reason: 'unavailable' }
    },
    mcp,
  })

  ctx.effect(() => ctx.locale.register(namespace, { zh, en }), 'dsh-market-pro: locale')
  ctx.effect(adoptStyles, 'dsh-market-pro: original market styles')
  ctx.effect(async () => {
    const dispose = await ctx.remote.$mount({ package: marketPackage, descriptors: browseInvocations })
    registerMarketNavigation(ctx, injectMarket, true)
    registerMarketSidebar(ctx, injectMarket, true)
    return dispose
  }, 'dsh-market-pro: market Remote and navigation')
}

function approvedSkillSelection(identity: string): ManagedInstallRequest | undefined {
  const divider = identity.indexOf('@')
  return divider > 0 ? { id: identity.slice(0, divider), version: identity.slice(divider + 1) } : undefined
}

function pluginCatalog(catalog: LocalCatalog): MarketCatalog {
  const bundled = new Set(catalog.installed.filter(item => !item.managed).map(item => item.packageName))
  const items: MarketPlugin[] = catalog.resources.filter(item => item.type === 'plugin'
    && (item.packageName === undefined || !bundled.has(item.packageName))).map(item => ({
    name: item.name, titleZh: item.name, ...(item.packageName ? { packageName: item.packageName } : {}),
    fullName: '', owner: item.source, url: item.homepage ?? '', description: item.description, installStatus: 'none',
    ...(catalog.managedInstall && item.available && !item.listingOnly ? { managedId: item.id } : {}),
    ...(item.listingOnly ? { listingOnly: true } : {}),
    ...(item.featured === undefined ? {} : { enterpriseFeatured: item.featured }),
    ...(item.reviewedAt ? { addedAt: item.reviewedAt.slice(0, 10) } : {}),
    ...(item.icon ? { icon: item.icon } : {}), stars: 0, language: '', license: '', pushedAt: '', defaultBranch: 'main',
    category: item.category, categoryZh: item.category, categoryEn: item.categoryEn ?? item.category, disabled: !item.available, localVersion: item.version,
  }))
  const categories = [...new Set(items.map(item => item.category))].map(key => ({ key, zh: key, en: key,
    count: items.filter(item => item.category === key).length }))
  const featured = items.filter(item => item.enterpriseFeatured === true || (item.enterpriseFeatured === undefined && !item.listingOnly))
  return { items, categories, ...(featured.length ? { featured: { titleZh: '精选', titleEn: 'Featured', updatedAt: '', count: featured.length,
    categories: categories.map(category => ({ ...category, count: featured.filter(item => item.category === category.key).length })).filter(category => category.count > 0),
    entries: featured.map(item => ({ item, reason: '' })) } } : {}), fetchedAt: '', refreshedAt: '', scanned: items.length }
}

function skillsFrom(catalog: LocalCatalog): FeaturedSkill[] {
  return catalog.resources.filter(item => item.type === 'skill' && item.available).map(item => ({
    id: item.approvedResource ? `${item.id}@${item.version}` : item.id, skillId: item.id, name: item.name, source: item.source, commit: '', path: '',
    ...(item.approvedResource ? { approvedVersion: item.version } : {}),
    ...(item.icon ? { icon: item.icon } : {}),
    category: normalizeFeaturedSkillCategory(item.category) ?? 'agents-workflows', official: false,
    installs: 0, descriptionZh: item.description, descriptionEn: item.description,
  }))
}

function mcpsFrom(catalog: LocalCatalog): FeaturedMcpServer[] {
  return catalog.resources.filter(item => item.type === 'mcp' && item.available).map(item => ({
    id: item.id, title: item.name, publisher: item.source, homepage: '', inputs: [], transport: 'streamable-http',
    ...(item.templateUrl ? { url: item.templateUrl, managedTemplate: true } : {}),
    ...(item.approvedResource ? { approvedVersion: item.version } : {}),
    ...(item.connectedVersion ? { connectedVersion: item.connectedVersion } : {}),
    category: normalizeFeaturedMcpCategory(item.category) ?? 'utilities',
    ...(item.icon ? { icon: item.icon } : {}), descriptionZh: item.description, descriptionEn: item.description,
  }))
}
