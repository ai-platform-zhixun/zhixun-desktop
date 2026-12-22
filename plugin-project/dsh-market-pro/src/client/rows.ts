/**
 * The row rules: which catalog rows a filter keeps, and what an installed
 * row's badge says.
 *
 * A plain module for the same reason {@link ../client/owned.ts | owned.ts} is
 * one — these are decisions, not rendering, and `node --test` cannot import a
 * `.tsx` at all (it strips types but does not transform JSX). Logic that lives
 * beside the markup is logic that can only be checked through a React tree, so
 * it lives here and the section imports it.
 */
import type { MarketCategory, MarketFeatured, MarketFeaturedEntry, MarketInstalledPackage, MarketPlugin, MarketSkill } from '../contract.ts'
import { catalogItemCompatibility } from './compatCopy.ts'

/** Optional host-compatibility filter passed to catalog row helpers. */
export interface MarketCompatFilterOptions {
  readonly compatibleOnly?: boolean
  readonly dshVersion?: string
}

/**
 * Whether a catalog plugin has at least one target compatible with `dshVersion`
 * (or carries no DSH engine constraints / no known Host version).
 */
export function isCompatibleCatalogItem(item: Pick<MarketPlugin, 'installInfo'>, dshVersion: string | undefined): boolean {
  return catalogItemCompatibility(item, dshVersion) === undefined
}

/**
 * The category chip that selects the installed set instead of a catalog
 * category. The catalog's own keys are slugs from the shortlist, so a value
 * carrying a colon cannot collide with one.
 */
export const INSTALLED_FILTER = 'dsh:installed'

/** The category chip that selects DSH's built-in official/experimental bundles. */
export const OFFICIAL_EXPERIMENTAL_FILTER = 'dsh:official-experimental'

/** The category chip that selects repositories newly approved in the previous calendar month. */
export const LAST_MONTH_FILTER = 'dsh:last-month'

/** Card-state key for a review launched from the shared installation result panel. */
export const SELF_CARD_KEY = 'dsh:self'

/** Card-state key for a review launched from the installed-package view. */
export function installedReviewCardKey(packageName: string): string {
  return `dsh:review:${packageName}`
}

/** Sort order for the All catalog view. */
export type MarketSort = 'active' | 'stars' | 'updated'

const DAY_MS = 86_400_000
const ACTIVE_DECAY_DAYS = 30
const ACTIVE_DECAY_EXPONENT = 1.5
const ISO_DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/

function daysInMonth(year: number, month: number): number {
  if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31
}

function safeStars(stars: number): number {
  return Number.isFinite(stars) && stars > 0 ? stars : 0
}

function parseDayMs(value: string): number {
  const match = ISO_DAY_PATTERN.exec(value)
  if (match !== null) {
    const year = Number(match[1])
    const month = Number(match[2])
    const day = Number(match[3])
    if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return Number.NaN
    return Date.UTC(year, month - 1, day)
  }
  return Date.parse(value)
}

