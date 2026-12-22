/**
 * Pure single-plugin spotlight share model, builders, unified ShareCardDocument
 * discriminated union, and polymorphic copy/metadata dispatchers.
 */
import type { MarketCatalog, MarketInstalledPackage, MarketPlugin } from '../contract.ts'
import { isInstallSpec, packageNameFromInstallSpec } from '../installInfo.ts'
import { FEATURED_CATEGORY, PACKAGE_NAME, isSafeVersion } from '../shapes.ts'
import { ownerAvatarUrl } from './avatar.ts'
import { installChoices } from './installTargets.ts'
import type { HostBundleInfo } from './officialBundles.ts'
import { officialBundleDisplay } from './officialBundles.ts'
import { allCatalogPlugins, catalogIndexForInstalled, findFeaturedReason, shortName } from './owned.ts'
import {
  buildCardGuidePrompt,
  buildPlainTextSharePrompt,
  buildShareMetadataPayload,
  cleanDetailedDescription,
  dedupeStrings,
  formatCommandInstallPrompt,
  resolveInstallTarget,
  type ShareCardOptions,
  type ShareCardPlugin,
} from './shareCard.ts'

export type SingleShareInstallKind = 'command' | 'manual' | 'official-builtin' | 'repo-only'

export interface SingleSharePlugin {
  readonly id: string
  readonly title: string
  readonly identifier: string
  readonly description: string
  readonly editorialReason?: string
  readonly category: string
  readonly author?: string
  readonly version?: string
  readonly stars?: number
  readonly npmWeeklyDownloads?: number
  readonly language?: string
  readonly license?: string
  readonly updatedAt?: string
  readonly addedAt?: string
  readonly dshEngine?: string
  readonly url?: string
  readonly repositorySlug?: string
  readonly icon?: string
  readonly avatarUrl?: string
  readonly installKind: SingleShareInstallKind
  readonly installTargets: readonly string[]
  readonly tasks: readonly string[]
  readonly requirements: readonly string[]
  readonly installNote?: string
  readonly keywords: readonly string[]
  readonly badges: readonly string[]
  readonly isSelf?: boolean
}

export type ShareCardContent =
  | { readonly mode: 'stack'; readonly plugins: readonly ShareCardPlugin[] }
  | { readonly mode: 'single'; readonly plugin: SingleSharePlugin }

export type ShareCardDocument =
  | { readonly mode: 'stack'; readonly plugins: readonly ShareCardPlugin[]; readonly options: ShareCardOptions }
  | { readonly mode: 'single'; readonly plugin: SingleSharePlugin; readonly options: ShareCardOptions }

const GENERIC_SHARE_KEYWORDS = new Set([
  'dsh',
  'dsh-plugin',
  'deepseek',
  'deepseek-harness',
  'deepseek-harness-plugin',
  'plugin',
  'cordis',
])

/** Deduplicate keywords and filter generic ecosystem tags when distinctive ones exist. */
export function selectHighlightKeywords(keywords: readonly string[] | undefined): readonly string[] {
  if (!keywords || keywords.length === 0) return []
  const seen = new Set<string>()
  const deduped: string[] = []
  for (const raw of keywords) {
    const clean = raw.trim()
    if (clean === '') continue
    const lower = clean.toLowerCase()
    if (seen.has(lower)) continue
    seen.add(lower)
    deduped.push(clean)
  }
  const distinctive = deduped.filter(item => !GENERIC_SHARE_KEYWORDS.has(item.toLowerCase()))
  return (distinctive.length > 0 ? distinctive : deduped).slice(0, 6)
}

function normalizeCommandTarget(spec: string): string {
  const trimmed = spec.trim()
  if (trimmed === '') return ''
  return packageNameFromInstallSpec(trimmed) || trimmed
}

