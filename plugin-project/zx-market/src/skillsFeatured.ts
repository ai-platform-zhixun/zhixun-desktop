/**
 * Shared built-in curated Agent Skills catalog (100 verified All Time picks
 * from skills.sh) and pure matching/formatting helpers.
 *
 * Dependency-free on purpose so both the Host (`dsh_skills_pro` Agent tool)
 * and the browser (`SkillsView` Featured sub-tab) read the exact same verified
 * catalog and matching logic without runtime scraping.
 * @module dsh-market-pro/skillsFeatured
 */

/** High-level discovery category for curated Agent Skills (aligned with Plugins). */
export type FeaturedSkillCategory =
  | 'agents-workflows'
  | 'developer-tools'
  | 'ui-experience'
  | 'web-browser'
  | 'knowledge-research'
  | 'integrations-sharing'
  | 'media-vision'

/** Ordered category list for filter controls and overview summaries. */
export const FEATURED_SKILL_CATEGORIES: readonly FeaturedSkillCategory[] = [
  'agents-workflows',
  'developer-tools',
  'ui-experience',
  'web-browser',
  'knowledge-research',
  'integrations-sharing',
  'media-vision',
]

const LEGACY_SKILL_CATEGORY_ALIASES: Readonly<Record<string, FeaturedSkillCategory>> = {
  workflow: 'agents-workflows',
  ai: 'agents-workflows',
  data: 'developer-tools',
  cloud: 'developer-tools',
  frontend: 'ui-experience',
  browser: 'web-browser',
  docs: 'knowledge-research',
  media: 'media-vision',
}

/** Normalize a skill category string (supporting unified keys and legacy aliases). */
export function normalizeFeaturedSkillCategory(raw: string): FeaturedSkillCategory | undefined {
  const key = raw.trim().toLowerCase()
  if ((FEATURED_SKILL_CATEGORIES as readonly string[]).includes(key)) {
    return key as FeaturedSkillCategory
  }
  return LEGACY_SKILL_CATEGORY_ALIASES[key]
}

/** One curated Agent Skill entry shipped with the plugin (sourced from skills.sh All Time). */
export interface FeaturedSkill {
  /** Stable identifier (`owner/repo/skillId`). */
  readonly id: string
  /** Skill identifier (`skillId` on skills.sh, used for CLI install flags). */
  readonly skillId: string
  /** Display & invocation name. */
  readonly name: string
  /** Verified GitHub repository slug (`owner/repo`). */
  readonly source: string
  /** GitHub commit at which the skill path was verified. */
  readonly commit: string
  /** Verified subdirectory path inside the repository containing `SKILL.md` (`""` for repo root). */
  readonly path: string
  /** Whether marked as official on skills.sh. */
  readonly official: boolean
  /** Curated discovery category. */
  readonly category: FeaturedSkillCategory
  /** All Time install count snapshot from skills.sh. */
  readonly installs: number
  readonly descriptionZh: string
  readonly descriptionEn: string
  readonly keywords?: readonly string[]
}

/** Source filter pill options on the Featured Skills sub-tab. */
export type FeaturedSkillOriginFilter = 'all' | 'official'

/** Curated 100 high-quality Agent Skills from skills.sh All Time (cleaned of spam clones). */
export const FEATURED_SKILLS: readonly FeaturedSkill[] = []

/** Build the GitHub URL pointing directly to this skill directory (or repo root). */
export function featuredSkillGithubUrl(item: Pick<FeaturedSkill, 'source' | 'path'>): string {
  if (item.path === '') return `https://github.com/${item.source}`
  const encodedPath = item.path.split('/').map(segment => encodeURIComponent(segment)).join('/')
  return `https://github.com/${item.source}/tree/HEAD/${encodedPath}`
}

/**
 * Verified numeric GitHub owner IDs for all curated skill publishers.
 *
 * `avatars.githubusercontent.com/<login>` returns GitHub's generic gray Octocat
 * silhouette for many GitHub Organizations (e.g. `vercel-labs`, `anthropics`,
 * `supabase`, `microsoft`, `cloudflare`, `heygen-com`), whereas the numeric
 * `/u/<id>?s=96&v=4` endpoint serves the actual organization/user logo directly
 * with no extra redirect hop.
 */
