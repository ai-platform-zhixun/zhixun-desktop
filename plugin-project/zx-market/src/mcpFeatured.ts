/**
 * Shared built-in curated MCP server catalog and pure identity/filter rules.
 *
 * Dependency-free on purpose so both the Host (`dsh_mcp_pro` Agent tool and
 * Settings installer) and the browser (`McpView` Featured sub-tab) read the
 * exact same verified catalog and matching logic.
 * @module dsh-market-pro/mcpFeatured
 */

/** High-level discovery category for curated MCP servers (aligned with Plugins). */
export type FeaturedMcpCategory =
  | 'developer-tools'
  | 'knowledge-research'
  | 'web-browser'
  | 'media-vision'
  | 'integrations-sharing'
  | 'utilities'
  | 'agents-workflows'

/** Ordered category list for filter controls and overview summaries. */
export const FEATURED_MCP_CATEGORIES: readonly FeaturedMcpCategory[] = [
  'developer-tools',
  'knowledge-research',
  'web-browser',
  'media-vision',
  'integrations-sharing',
  'utilities',
  'agents-workflows',
]

const LEGACY_MCP_CATEGORY_ALIASES: Readonly<Record<string, FeaturedMcpCategory>> = {
  dev: 'developer-tools',
  docs: 'knowledge-research',
  search: 'web-browser',
  browser: 'web-browser',
  visual: 'media-vision',
  office: 'integrations-sharing',
  life: 'utilities',
  memory: 'agents-workflows',
}

/** Normalize an MCP category string (supporting unified keys and legacy aliases). */
export function normalizeFeaturedMcpCategory(raw: string): FeaturedMcpCategory | undefined {
  const key = raw.trim().toLowerCase()
  if ((FEATURED_MCP_CATEGORIES as readonly string[]).includes(key)) {
    return key as FeaturedMcpCategory
  }
  return LEGACY_MCP_CATEGORY_ALIASES[key]
}

/** One user-supplied value a curated server accepts or requires before starting. */
export interface FeaturedMcpInput {
  readonly key: string
  readonly where: 'env' | 'header' | 'arg'
  /** Optional CLI flag placed immediately before an `arg` value (e.g. `-a`, `-s`). */
  readonly flag?: string
  readonly labelZh: string
  readonly labelEn: string
  readonly descriptionZh?: string
  readonly descriptionEn?: string
  readonly placeholder?: string
  readonly secret?: boolean
  readonly required?: boolean
  /** Header value template around the user's input, e.g. `Bearer {}`. Defaults to `{}`. */
  readonly format?: string
  /** Optional direct URL where the user can obtain this key, token, or setup value. */
  readonly helpUrl?: string
}

/** One curated MCP server entry shipped with the plugin. */
export interface FeaturedMcpServer {
  readonly id: string
  readonly title: string
  readonly publisher: string
  /** GitHub `owner/repo` slug used for logo/avatar fallback. */
  readonly repo?: string
  /** Explicit logo URL when the project has a dedicated icon. */
  readonly icon?: string
  readonly homepage: string
  readonly category: FeaturedMcpCategory
  readonly descriptionZh: string
  readonly descriptionEn: string
  readonly keywords?: readonly string[]
  readonly transport: 'stdio' | 'streamable-http'
  readonly command?: string
  readonly args?: readonly string[]
  readonly env?: Readonly<Record<string, string>>
  /** Override the manager's default handshake budget for a slow cold start. */
  readonly startupTimeoutMs?: number
  readonly url?: string
  /** The approved connection template is available for viewing. */
  readonly managedTemplate?: boolean
  readonly headers?: Readonly<Record<string, string>>
  readonly inputs: readonly FeaturedMcpInput[]
}

/** Curated MCP servers verified for DSH's `stdio` and `streamable-http` manager. */
export const FEATURED_MCP_SERVERS: readonly FeaturedMcpServer[] = []

/** Look up one curated server by its canonical id (case-insensitive). */
export function findFeaturedMcpById(id: string): FeaturedMcpServer | undefined {
  const target = id.trim().toLowerCase()
  if (target === '') return undefined
  return FEATURED_MCP_SERVERS.find(item => item.id.toLowerCase() === target)
}

/** `uvx` options that consume the following argument (except `--from`, whose value is the package). */
const UV_VALUED_OPTS = new Set([
  '--with', '-w', '--with-editable', '--with-requirements', '-p', '--python', '--prerelease',
  '--index', '--index-url', '-i', '--extra-index-url', '--default-index',
  '--resolution', '--constraints', '-c', '--overrides',
])

const basenameLower = (command: string): string =>
  command.trim().replace(/^.*[\\/]/, '').replace(/\.(?:exe|cmd|bat)$/i, '').toLowerCase()

