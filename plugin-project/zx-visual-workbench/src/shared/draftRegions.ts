import { isRecord } from './schema'
import type { Block } from './types'

export interface DraftRegion {
  id: string
  title: string
  request: string
  blockIds: string[]
  dependencies: string[]
  suggestions: string[]
  question?: { id: string; text: string; options: string[] }
}

const label = (s: unknown): s is string => typeof s === 'string' && !!s.trim() && s.length <= 2400
const labels = (list: unknown): list is string[] => Array.isArray(list) && list.length <= 24 && list.every(label)

export function validRegions(value: unknown): value is DraftRegion[] {
  if (!Array.isArray(value) || value.length > 24) return false
  const ids = new Set<string>()
  return value.every(r => {
    if (!isRecord(r) || !label(r.id) || ids.has(r.id) || !label(r.title) || !label(r.request)
      || !labels(r.blockIds) || !labels(r.dependencies) || !labels(r.suggestions)) return false
    ids.add(r.id)
    const q = r.question
    return q === undefined ? r.blockIds.length > 0 : isRecord(q) && label(q.id) && label(q.text)
      && labels(q.options) && new Set(q.options).size === q.options.length && q.options.length >= 2 && q.options.length <= 4
  })
}

export function regionsFor(blocks: Block[], previous: DraftRegion[] = [], request: string, pending?: unknown): DraftRegion[] {
  const regions: DraftRegion[] = blocks.map(block => {
    const saved = previous.find(r => r.blockIds.includes(block.id))
    const title = block.title || block.componentId
    return { id: saved?.id ?? 'area-' + block.id, title, request: saved?.request || request || title,
      dependencies: saved?.dependencies ?? [], suggestions: saved?.suggestions ?? [], blockIds: [block.id] }
  })
  if (pending === undefined) return regions.concat(previous.filter(r => r.question && !regions.some(item => item.title === r.title)))
  if (isRecord(pending)) {
    const next = { id: 'pending', request: request || pending.title, title: pending.title, dependencies: [], suggestions: [],
      blockIds: [], question: { id: 'scope', text: pending.question, options: pending.options } }
    const result = [...regions, next]
    if (validRegions(result)) return result
  }
  throw new Error('待确认区域需要标题、问题和二至四个不同的选项。')
}

export function guidedTravel(text: string) {
  return /本季度/u.test(text) && /出差人次/u.test(text) && /各省/u.test(text) && /部门人均出差次数/u.test(text)
    && /一步一步|一步步|逐区/u.test(text) && !/全员|实际出差|出过差|全体|在册|不要|暂不|仅|只用|国外|费用|明细|柱状|折线/u.test(text)
}