function pushedDayOf(value: string): string {
  const match = ISO_DAY_PATTERN.exec(value)
  if (match !== null) {
    const year = Number(match[1])
    const month = Number(match[2])
    const day = Number(match[3])
    if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return ''
    return value.slice(0, 10)
  }
  const ms = Date.parse(value)
  if (!Number.isFinite(ms)) return ''
  const date = new Date(ms)
  const year = date.getUTCFullYear()
  if (year < 0 || year > 9999) return ''
  return `${String(year).padStart(4, '0')}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

function formatPreviousYearMonth(year: number, month1To12: number): string {
  if (!Number.isInteger(year) || !Number.isInteger(month1To12) || month1To12 < 1 || month1To12 > 12) return ''
  const prevYear = month1To12 === 1 ? year - 1 : year
  const prevMonth = month1To12 === 1 ? 12 : month1To12 - 1
  if (prevYear < 0 || prevYear > 9999) return ''
  return `${String(prevYear).padStart(4, '0')}-${String(prevMonth).padStart(2, '0')}`
}

/** Return the previous calendar month (`YYYY-MM`) relative to a Date or date string, or `''` if invalid. */
export function previousCalendarMonth(reference: Date | string = new Date()): string {
  if (reference instanceof Date) {
    if (!Number.isFinite(reference.getTime())) return ''
    return formatPreviousYearMonth(reference.getFullYear(), reference.getMonth() + 1)
  }
  const trimmed = reference.trim()
  if (trimmed === '') return ''
  const match = ISO_DAY_PATTERN.exec(trimmed)
  if (match !== null) {
    const year = Number(match[1])
    const month = Number(match[2])
    const day = Number(match[3])
    if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return ''
    return formatPreviousYearMonth(year, month)
  }
  const ms = Date.parse(trimmed)
  if (!Number.isFinite(ms)) return ''
  const parsed = new Date(ms)
  return formatPreviousYearMonth(parsed.getUTCFullYear(), parsed.getUTCMonth() + 1)
}

function groupCategoryCounts(items: readonly MarketPlugin[]): MarketCategory[] {
  const groups = new Map<string, MarketCategory>()
  for (const item of items) {
    const previous = groups.get(item.category)
    groups.set(item.category, {
      key: item.category,
      zh: item.categoryZh,
      en: item.categoryEn,
      count: (previous?.count ?? 0) + 1,
    })
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
}

/**
 * Filter catalog repositories newly approved during the previous calendar month,
 * falling back to the month before `fetchedAt` for stale offline snapshots.
 */
export function lastMonthCatalogWindow(
  items: readonly MarketPlugin[],
  fetchedAt = '',
  now: Date = new Date(),
): {
  readonly month: string
  readonly items: readonly MarketPlugin[]
  readonly categories: readonly MarketCategory[]
  readonly isFallback: boolean
} {
  const primaryMonth = previousCalendarMonth(now)
  const filterMonth = (month: string): MarketPlugin[] =>
    month === '' ? [] : items.filter(item => item.addedAt?.startsWith(`${month}-`) === true)
  let month = primaryMonth
  let matched = filterMonth(primaryMonth)
  if (matched.length === 0 && fetchedAt !== '') {
    const fallbackMonth = previousCalendarMonth(fetchedAt)
    if (fallbackMonth !== '' && fallbackMonth !== primaryMonth) {
      const fallbackMatched = filterMonth(fallbackMonth)
      if (fallbackMatched.length > 0) {
        month = fallbackMonth
        matched = fallbackMatched
      }
    }
  }
  return { month, items: matched, categories: groupCategoryCounts(matched), isFallback: month !== primaryMonth }
}

function compareDesc(a: string, b: string): number {
  return a === b ? 0 : b > a ? 1 : -1
}

/** Combine repository stars with update recency, sinking archived or disabled repositories. */
export function activeHeatScore(item: MarketPlugin, referenceMs: number): number {
  const stars = safeStars(item.stars)
  if (item.archived || item.disabled || stars === 0 || !Number.isFinite(referenceMs)) return 0
  const pushedMs = parseDayMs(item.pushedAt)
  if (!Number.isFinite(pushedMs)) return 0
  const ageDays = Math.max(0, (referenceMs - pushedMs) / DAY_MS)
  return stars / ((1 + ageDays / ACTIVE_DECAY_DAYS) ** ACTIVE_DECAY_EXPONENT)
}

/** Sort rows for the All catalog view by active popularity, stars, or update date. */
export function sortMarketRows(items: readonly MarketPlugin[], sort: MarketSort, referenceAt = ''): MarketPlugin[] {
  if (items.length <= 1) return [...items]
  if (sort === 'stars') {
    return items
      .map(item => ({ item, stars: safeStars(item.stars), day: pushedDayOf(item.pushedAt) }))
      .sort((a, b) =>
        b.stars - a.stars
        || compareDesc(a.day, b.day)
        || a.item.fullName.localeCompare(b.item.fullName))
      .map(entry => entry.item)
  }
  if (sort === 'updated') {
    return items
      .map(item => ({ item, stars: safeStars(item.stars), day: pushedDayOf(item.pushedAt) }))
      .sort((a, b) =>
        compareDesc(a.day, b.day)
        || b.stars - a.stars
        || a.item.fullName.localeCompare(b.item.fullName))
      .map(entry => entry.item)
  }
  const parsedRef = referenceAt === '' ? Number.NaN : parseDayMs(referenceAt)
  const referenceMs = Number.isFinite(parsedRef) ? parsedRef : Date.now()
  return items
    .map(item => ({
      item,
      inactive: item.archived || item.disabled ? 1 : 0,
      score: activeHeatScore(item, referenceMs),
      day: pushedDayOf(item.pushedAt),
      stars: safeStars(item.stars),
    }))
    .sort((a, b) =>
      a.inactive - b.inactive
      || b.score - a.score
      || compareDesc(a.day, b.day)
      || b.stars - a.stars
      || a.item.fullName.localeCompare(b.item.fullName))
    .map(entry => entry.item)
}

/** Compact star/download metric formatting (`1998` → `2.0k`, `12400` → `12k`). */
export function formatCompactCount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  const rounded = Math.round(value)
  if (rounded < 1_000) return String(rounded)
  return `${(rounded / 1_000).toFixed(rounded < 10_000 ? 1 : 0)}k`
}

/** `1998` → `2.0k`: a card has room for the magnitude, not the digits. */
export function starCount(stars: number): string {
  return formatCompactCount(stars)
}

/** Whether one row survives the current query and category filter. */
export function matches(item: MarketPlugin, query: string, category: string, english: boolean): boolean {
  if (category !== '' && item.category !== category) return false
  if (query === '') return true
  const haystack = `${item.fullName} ${item.name} ${item.packageName ?? ''} ${item.titleZh ?? ''} ${item.titleEn ?? ''} ${item.keywords?.join(' ') ?? ''} ${item.installInfo?.targets.map(t => t.install).join(" ") ?? ""} ${item.installInfo?.tasks.join(" ") ?? ""} ${item.description} ${item.descriptionEn ?? ''} ${english ? item.categoryEn : item.categoryZh} ${item.language}`
    .toLocaleLowerCase()
  return query.split(/\s+/).every(word => haystack.includes(word))
}

/**
 * Picks surviving the query and optional subscription category, in published
 * order. Legacy editorial reasons remain searchable alongside row fields.
 */
export function featuredRows(
  featured: MarketFeatured | undefined,
  query: string,
  english: boolean,
  category = '',
  compat: MarketCompatFilterOptions = {},
): readonly MarketFeaturedEntry[] {
  if (featured === undefined) return []
  const filterCompat = compat.compatibleOnly === true && Boolean(compat.dshVersion)
  return featured.entries.filter(entry =>
    matches({ ...entry.item, description: `${entry.item.description} ${entry.reason}` }, query, category, english)
    && (!filterCompat || isCompatibleCatalogItem(entry.item, compat.dshVersion)))
}

let lastFeaturedShuffleSeed: number | undefined

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), state | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 0x1_0000_0000
  }
}

/** Generate an unsigned 32-bit random seed, guaranteed distinct from `previous` when supplied. */
export function createShuffleSeed(previous?: number): number {
  let seed: number
  const cryptoObj = globalThis.crypto
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    seed = cryptoObj.getRandomValues(new Uint32Array(1))[0]! >>> 0
  } else {
    seed = Math.floor(Math.random() * 0x1_0000_0000) >>> 0
  }
  if (previous !== undefined && seed === (previous >>> 0)) {
    seed = (seed + 1) >>> 0
  }
  return seed
}

/** Return a fresh non-repeating 32-bit seed for each market open. */
export function nextFeaturedShuffleSeed(): number {
  lastFeaturedShuffleSeed = createShuffleSeed(lastFeaturedShuffleSeed)
  return lastFeaturedShuffleSeed
}

/** Deterministically Fisher-Yates shuffle entries using `seed` without mutating the input array. */
export function shuffleFeaturedEntries<T>(entries: readonly T[], seed: number): T[] {
  if (entries.length <= 1) return [...entries]
  const copy = [...entries]
  const nextFloat = mulberry32(seed)
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextFloat() * (i + 1))
    const tmp = copy[i]!
    copy[i] = copy[j]!
    copy[j] = tmp
  }
  return copy
}

/**
 * The rows the All view filters. A pick the shortlist does not carry is still
 * something the legacy market can install, so a search reaches it too.
 * Schema 3 keeps the repository list distinct from subscription packages.
 */
export function marketRows(items: readonly MarketPlugin[], featured: MarketFeatured | undefined, query: string): readonly MarketPlugin[] {
  if (query === '' || featured === undefined || featured.categories !== undefined) return items
  const listed = new Set(items.map(item => item.fullName.toLowerCase()))
  return [...items, ...featured.entries.map(entry => entry.item).filter(item => !listed.has(item.fullName.toLowerCase()))]
}

/**
 * Count how many plugins in the full catalog match the query across all
 * categories, so narrowed scopes can tell the user whether widening to All
 * will yield results.
 */
export function allCatalogMatchCount(
  items: readonly MarketPlugin[],
  featured: MarketFeatured | undefined,
  query: string,
  english: boolean,
  compat: MarketCompatFilterOptions = {},
): number {
  const rows = marketRows(items, featured, query)
  const filterCompat = compat.compatibleOnly === true && Boolean(compat.dshVersion)
  if (query === '' && !filterCompat) return rows.length
  let count = 0
  for (const item of rows) {
    if ((query === '' || matches(item, query, '', english))
      && (!filterCompat || isCompatibleCatalogItem(item, compat.dshVersion))) {
      count += 1
    }
  }
  return count
}

/**
 * How a row can be installed, from the same two sources the install button
 * reads: the publisher's `install_status` when the feed carries one (schema 3),
 * otherwise the parsed packages block. A row that claims a command target the
 * wire pass could not validate is treated as uninstallable, never as a
 * clickable install that would fail later.
 */
export function installState(item: MarketPlugin): 'command' | 'manual' | 'none' {
  const status = item.installStatus ?? item.installInfo?.mode ?? 'none'
  if (status === 'manual') return item.installInfo?.mode === 'manual' ? 'manual' : 'none'
  if (status === 'command') {
    return item.installInfo?.mode === 'command' && item.installInfo.targets.length > 0 ? 'command' : 'none'
  }
  return 'none'
}

/** Whether the card offers anything beyond a GitHub link. */
export function hasInstallTarget(item: MarketPlugin): boolean {
  return installState(item) !== 'none'
}

/** Stable card identity across repository and package lists, including monorepos. */
export function marketKey(item: MarketPlugin): string {
  if (item.packageName && item.localVersion) return `package:${item.packageName}@${item.localVersion}`
  return item.packageName ? `package:${item.packageName}` : `repo:${item.fullName}`
}

/** Paginate a complete result set; filtering and counts always use all results. */
export function pageOf<T>(items: readonly T[], requested: number, size = 50) {
  const pages = Math.max(1, Math.ceil(items.length / size))
  const current = Math.min(requested, pages - 1)
  const offset = current * size
  return { items: items.slice(offset, offset + size), current, pages, total: items.length,
    start: items.length ? offset + 1 : 0, end: Math.min(offset + size, items.length) }
}

/** Whether one skill survives the current query (including optional curated card copy). */
export function matchesSkill(skill: MarketSkill, query: string, extra: readonly string[] = []): boolean {
  const needle = query.trim().toLocaleLowerCase()
  if (needle === '') return true
  const haystack = [
    skill.name,
    skill.description,
    skill.whenToUse,
    skill.provider,
    skill.source ?? '',
    skill.sourceDirectory ?? '',
    ...extra,
  ].join(' ').toLocaleLowerCase()
  return needle.split(/\s+/).every(word => haystack.includes(word))
}

/** The status a package row shows, from its own live facts. */
export function stateOf(item: MarketInstalledPackage): 'readFailed' | 'incompatible' | 'notRunning' | 'unregistered' | 'disabled' | 'failed' | 'running' | 'installed' {
  if (item.error !== '') return 'readFailed'
  if (item.hostError?.code === 'incompatible-version') return 'incompatible'
  if (item.hostError !== undefined && item.bundleEnabled !== false && !item.entries.some(entry => entry.enabled)) {
    return 'notRunning'
  }
  if (item.unregistered) return 'unregistered'
  if (item.bundleEnabled === false) return 'disabled'
  // A bundle whose patch declares no entry rows is neither running nor
  // stopped — installed, with nothing live to report.
  if (item.entries.length === 0) return 'installed'
  if (!item.enabled) return 'disabled'
  if (!item.entries.some(entry => entry.enabled)) return 'installed'
  return item.entries.some(entry => entry.phase === 'failed') ? 'failed' : 'running'
}
