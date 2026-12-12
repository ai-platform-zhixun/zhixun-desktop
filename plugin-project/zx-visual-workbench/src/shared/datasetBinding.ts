import type { Block, DataBinding, DataSource, WorkbenchDoc } from './types'
import { datasetSnapshot, sourceSnapshot } from './datasetSnapshot.ts'
import { missingFields, queryBlock, type QueryResult } from './datasetQuery.ts'

export interface BindingPreview {
  block: Block
  binding: DataBinding
  issues: string[]
  before: string
  after: string
}

function summary(result: QueryResult): string {
  if (result.status !== 'ok') return result.diagnostics.join('、')
  const { category, value } = result.mapping
  if (!value) return result.total + ' 条'
  const first = result.rows[0]
  const label = category ? String(first[category] ?? '') + ' ' : ''
  const number = first[value]
  return label + (number == null ? '不可计算' : result.evidence.length ? (Number(number) * 100).toFixed(2) + '%' : String(number))
}

/** A trial is read-only. Callers must acknowledge the exact subset if any bindings fail. */
export function previewDatasetChange(doc: WorkbenchDoc, blocks: Block[], source: DataSource,
  options: { overrides?: Map<string, DataBinding>; filters?: (id: string) => Record<string, unknown> } = {}): BindingPreview[] {
  const next = sourceSnapshot(doc, source)
  const available = new Set(next.fields.map(field => field.fieldId))
  return blocks.map(block => {
    const old = datasetSnapshot(doc, block)
    const binding: DataBinding = { mapping: old.mapping, transforms: block.binding.transforms,
      ...options.overrides?.get(block.id), sourceId: source.id, datasetId: next.datasetId, version: next.version }
    delete binding.pending
    const filter = options.filters?.(block.id) ?? {}
    const before = queryBlock(doc, block, filter)
    const after = queryBlock(doc, { ...block, binding }, filter)
    const issues: string[] = []
    if (after.status !== 'ok' && after.status !== 'empty') issues.push(...after.diagnostics)
    if (after.status === 'empty') {
      const missing = missingFields(after.snapshot)
      if (missing.length) issues.push('缺少字段 · ' + missing.join('、'))
    }
    if (/^(?:ui\.)?(?:sortable-|filterable-)?table$/u.test(block.componentId) && old.status === 'ready') {
      const missing = (old.keyFields.length ? old.keyFields : old.fields.map(field => field.fieldId)).filter(key => !available.has(key))
      if (missing.length) issues.push('无法追溯明细，缺少' + missing.join('、'))
    }
    for (const key of Object.keys(before.filters)) {
      if (!Object.hasOwn(after.filters, key)) issues.push('无法保留筛选 · ' + key)
    }
    for (const link of doc.interactions) {
      if (!link.enabled || link.action.kind !== 'filter' || link.target !== block.id) continue
      const field = binding.mapping[link.action.field] ?? link.action.field
      if (!available.has(field) && !binding.transforms.some(step => 'as' in step && step.as === field)) issues.push('联动字段缺失 · ' + field)
    }
    if (['chart.pie', 'dsh-context.donut'].includes(block.componentId)
      && after.snapshot.transforms.some(step => step.op === 'ratioOfSums')) issues.push('各组分母独立，不能用饼图表示整体占比')
    return { block, binding, issues, before: summary(before), after: summary(after) }
  })
}
