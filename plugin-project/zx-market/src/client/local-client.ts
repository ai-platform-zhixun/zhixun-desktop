import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-primitives'
import type { RemoteResult } from '@deepseek-ai/dsh-typert-protocol'
import { browseInvocations, marketNamespace, marketPackage, type LocalCatalog, type ManagedInstallRequest } from '../local-contract.ts'
import { normalizeFeaturedSkillCategory, type FeaturedSkill } from '../skillsFeatured.ts'
import { normalizeFeaturedMcpCategory, type FeaturedMcpServer } from '../mcpFeatured.ts'
import type { MarketCatalog, MarketPlugin, MarketSkillsResult } from '../contract.ts'
import { en, zh, type SafeMarketLocaleKey } from './locales.ts'
import type { MarketSectionInjected, SafeMarketSnapshot } from './MarketSection.tsx'
import { createMcpController } from './mcpController.ts'
import { registerMarketNavigation, registerMarketSidebar } from './sidebar.tsx'
import { adoptStyles } from './styles.ts'

const namespace = 'settings.dshMarketPro'
declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap { [namespace]: SafeMarketLocaleKey }
}

interface MarketRemote {
  browse(): Promise<RemoteResult<LocalCatalog>>
  listSkills(): Promise<RemoteResult<MarketSkillsResult>>
  installApproved(request: ManagedInstallRequest): Promise<RemoteResult<true>>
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
    featuredSkills: [], featuredMcps: [],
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
    if (!force && current) return current
    pending = remote().browse().then(reply => {
      if (!reply.ok) throw new Error(reply.error.message)
      current = reply.value
      snapshot = { ...snapshot, version: current.version, featuredSkills: skillsFrom(current), featuredMcps: mcpsFrom(current) }
      for (const listener of listeners) listener()
      return current
    }).finally(() => { pending = undefined })
    return pending
  }

  const injectMarket = (): MarketSectionInjected => ({
    hooks: { scope: { getSnapshot, subscribe } },
    loadCatalog: async force => ({ catalog: pluginCatalog(await read(force)), stale: false, error: '' }),
    listSkills: async () => {
      const reply = await remote().listSkills()
      if (!reply.ok) throw new Error(reply.error.message)
      return reply.value
    },
    skillsSession: source('catalog'),
    canOpenFolder: async () => false, openFolder: refuse,
    install: async () => ({ ok: false, reason: 'not-ready' }),
    installApproved: async (id, version) => {
      const reply = await remote().installApproved({ id, version })
      if (!reply.ok) throw new Error(reply.error.message)
      current = undefined
    },
    installIntoNewWorkspace: async () => ({ ok: false, reason: 'not-ready' }),
    chooseWorkspace: refuse,
    workspaceReadiness: source('none' as const),
    listInstalled: async () => {
      const catalog = await read()
      return { profile: 'desktop', error: '', packages: catalog.installed.map(state => {
        const item = catalog.resources.find(resource => resource.packageName === state.packageName)
        return { ...state, titleZh: item?.name ?? state.packageName, description: item?.description ?? '',
          repository: '', self: false, inBox: true, unregistered: false, entries: [], error: '', heldDown: false }
      }) }
    },
    setInstalledEnabled: refuse, uninstallInstalled: refuse, mcp,
  })

  ctx.effect(() => ctx.locale.register(namespace, { zh, en }), 'zx-market: locale')
  ctx.effect(adoptStyles, 'zx-market: original market styles')
  ctx.effect(async () => {
    const dispose = await ctx.remote.$mount({ package: marketPackage, descriptors: browseInvocations })
    registerMarketNavigation(ctx, injectMarket)
    registerMarketSidebar(ctx, injectMarket)
    return dispose
  }, 'zx-market: market Remote and navigation')
}

function pluginCatalog(catalog: LocalCatalog): MarketCatalog {
  const items: MarketPlugin[] = catalog.resources.filter(item => item.type === 'plugin').map(item => ({
    name: item.name, titleZh: item.name, ...(item.packageName ? { packageName: item.packageName } : {}),
    fullName: '', owner: item.source, url: '', description: item.description, installStatus: 'none',
    ...(catalog.managedInstall ? { managedId: item.id } : {}),
    ...(item.icon ? { icon: item.icon } : {}), stars: 0, language: '', license: '', pushedAt: '', defaultBranch: 'main',
    category: item.category, categoryZh: item.category, categoryEn: item.category, disabled: !item.available, localVersion: item.version,
  }))
  const categories = [...new Set(items.map(item => item.category))].map(key => ({ key, zh: key, en: key,
    count: items.filter(item => item.category === key).length }))
  return { items, categories, featured: { titleZh: '精选', titleEn: 'Featured', updatedAt: '', count: items.length,
    categories, entries: items.map(item => ({ item, reason: '' })) }, fetchedAt: '', refreshedAt: '', scanned: items.length }
}

function skillsFrom(catalog: LocalCatalog): FeaturedSkill[] {
  return catalog.resources.filter(item => item.type === 'skill' && item.available).map(item => ({
    id: item.id, skillId: item.id, name: item.name, source: item.source, commit: '', path: '',
    category: normalizeFeaturedSkillCategory(item.category) ?? 'agents-workflows', official: false,
    installs: 0, descriptionZh: item.description, descriptionEn: item.description,
  }))
}

function mcpsFrom(catalog: LocalCatalog): FeaturedMcpServer[] {
  return catalog.resources.filter(item => item.type === 'mcp' && item.available).map(item => ({
    id: item.id, title: item.name, publisher: item.source, homepage: '', inputs: [], transport: 'streamable-http',
    ...(item.templateUrl ? { url: item.templateUrl, managedTemplate: true } : {}),
    category: normalizeFeaturedMcpCategory(item.category) ?? 'utilities',
    ...(item.icon ? { icon: item.icon } : {}), descriptionZh: item.description, descriptionEn: item.description,
  }))
}
