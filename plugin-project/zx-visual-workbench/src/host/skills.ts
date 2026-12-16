/**
 * Bundled skill provider: registers the visual skills shipped in this
 * package's `skills/` directory with the platform skill registry, so plugin
 * installation installs the skills and removal removes them together.
 */

import { readFile } from 'node:fs/promises'
import { isAbsolute, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Context } from '@deepseek-ai/cordis'
import { BUNDLED_SKILL_RANK } from '@deepseek-ai/dsh-skill'

const SKILL_NAMES = [
  'visual-chart-builder',
  'visual-echarts-data',
  'visual-ui-builder',
  'visual-widget-builder',
  'visual-workbench-builder',
  'visual-workbench-session',
  'visual-workbench-draft',
  'visual-workbench-layout',
  'visual-workbench-selection',
  'visual-workbench-completion',
  'visual-workbench-canvas',
] as const

const PROVIDER = 'zx-visual-workbench'

interface SkillCandidateLike {
  name: string
  description: string
  invocation: { modelInvocable: boolean; userInvocable: boolean }
  provider: string
  source: 'bundled'
  rank: number
  resourceBase: { kind: 'directory'; path: string }
  locator: string
}

/** Reads the description from one SKILL.md's YAML frontmatter. */
function parseSkill(raw: string, path: string): { description: string; content: string } {
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(raw)
  if (frontmatter?.[1] === undefined) throw new Error(`zx-visual-workbench: ${path} has no YAML frontmatter`)
  const description = /^description:[ \t]*(.+)$/mu.exec(frontmatter[1])?.[1]?.trim()
  if (description === undefined || description === '') throw new Error(`zx-visual-workbench: ${path} has no description`)
  return { description, content: raw.slice(frontmatter[0].length).trim() }
}

type SkillRead =
  | { readonly kind: 'loaded'; readonly description: string; readonly content: string }
  | { readonly kind: 'failed'; readonly error: unknown; readonly persistent: boolean }

function persistentReadFailure(error: unknown): boolean {
  const code = error instanceof Error && 'code' in error ? error.code : undefined
  return code === 'ENOENT' || code === 'ENOTDIR'
}

/**
 * Registers the Visual Skills shipped with this plugin.
 * @param ctx - Context carrying the skill registry.
 * @param assetRoot - Absolute skills directory; defaults to the packaged `skills/`.
 */
export function registerBundledSkills(ctx: Context, assetRoot?: string): void {
  const root = assetRoot ?? fileURLToPath(new URL('../skills/', import.meta.url))
  if (!isAbsolute(root)) throw new Error('zx-visual-workbench: skill assetRoot must be an absolute directory')
  const reportedFailures = new Map<string, string>()
  async function readSkill(skillName: string, signal: AbortSignal | undefined): Promise<SkillRead> {
    const path = join(root, skillName, 'SKILL.md')
    let raw: string
    try {
      raw = await readFile(path, { encoding: 'utf8', signal })
    } catch (error) {
      if (signal?.aborted === true) throw error
      return failed(skillName, error, persistentReadFailure(error))
    }
    try {
      return { kind: 'loaded', ...parseSkill(raw, path) }
    } catch (error) {
      return failed(skillName, error, true)
    }
  }
  function failed(skillName: string, error: unknown, persistent: boolean): SkillRead {
    const failure = String(error)
    if (reportedFailures.get(skillName) !== failure) {
      reportedFailures.set(skillName, failure)
      ctx.logger.warn(`zx-visual-workbench: skill "${skillName}" is unavailable: ${failure}`)
    }
    return { kind: 'failed', error, persistent }
  }
  ctx.skills.registerProvider(control => ({
    name: PROVIDER,
    async list(options) {
      const reads = await Promise.all(SKILL_NAMES.map(async skillName => ({ skillName, read: await readSkill(skillName, options?.signal) })))
      const candidates: SkillCandidateLike[] = []
      for (const { skillName, read } of reads) {
        if (read.kind === 'failed') continue
        const directory = join(root, skillName)
        candidates.push({
          name: skillName,
          description: read.description,
          // The workbench owns these instructions. Keep them available to the model only.
          invocation: { modelInvocable: true, userInvocable: false },
          provider: PROVIDER,
          source: 'bundled',
          rank: BUNDLED_SKILL_RANK,
          resourceBase: { kind: 'directory', path: directory.split(sep).join('/') },
          locator: join(directory, 'SKILL.md'),
        })
      }
      return { candidates, complete: reads.every(({ read }) => read.kind === 'loaded' || read.persistent) }
    },
    async get(candidate, options) {
      const { rank: _rank, locator: _locator, ...summary } = candidate as SkillCandidateLike
      const read = await readSkill(candidate.name, options?.signal)
      if (read.kind === 'failed') {
        if (!read.persistent) throw read.error
        control.invalidate()
        return undefined
      }
      return { ...summary, content: read.content }
    },
  }))
}