const FEATURED_SKILL_OWNER_AVATAR_IDS: Readonly<Record<string, string>> = {
  addyosmani: '110953',
  anthropics: '76263028',
  arvindrk: '7334372',
  'better-auth': '163827765',
  'browser-use': '192012301',
  cloudflare: '314135',
  convex: '81530787',
  coreyhaines31: '34802794',
  'currents-dev': '81007196',
  emilkowalski: '36730035',
  expo: '12504344',
  firebase: '1335026',
  firecrawl: '135057108',
  google: '1342004',
  googlechrome: '1778935',
  googleworkspace: '3708359',
  greensock: '2386673',
  'heygen-com': '65394575',
  intellectronica: '46264',
  juliusbrussee: '104168679',
  larksuite: '54944174',
  leonxlnx: '219127460',
  'mastra-ai': '149120496',
  mattpocock: '28293365',
  microsoft: '6154722',
  neondatabase: '77690634',
  nextlevelbuilder: '246974152',
  nrwl: '23692104',
  obra: '45416',
  obsidianmd: '65011256',
  pbakaus: '43004',
  prisma: '17219288',
  'remotion-dev': '85344006',
  scrapegraphai: '171017415',
  'shadcn-ui': '139895814',
  'solana-foundation': '58729655',
  spillwavesolutions: '195786054',
  squirrelscan: '252655516',
  stripe: '856813',
  supabase: '54469796',
  vercel: '14985020',
  'vercel-labs': '108547162',
  wshobson: '553618',
}

/** Return the direct numeric GitHub avatar URL for a curated skill's publisher, if known. */
export function featuredSkillIconUrl(item: Pick<FeaturedSkill, 'source'>): string | undefined {
  const owner = item.source.split('/')[0]?.toLowerCase() ?? ''
  const id = FEATURED_SKILL_OWNER_AVATAR_IDS[owner]
  return id !== undefined ? `https://avatars.githubusercontent.com/u/${id}?s=96&v=4` : undefined
}

/** Build the skills.sh detail page URL for a curated skill. */
export function featuredSkillSkillsShUrl(item: Pick<FeaturedSkill, 'source' | 'skillId'>): string {
  return `https://skills.sh/${item.source}/${encodeURIComponent(item.skillId)}`
}

/** Build the standard `npx skills add` CLI command for installing this skill. */
export function featuredSkillInstallCommand(item: Pick<FeaturedSkill, 'source' | 'skillId'>): string {
  return `npx skills add ${item.source} --skill ${item.skillId}`
}

