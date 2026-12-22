import { isRecord } from './schema'
import type { Block } from './types'

export interface TravelFacts {
  roster: { 员工编号: string; 部门: string }[]
  events: { 出差编号: string; 员工编号: string; 省份: string; 出发日期: string }[]
}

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

export function validTravel(value: unknown): boolean {
  if (!isRecord(value) || !label(value.mapId) || !isRecord(value.facts)) return false
  if (value.rankingId !== undefined && (!label(value.rankingId) || value.rankingId === value.mapId
    || !['all', 'active'].includes(String(value.population)))) return false
  const { roster, events } = value.facts
  if (!Array.isArray(roster) || !roster.length || roster.length > 36 || !Array.isArray(events) || !events.length || events.length > 36) return false
  const people = new Set(roster.map(r => r?.员工编号))
  return people.size === roster.length && roster.every(r => isRecord(r) && label(r.员工编号) && label(r.部门))
    && new Set(events.map(r => r?.出差编号)).size === events.length
    && events.every(r => isRecord(r) && label(r.出差编号) && people.has(r.员工编号) && label(r.出发日期) && label(r.省份))
}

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
    const title = block.title || block.componentId
    const saved = previous.find(r => r.blockIds.includes(block.id))
      ?? (blocks.filter(item => item.title === title).length === 1 ? previous.find(r => r.question && r.title === title) : undefined)
    return { id: saved?.id ?? 'area-' + block.id, title, request: saved?.request || request || title,
      dependencies: saved?.dependencies ?? [], suggestions: saved?.suggestions ?? [], blockIds: [block.id] }
  })
  if (pending === undefined) return regions.concat(previous.filter(r => r.question && !regions.some(item => item.title === r.title)))
  if (isRecord(pending)) {
    const prior = previous.find(r => r.question && r.title === pending.title && !regions.some(item => item.id === r.id))
    let id = prior?.id ?? 'pending'
    while (regions.some(r => r.id === id)) id += '-next'
    const next = { id, request: prior?.request || request || pending.title, title: pending.title,
      dependencies: prior?.dependencies ?? [], suggestions: prior?.suggestions ?? [],
      blockIds: [], question: { id: id + '-scope', text: pending.question, options: pending.options } }
    const result = [...regions, next]
    if (validRegions(result)) return result
  }
  throw new Error('待确认区域需要标题、问题和二至四个不同的选项。')
}

export function guidedTravel(text: string) {
  return text.indexOf('各省') < text.indexOf('部门人均出差次数') && /本季度/u.test(text) && /出差人次/u.test(text) && /各省/u.test(text) && /部门人均出差次数/u.test(text)
    && /一步一步|一步步|逐区/u.test(text) && !/全员|实际出差|出过差|全体|在册|不要|暂不|仅|只用|国外|费用|明细|柱状|折线/u.test(text)
}