/**
 * Canonical identity key for an MCP server, independent of its configured
 * server name: normalized endpoint URL for HTTP, or `<runner> <package>`
 * (version tag stripped) for stdio.
 */
export function mcpIdentityKey(target: {
  readonly transport?: string
  readonly url?: string
  readonly command?: string
  readonly args?: readonly string[]
}): string {
  if (target.transport === 'streamable-http' || target.transport === 'http') {
    return (target.url ?? '').trim().toLowerCase().replace(/\/+$/, '')
  }
  if (target.transport !== 'stdio') return ''
  let cmd = basenameLower(target.command ?? '')
  let args = [...(target.args ?? [])]
  if (cmd === '') return ''
  // Unwrap Windows `cmd /c <command> ...` wrappers so static/manual rows still match.
  if (cmd === 'cmd' && args.length >= 2 && /^\/[ck]$/i.test(args[0]!)) {
    cmd = basenameLower(args[1]!)
    args = args.slice(2)
  }
  const isUv = cmd === 'uvx'
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]!.trim()
    if (isUv && UV_VALUED_OPTS.has(arg)) {
      i += 1
      continue
    }
    if (arg === '' || arg.startsWith('-') || arg === 'run' || arg === 'dlx') continue
    const at = arg.lastIndexOf('@')
    const pkg = at > 0 ? arg.slice(0, at) : arg
    return `${cmd} ${pkg.toLowerCase()}`
  }
  return cmd
}

/** Pick an available server name within DSH's 1–32 char grammar (`id`, `id-2`, …). */
export function pickAvailableServerName(baseId: string, taken: ReadonlySet<string>): string {
  const clean = baseId.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'mcp-server'
  if (!taken.has(clean)) return clean
  for (let suffix = 2; suffix < 1000; suffix += 1) {
    const tail = `-${suffix}`
    const candidate = `${clean.slice(0, 32 - tail.length)}${tail}`
    if (!taken.has(candidate)) return candidate
  }
  return clean
}

/** Quick runtime/auth facet for narrowing the curated MCP directory. */
export type FeaturedMcpRuntimeFilter = 'all' | 'no-key' | 'http' | 'npx' | 'uvx'

/** Whether a curated server matches a quick runtime/auth filter. */
export function matchesFeaturedRuntime(item: FeaturedMcpServer, filter: FeaturedMcpRuntimeFilter): boolean {
  switch (filter) {
    case 'all': return true
    case 'no-key': return !item.inputs.some(input => input.required === true && input.secret === true)
    case 'http': return item.transport === 'streamable-http'
    case 'npx': return item.transport === 'stdio' && item.command === 'npx'
    case 'uvx': return item.transport === 'stdio' && item.command === 'uvx'
  }
}

/** Whether a curated server matches the active category filter and search text. */
export function matchesFeaturedMcp(
  item: FeaturedMcpServer,
  query: string,
  category: FeaturedMcpCategory | 'all',
  runtime: FeaturedMcpRuntimeFilter = 'all',
): boolean {
  if (category !== 'all' && item.category !== category) return false
  if (!matchesFeaturedRuntime(item, runtime)) return false
  const needle = query.trim().toLocaleLowerCase()
  if (needle === '') return true
  const haystack = [
    item.id,
    item.title,
    item.publisher,
    item.descriptionZh,
    item.descriptionEn,
    ...(item.keywords ?? []),
    item.command ?? '',
    ...(item.args ?? []),
    item.url ?? '',
  ].join(' ').toLocaleLowerCase()
  const terms = needle.split(/\s+/).filter(Boolean)
  return terms.every(term => haystack.includes(term))
}

/** Short runtime label shown on curated MCP cards (`HTTP`, `npx`, `uvx`, …). */
export function featuredRuntimeBadge(item: FeaturedMcpServer): string {
  if (item.transport === 'streamable-http') return 'HTTP'
  return item.command ?? 'stdio'
}

/** Preview target line shown in the curated detail dialog (command line or URL). */
export function featuredTargetPreview(item: FeaturedMcpServer): string {
  if (item.transport === 'streamable-http') return item.url ?? ''
  return [item.command ?? '', ...(item.args ?? [])].filter(part => part !== '').join(' ')
}

/** Whether any input on this curated server is required before saving. */
export function hasRequiredInputs(item: FeaturedMcpServer): boolean {
  return item.inputs.some(input => input.required === true)
}

/** Whether any input on this curated server is a secret credential. */
export function hasSecretInputs(item: FeaturedMcpServer): boolean {
  return item.inputs.some(input => input.secret === true)
}