/** Format a skills.sh All Time install count compactly (e.g. `4.5M`, `925K`). */
export function formatSkillInstalls(installs: number): string {
  if (!Number.isFinite(installs) || installs <= 0) return ''
  if (installs >= 1_000_000) return `${(installs / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (installs >= 1_000) return `${installs >= 100_000 ? Math.round(installs / 1_000) : (installs / 1_000).toFixed(1).replace(/\.0$/, '')}K`
  return String(Math.floor(installs))
}

/** Look up a curated skill by exact `id` (`owner/repo/skillId`) or case-insensitive `skillId`/`name`. */
export function findFeaturedSkillById(target: string): FeaturedSkill | undefined {
  const needle = target.trim().toLowerCase()
  if (needle === '') return undefined
  const exact = FEATURED_SKILLS.find(item => item.id.toLowerCase() === needle)
  if (exact !== undefined) return exact
  return FEATURED_SKILLS.find(item => item.skillId.toLowerCase() === needle || item.name.toLowerCase() === needle)
}

/** Whether a curated skill satisfies the official filter pill. */
export function matchesFeaturedSkillOrigin(item: FeaturedSkill, filter: FeaturedSkillOriginFilter): boolean {
  return filter === 'all' || item.official
}

/** Match a curated skill against category, official filter, and bilingual search query. */
export function matchesFeaturedSkill(
  item: FeaturedSkill,
  rawQuery: string,
  category: FeaturedSkillCategory | 'all',
  originFilter: FeaturedSkillOriginFilter = 'all',
): boolean {
  if (category !== 'all' && item.category !== category) return false
  if (!matchesFeaturedSkillOrigin(item, originFilter)) return false
  const query = rawQuery.trim().toLocaleLowerCase()
  if (query === '') return true
  const haystack = [
    item.name,
    item.skillId,
    item.source,
    item.path,
    item.category,
    item.descriptionZh,
    item.descriptionEn,
    ...(item.keywords ?? []),
  ].join(' ').toLocaleLowerCase()
  const terms = query.split(/\s+/).filter(Boolean)
  return terms.every(term => haystack.includes(term))
}

/** Exact lookup by canonical curated id (`owner/repo/skillId`), never falling back to bare names. */
export function findFeaturedSkillByExactId(id: string): FeaturedSkill | undefined {
  const needle = id.trim().toLowerCase()
  if (needle === '') return undefined
  return FEATURED_SKILLS.find(item => item.id.toLowerCase() === needle)
}

/**
 * Resolve a curated skill from verified GitHub provenance (`owner/repo` plus
 * skill name and optional `SKILL.md` subpath from `.skill-lock.json`).
 */
export function findFeaturedSkillBySource(
  source: string,
  skillName: string,
  skillPath?: string,
): FeaturedSkill | undefined {
  const repoNeedle = source.trim().toLowerCase()
  const nameNeedle = skillName.trim().toLowerCase()
  if (repoNeedle === '' || nameNeedle === '') return undefined
  const normalizedPath = skillPath === undefined
    ? undefined
    : skillPath
      .replace(/\\/g, '/')
      .replace(/^\/+|\/+$/g, '')
      .replace(/(?:^|\/)skill\.md$/i, '')
      .replace(/\/+$/, '')
      .toLowerCase()
  return FEATURED_SKILLS.find((item) => {
    if (item.source.toLowerCase() !== repoNeedle) return false
    if (item.name.toLowerCase() !== nameNeedle && item.skillId.toLowerCase() !== nameNeedle) return false
    if (normalizedPath !== undefined && normalizedPath !== item.path.replace(/^\/+|\/+$/g, '').toLowerCase()) {
      return false
    }
    return true
  })
}

/** Minimal shape of an installed local skill needed for featured matching. */
export interface InstalledSkillLike {
  readonly name: string
  readonly source?: string
  readonly sourceDirectory?: string
  readonly provider?: string
  /** Verified canonical curated id (`owner/repo/skillId`) resolved from on-disk provenance. */
  readonly featuredId?: string
}

/**
 * Match a curated skill against the session's currently available skills.
 *
 * Requires verified provenance (`featuredId`) so a custom local skill that
 * merely shares a generic name (e.g. `code-review`) is never misclaimed.
 */
export function findInstalledFeaturedSkill<T extends InstalledSkillLike>(
  item: Pick<FeaturedSkill, 'id'>,
  installed: readonly T[],
): T | null {
  const idNeedle = item.id.trim().toLowerCase()
  if (idNeedle === '') return null
  for (const skill of installed) {
    const current = skill.featuredId?.trim().toLowerCase() ?? ''
    if (current === idNeedle) return skill
  }
  return null
}

let featuredSkillById: Map<string, FeaturedSkill> | undefined

/**
 * The curated catalog item an installed skill matches, if any: resolved
 * strictly from verified provenance (`featuredId`), never by bare skill name.
 */
export function featuredForSkill(
  skill: Pick<InstalledSkillLike, 'featuredId'>,
): FeaturedSkill | undefined {
  if (featuredSkillById === undefined) {
    featuredSkillById = new Map(FEATURED_SKILLS.map(item => [item.id.toLowerCase(), item] as const))
  }
  const key = skill.featuredId?.trim().toLowerCase() ?? ''
  return key === '' ? undefined : featuredSkillById.get(key)
}

/**
 * Pure check whether an installed skill directory path sits strictly inside a
 * user/project `.dsh/skills/` or `.agents/skills/` root and is safe to offer
 * for deletion (never bundled, never `node_modules`, never the skills root).
 */
export function isDeletableSkillPath(sourcePath: string | undefined): boolean {
  if (typeof sourcePath !== 'string') return false
  const trimmed = sourcePath.trim()
  if (trimmed === '' || trimmed.length > 4096 || /[\u0000-\u001f]/.test(trimmed)) return false
  const normalized = trimmed.replace(/\\/g, '/').replace(/\/+$/, '')
  const isAbs = normalized.startsWith('/') || /^[A-Za-z]:\//.test(normalized)
  if (!isAbs) return false
  const segments = normalized.split('/').filter(Boolean)
  if (segments.length < 3) return false
  if (segments.some(seg => seg === '.' || seg === '..')) return false
  const lower = segments.map(seg => seg.toLowerCase())
  if (lower.includes('node_modules') || lower.some(seg => seg.endsWith('.asar'))) return false
  for (let i = 0; i < lower.length - 2; i += 1) {
    if ((lower[i] === '.dsh' || lower[i] === '.agents') && lower[i + 1] === 'skills') {
      return i + 2 < lower.length
    }
  }
  return false
}