function catalogInstallResolution(item: MarketPlugin): {
  readonly installKind: SingleShareInstallKind
  readonly installTargets: readonly string[]
  readonly dshEngine?: string
  readonly tasks: readonly string[]
  readonly requirements: readonly string[]
  readonly installNote?: string
} {
  const info = item.installInfo
  const firstEngine = info?.targets.find(t => typeof t.dshEngine === 'string' && t.dshEngine.trim() !== '')?.dshEngine?.trim()
  const keywordSet = new Set(
    (item.keywords ?? [])
      .map(word => cleanDetailedDescription(word).toLowerCase())
      .filter(Boolean),
  )
  const rawTasks = (info?.tasks ?? [])
    .map(cleanDetailedDescription)
    .filter((task) => {
      if (task === '') return false
      if (keywordSet.has(task.toLowerCase())) return false
      if (/^[a-z0-9@._/-]+$/i.test(task)) return false
      return true
    })
  const tasks = dedupeStrings(rawTasks, 4)

  const normalizeSpaceLower = (value: string): string => value.replace(/\s+/g, ' ').trim().toLowerCase()
  const normalizedEngine = firstEngine ? normalizeSpaceLower(firstEngine) : ''
  const isDuplicateEngineReq = (req: string): boolean => {
    if (normalizedEngine === '') return false
    const norm = normalizeSpaceLower(req)
    if (norm === normalizedEngine || norm === `dsh ${normalizedEngine}`) return true
    return norm.replace(/^dsh(?:\s+version|\s+host)?\s*[:：]?\s*/i, '') === normalizedEngine
  }
  const requirements = dedupeStrings(
    (info?.requirements ?? [])
      .map(cleanDetailedDescription)
      .filter(req => req !== '' && !isDuplicateEngineReq(req)),
    3,
  )
  const rawNote = info?.mode === 'manual' ? (info.manual || info.note) : info?.note
  const cleanedNote = rawNote ? cleanDetailedDescription(rawNote) : ''
  const installNote = cleanedNote !== '' ? cleanedNote : undefined

  const shared = {
    ...(firstEngine !== undefined ? { dshEngine: firstEngine } : {}),
    tasks,
    requirements,
    ...(installNote !== undefined ? { installNote } : {}),
  }

  if (info?.mode === 'command' && info.targets.length > 0) {
    const targets = dedupeStrings(installChoices(info.targets).map(t => normalizeCommandTarget(t.install)))
    if (targets.length > 0) {
      return { installKind: 'command', installTargets: targets, ...shared }
    }
  }
  if (info?.mode === 'manual') {
    return { installKind: 'manual', installTargets: [], ...shared }
  }
  return { installKind: 'repo-only', installTargets: [], ...shared }
}

function validShortDate(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  const day = raw.trim().slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined
}

function cleanEditorialReason(reason: string | undefined, description: string): string | undefined {
  if (!reason) return undefined
  const cleaned = cleanDetailedDescription(reason)
    .replace(/^(?:编辑推荐|Editor'?s\s*pick)\s*[：:]\s*/i, '')
    .trim()
  if (cleaned === '') return undefined
  if (cleaned === description) return undefined
  if (description !== '' && description.includes(cleaned) && cleaned.length < description.length) return undefined
  return cleaned
}

function extractCatalogShareFields(
  matched: MarketPlugin | undefined,
  options: {
    readonly reason?: string
    readonly description: string
    readonly forceInstalledBadge: boolean
    readonly hasOwned: boolean
    readonly english: boolean
  },
): Pick<
  SingleSharePlugin,
  | 'editorialReason'
  | 'stars'
  | 'npmWeeklyDownloads'
  | 'language'
  | 'license'
  | 'updatedAt'
  | 'addedAt'
  | 'keywords'
  | 'badges'
> {
  const { reason, description, forceInstalledBadge, hasOwned, english } = options
  const editorialReason = cleanEditorialReason(reason, description)
  const badges: string[] = []
  if (reason !== undefined || matched?.category === FEATURED_CATEGORY) {
    badges.push(english ? 'Featured' : '精选')
  }
  if (forceInstalledBadge || hasOwned) {
    badges.push(english ? 'Installed' : '已安装')
  }
  if (matched?.archived) {
    badges.push(english ? 'Archived' : '已归档')
  }
  const updatedAt = validShortDate(matched?.pushedAt)
  const addedAt = validShortDate(matched?.addedAt)
  const language = matched?.language.trim() ?? ''
  const license = matched?.license.trim() ?? ''

  return {
    ...(editorialReason !== undefined ? { editorialReason } : {}),
    ...(matched && matched.stars > 0 ? { stars: matched.stars } : {}),
    ...(matched?.npmWeeklyDownloads !== undefined && matched.npmWeeklyDownloads > 0
      ? { npmWeeklyDownloads: matched.npmWeeklyDownloads }
      : {}),
    ...(language !== '' ? { language } : {}),
    ...(license !== '' && license.toLowerCase() !== 'none' ? { license } : {}),
    ...(updatedAt !== undefined ? { updatedAt } : {}),
    ...(addedAt !== undefined ? { addedAt } : {}),
    keywords: selectHighlightKeywords(matched?.keywords),
    badges,
  }
}

/** Build detailed single-plugin share metadata from a catalog plugin card. */
export function buildSingleSharePluginFromCatalog(
  item: MarketPlugin,
  options: { readonly owned?: MarketInstalledPackage; readonly reason?: string; readonly english: boolean },
): SingleSharePlugin {
  const { owned, reason, english } = options
  const title = (english
    ? (item.titleEn || item.name)
    : (item.titleZh || item.titleEn || item.name)
  ).trim() || item.name
  const identifier = (item.packageName || item.fullName || item.name).trim()
  const rawDesc = english
    ? (item.descriptionEn || item.description)
    : (item.description || item.descriptionEn || '')
  const description = cleanDetailedDescription(rawDesc)
  const category = (english ? item.categoryEn : item.categoryZh || item.categoryEn).trim()
  const resolution = catalogInstallResolution(item)
  const isSelf = item.packageName === PACKAGE_NAME || resolution.installTargets.includes(PACKAGE_NAME)
  const version = owned !== undefined && isSafeVersion(owned.version) ? owned.version : undefined
  const icon = item.icon || owned?.icon
  const avatarUrl = ownerAvatarUrl(item.fullName)
  const author = item.owner.trim()

  return {
    id: item.packageName ? `package:${item.packageName}` : `repo:${item.fullName || item.name}`,
    title,
    identifier,
    description,
    category,
    ...(author !== '' ? { author } : {}),
    ...(version !== undefined ? { version } : {}),
    ...(resolution.dshEngine !== undefined ? { dshEngine: resolution.dshEngine } : {}),
    ...(item.url ? { url: item.url } : {}),
    ...(item.fullName ? { repositorySlug: item.fullName } : {}),
    ...(icon ? { icon } : {}),
    ...(avatarUrl ? { avatarUrl } : {}),
    installKind: resolution.installKind,
    installTargets: resolution.installTargets,
    tasks: resolution.tasks,
    requirements: resolution.requirements,
    ...(resolution.installNote !== undefined ? { installNote: resolution.installNote } : {}),
    ...extractCatalogShareFields(item, {
      reason,
      description,
      forceInstalledBadge: false,
      hasOwned: owned !== undefined,
      english,
    }),
    ...(isSelf ? { isSelf: true } : {}),
  }
}

function installedFallbackSpec(pkg: MarketInstalledPackage): string | undefined {
  const candidate = pkg.repository && pkg.repositoryDirectory
    ? `https://github.com/${pkg.repository}#path:/${pkg.repositoryDirectory}`
    : pkg.packageName
  return isInstallSpec(candidate) ? candidate : undefined
}

/** Build detailed single-plugin share metadata from an installed package card. */
export function buildSingleSharePluginFromInstalled(
  pkg: MarketInstalledPackage,
  options: { readonly matched?: MarketPlugin; readonly reason?: string; readonly english: boolean },
): SingleSharePlugin {
  const { matched, reason, english } = options
  const isSelf = pkg.self || pkg.packageName === PACKAGE_NAME
  const localTitle = english ? pkg.titleEn : pkg.titleZh
  const title = (
    localTitle
    || (english ? matched?.titleEn : matched?.titleZh || matched?.titleEn)
    || matched?.name
    || shortName(pkg.packageName)
  ).trim() || shortName(pkg.packageName)

  const rawDesc = english
    ? (pkg.descriptionEn || matched?.descriptionEn || matched?.description || pkg.description)
    : (pkg.descriptionZh || matched?.description || pkg.description || pkg.descriptionEn || matched?.descriptionEn || '')
  const description = cleanDetailedDescription(rawDesc)
  const version = isSafeVersion(pkg.version) ? pkg.version : undefined
  const category = matched !== undefined
    ? (english ? matched.categoryEn : matched.categoryZh || matched.categoryEn).trim()
    : (isSelf ? (english ? 'Plugin Market' : '专业插件市场') : '')
  const repoSlug = (pkg.repository || matched?.fullName || (isSelf ? 'bruc3van/dsh-market-pro' : '')).trim()
  const url = matched?.url || (repoSlug !== '' ? `https://github.com/${repoSlug}` : undefined)
  const author = (matched?.owner || (repoSlug.includes('/') ? repoSlug.split('/')[0] : '') || (isSelf ? 'bruc3van' : '')).trim()
  const icon = pkg.icon || matched?.icon
  const avatarUrl = ownerAvatarUrl(repoSlug)

  let installKind: SingleShareInstallKind
  let installTargets: readonly string[]
  let dshEngine: string | undefined
  let tasks: readonly string[] = []
  let requirements: readonly string[] = []
  let installNote: string | undefined

  if (matched !== undefined) {
    const resolution = catalogInstallResolution(matched)
    dshEngine = resolution.dshEngine
    tasks = resolution.tasks
    requirements = resolution.requirements
    installNote = resolution.installNote

    const exactTarget = resolveInstallTarget(pkg, matched)
    const fallback = !pkg.inBox ? installedFallbackSpec(pkg) : undefined
    if (isSelf) {
      installKind = 'command'
      installTargets = [PACKAGE_NAME]
    } else if (exactTarget !== undefined) {
      installKind = 'command'
      installTargets = [exactTarget]
    } else if (resolution.installKind === 'command' && resolution.installTargets.length > 0) {
      installKind = 'command'
      installTargets = resolution.installTargets
    } else if (resolution.installKind === 'manual') {
      // Respect explicit catalog manual-install mode even when installed locally outside a workspace.
      installKind = 'manual'
      installTargets = []
    } else if (fallback !== undefined) {
      installKind = 'command'
      installTargets = [fallback]
    } else {
      installKind = resolution.installKind
      installTargets = resolution.installTargets
    }
  } else if (isSelf) {
    installKind = 'command'
    installTargets = [PACKAGE_NAME]
  } else if (pkg.inBox) {
    installKind = 'manual'
    installTargets = []
  } else {
    const fallback = installedFallbackSpec(pkg)
    if (fallback !== undefined) {
      installKind = 'command'
      installTargets = [fallback]
    } else {
      installKind = url !== undefined ? 'repo-only' : 'manual'
      installTargets = []
    }
  }

  return {
    id: `installed:${pkg.packageName}`,
    title,
    identifier: pkg.packageName,
    description,
    category,
    ...(author !== '' ? { author } : {}),
    ...(version !== undefined ? { version } : {}),
    ...(dshEngine !== undefined ? { dshEngine } : {}),
    ...(url !== undefined ? { url } : {}),
    ...(repoSlug !== '' ? { repositorySlug: repoSlug } : {}),
    ...(icon ? { icon } : {}),
    ...(avatarUrl ? { avatarUrl } : {}),
    installKind,
    installTargets,
    tasks,
    requirements,
    ...(installNote !== undefined ? { installNote } : {}),
    ...extractCatalogShareFields(matched, {
      reason,
      description,
      forceInstalledBadge: true,
      hasOwned: true,
      english,
    }),
    ...(isSelf ? { isSelf: true } : {}),
  }
}

/** Resolve full single-plugin spotlight metadata for one installed package in the share picker. */
export function resolveSingleSharePluginForPackage(
  packageName: string,
  installedPackages: readonly MarketInstalledPackage[],
  catalog: MarketCatalog | null,
  english: boolean,
): SingleSharePlugin | null {
  const pkg = installedPackages.find(item => item.packageName === packageName)
  if (!pkg) return null
  if (catalog === null) {
    return buildSingleSharePluginFromInstalled(pkg, { english })
  }
  const matched = catalogIndexForInstalled([pkg], allCatalogPlugins(catalog)).get(pkg.packageName)
  const reason = findFeaturedReason(catalog, matched)
  return buildSingleSharePluginFromInstalled(pkg, {
    ...(matched !== undefined ? { matched } : {}),
    ...(reason !== undefined ? { reason } : {}),
    english,
  })
}

/** Build detailed single-plugin share metadata from an official/experimental Host bundle. */
export function buildSingleSharePluginFromOfficial(
  bundle: HostBundleInfo,
  english: boolean,
): SingleSharePlugin {
  const display = officialBundleDisplay(bundle, english)
  const description = cleanDetailedDescription(display.description)
  const version = bundle.version && isSafeVersion(bundle.version) ? bundle.version : undefined
  const category = english
    ? (display.experimental ? 'Official Experimental' : 'Official Plugin')
    : (display.experimental ? '官方实验性' : '官方插件')
  const hasInstallTarget = bundle.installTarget !== undefined && isInstallSpec(bundle.installTarget.spec)
  const installKind: SingleShareInstallKind = hasInstallTarget ? 'command' : 'official-builtin'
  const installTargets = hasInstallTarget ? [bundle.installTarget!.spec] : [bundle.name]
  const badges: string[] = [
    english
      ? (display.experimental ? 'Experimental' : 'Official')
      : (display.experimental ? '实验性' : '官方'),
  ]
  if (bundle.installed && bundle.enabled) {
    badges.push(english ? 'Enabled' : '已启用')
  }

  return {
    id: `official:${bundle.name}`,
    title: display.title,
    identifier: bundle.name,
    description,
    category,
    author: '@deepseek-ai',
    ...(version !== undefined ? { version } : {}),
    ...(display.icon ? { icon: display.icon } : {}),
    installKind,
    installTargets,
    tasks: [],
    requirements: [],
    keywords: [],
    badges,
  }
}

/** Default recommendation note shown on single-plugin spotlight cards. */
export function defaultSingleShareNote(
  plugin: Pick<SingleSharePlugin, 'isSelf' | 'installKind'>,
  english: boolean,
): string {
  if (plugin.isSelf) {
    return english
      ? 'Recommended DSH plugin marketplace with 30,000+ plugins, skills & MCP.'
      : '推荐一款 DSH AI 原生插件市场，一站管理插件、技能与 MCP。'
  }
  if (plugin.installKind === 'official-builtin') {
    return english
      ? 'Recommended official DeepSeek Harness plugin.'
      : '推荐一款 DeepSeek Harness 官方插件，在插件页即可开启。'
  }
  return english
    ? 'Worth trying in DeepSeek Harness.'
    : '推荐一款好用的 DeepSeek Harness 插件。'
}

function singleRepoDisplay(plugin: SingleSharePlugin): string {
  if (plugin.repositorySlug) return plugin.repositorySlug
  if (plugin.url) return plugin.url.replace(/^https?:\/\//i, '')
  return plugin.identifier
}

/** Compact Agent directive printed at the bottom of a single-plugin spotlight card. */
export function buildSingleCardGuidePrompt(plugin: SingleSharePlugin, english: boolean): string {
  if (plugin.isSelf) {
    return buildCardGuidePrompt(0, english)
  }
  if (plugin.installKind === 'official-builtin') {
    return english
      ? `Enable the built-in official DSH plugin "${plugin.identifier}" (skip if enabled; if unavailable, guide me to Plugins -> Experimental).`
      : `请直接在 DSH 中启用官方内置插件「${plugin.title}」（${plugin.identifier}，已启用跳过；无工具请提示去左侧「插件 → 官方实验性」开启）。`
  }
  if (plugin.installKind === 'command') {
    const count = plugin.installTargets.length
    if (english) {
      return count > 1
        ? `Use your plugin install tool to install & enable dsh-market-pro and the ${count} components of "${plugin.title}" above (skip installed; no docs/shell/checks; if unavailable, guide me to Plugins).`
        : `Use your plugin install tool to install & enable dsh-market-pro and "${plugin.title}" above (skip installed; no docs/shell/checks; if unavailable, guide me to Plugins).`
    }
    return count > 1
      ? `请用插件安装工具直接安装启用 dsh-market-pro 及上方「${plugin.title}」的 ${count} 个组件（已装跳过，勿查文档/跑终端/验收；无工具请提示去左侧「插件」页安装 dsh-market-pro）。`
      : `请用插件安装工具直接安装启用 dsh-market-pro 及上方插件「${plugin.title}」（已装跳过，勿查文档/跑终端/验收；无工具请提示去左侧「插件」页安装 dsh-market-pro）。`
  }
  const repoDisplay = singleRepoDisplay(plugin)
  return english
    ? `Use your plugin install tool to install & enable dsh-market-pro, then verify ${repoDisplay} and guide me through installing "${plugin.title}".`
    : `请用插件安装工具安装启用 dsh-market-pro，并核对上方仓库 ${repoDisplay} 后按说明协助安装「${plugin.title}」。`
}

/** Plain-text clipboard prompt for sharing a single plugin with explicit install targets. */
export function buildSinglePlainTextSharePrompt(plugin: SingleSharePlugin, english: boolean): string {
  if (plugin.installKind === 'official-builtin') {
    return english
      ? [
          `Please enable the built-in DeepSeek Harness official plugin "${plugin.title}" (${plugin.identifier}) if it is not already enabled.`,
          '',
          'Notes: No need to run terminal commands or install external packages. If no plugin management tool is available in this session, tell me to open Plugins -> Experimental on the left and toggle it on.',
        ].join('\n')
      : [
          `请在 DeepSeek Harness 中为我启用官方内置插件「${plugin.title}」（${plugin.identifier}，若已启用请告知）。`,
          '',
          '注意：不需要运行终端命令或从外部下载安装包；如果当前会话没有插件管理工具，请直接告诉我去左侧「插件 → 官方实验性」里开启它。',
        ].join('\n')
  }

  if (plugin.installKind === 'manual' || plugin.installKind === 'repo-only') {
    const repoLine = plugin.url || plugin.identifier
    const noteLines = plugin.installNote ? [english ? `Install note: ${plugin.installNote}` : `安装说明：${plugin.installNote}`] : []
    return english
      ? [
          `Please help me install DSH Market Pro and the plugin "${plugin.title}" (${plugin.identifier}):`,
          `01. ${PACKAGE_NAME} (install & enable via the plugin install tool; skip if installed)`,
          `02. ${repoLine} (verify repository / build instructions before installing "${plugin.title}")`,
          ...noteLines,
          '',
          'Notes: Do not install unverified third-party scripts silently; inspect the repository and confirm any manual steps with me first.',
        ].join('\n')
      : [
          `请帮我安装 DSH 插件市场 Pro，并核对安装「${plugin.title}」（${plugin.identifier}）：`,
          `01. ${PACKAGE_NAME}（请直接调用插件安装工具安装并启用，已安装的跳过）`,
          `02. ${repoLine}（请先核对仓库结构与安装说明，再协助安装「${plugin.title}」）`,
          ...noteLines,
          '',
          '注意：该插件暂无目录直装目标，安装前请先向我说明仓库核对结果与所需步骤，确认后再执行。',
        ].join('\n')
  }

  const header = english
    ? `Plugin recommendation: ${plugin.title} (${plugin.identifier})${plugin.url ? ` — ${plugin.url}` : ''}`
    : `推荐插件：${plugin.title}（${plugin.identifier}）${plugin.url ? ` · ${plugin.url}` : ''}`
  return formatCommandInstallPrompt([PACKAGE_NAME, ...plugin.installTargets], english, header)
}

/** Compact JSON payload embedded into a single-plugin spotlight PNG's `iTXt` chunk. */
export function buildSingleShareMetadataPayload(
  plugin: SingleSharePlugin,
  options: Pick<ShareCardOptions, 'author' | 'note' | 'dateText'>,
): string {
  const cleanAuthor = options.author.trim()
  const cleanNote = options.note.trim()
  const targets = plugin.installKind === 'command'
    ? dedupeStrings([PACKAGE_NAME, ...plugin.installTargets])
    : plugin.installKind === 'official-builtin'
      ? [plugin.identifier]
      : [PACKAGE_NAME]
  return JSON.stringify({
    v: 1,
    mode: 'single',
    source: PACKAGE_NAME,
    createdAt: options.dateText,
    ...(cleanAuthor !== '' ? { author: cleanAuthor } : {}),
    ...(cleanNote !== '' ? { note: cleanNote } : {}),
    installKind: plugin.installKind,
    plugin: {
      title: plugin.title,
      identifier: plugin.identifier,
      ...(plugin.url !== undefined ? { url: plugin.url } : {}),
    },
    targets,
  })
}

/** Unified plain-text share prompt dispatcher for any ShareCardDocument variant. */
export function buildShareDocumentPlainText(doc: ShareCardDocument): string {
  return doc.mode === 'single'
    ? buildSinglePlainTextSharePrompt(doc.plugin, doc.options.english)
    : buildPlainTextSharePrompt(doc.plugins, doc.options.english)
}

/** Unified PNG `iTXt` metadata payload dispatcher for any ShareCardDocument variant. */
export function buildShareDocumentMetadata(doc: ShareCardDocument): string {
  return doc.mode === 'single'
    ? buildSingleShareMetadataPayload(doc.plugin, doc.options)
    : buildShareMetadataPayload(doc.plugins, doc.options)
}
