import type { Block, DataSource, DatasetField, DatasetSnapshot, MetricDefinition, TransformOp, WorkbenchDoc } from './types'
import { isRecord } from './schema.ts'

export type { DatasetSnapshot } from './types'

export function isSampleDataset(source: DataSource): boolean {
  return source.classification === 'sample' || source.dataset?.status === 'sample'
}

export function hasBusinessData(doc: WorkbenchDoc): boolean {
  return doc.dataSources.some(source => source.rows.length > 0 && !isSampleDataset(source))
}

const text = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''
const aggregations = ['sum', 'count', 'countDistinct', 'avg', 'min', 'max']
const periods = ['day', 'month', 'quarter', 'year']

function validStep(step: TransformOp): boolean {
  if (!isRecord(step)) return false
  switch (step.op) {
    case 'filter': return text(step.field) && typeof step.equals === 'string'
    case 'sort': return text(step.field) && ['asc', 'desc'].includes(step.order)
    case 'aggregate': return typeof step.groupField === 'string' && text(step.valueField) && aggregations.includes(step.fn)
      && (step.as === undefined || text(step.as))
    case 'dateBucket': return text(step.field) && text(step.as) && periods.includes(step.unit)
    case 'timeRange': return text(step.field) && [step.from, step.to].every(item => !item || typeof item === 'string' && Number.isFinite(Date.parse(item)))
    case 'ratio': return text(step.field) && text(step.as)
    case 'ratioOfSums': return text(step.numerator) && text(step.denominator) && text(step.as) &&
      (step.groupField === undefined || text(step.groupField) && step.groupField !== step.as)
    case 'format': return text(step.field) && text(step.as) && ['number', 'percent', 'date'].includes(step.pattern)
    case 'fill': return text(step.field) && typeof step.value === 'string'
    case 'limit': return Number.isSafeInteger(step.count) && step.count >= 0
    default: return false
  }
}

function validMetric(metric: MetricDefinition): boolean {
  return isRecord(metric) && text(metric.metricId) && text(metric.label)
    && (metric.operation === 'ratioOfSums' ? text(metric.numerator) && text(metric.denominator)
      : (metric.operation === 'ratio' || aggregations.includes(metric.operation)) && text(metric.field))
    && (metric.filters === undefined || Array.isArray(metric.filters) && metric.filters.every(item =>
      isRecord(item) && text(item.field) && typeof item.equals === 'string'))
    && (metric.nulls === undefined || ['reject', 'exclude'].includes(metric.nulls))
    && (metric.unit === undefined || typeof metric.unit === 'string')
    && (metric.zeroDenominator === undefined || metric.zeroDenominator === 'reject')
}

function validField(field: DatasetField): boolean {
  return isRecord(field) && text(field.fieldId) && text(field.label)
    && ['number', 'text', 'boolean', 'date'].includes(field.type)
    && ['dimension', 'measure', 'key', 'time'].includes(field.role)
    && (field.type !== 'date' || text(field.timeZone) && periods.includes(field.period ?? ''))
    && (field.unit === undefined || typeof field.unit === 'string') && typeof field.nullable === 'boolean'
}

/** Reject unrecognised operations on both persistence paths. Missing inputs are repairable in the editor. */
export function validateDatasetDocument(doc: WorkbenchDoc): void {
  const versions = new Set<string>()
  for (const source of doc.dataSources) {
    const meta = source.dataset
    if (meta === undefined) continue
    if (!isRecord(meta) || !text(meta.datasetId) || !text(meta.version)
      || meta.status !== undefined && !['sample', 'ready', 'pending', 'unreadable'].includes(meta.status)
      || meta.grain !== undefined && !text(meta.grain)
      || meta.keyFields !== undefined && (!Array.isArray(meta.keyFields) || !meta.keyFields.every(text) || new Set(meta.keyFields).size !== meta.keyFields.length)
      || meta.fields !== undefined && (!Array.isArray(meta.fields) || !meta.fields.every(validField)
        || new Set(meta.fields.map(field => field.fieldId)).size !== meta.fields.length)
      || meta.metrics !== undefined && (!Array.isArray(meta.metrics) || !meta.metrics.every(validMetric)
        || new Set(meta.metrics.map(metric => metric.metricId)).size !== meta.metrics.length)) throw new Error('数据集版本、字段或指标定义有误')
    const key = JSON.stringify([meta.datasetId, meta.version])
    if (versions.has(key)) throw new Error('数据集版本重复，请共用同一份记录')
    versions.add(key)
  }
  for (const page of doc.pages) for (const { binding } of page.blocks) {
    if (binding.datasetId !== undefined && !text(binding.datasetId) || binding.version !== undefined && !text(binding.version)
      || !binding.transforms.every(validStep)) throw new Error('数据绑定或计算步骤无效，请检查配置或升级数图工作台')
  }
}

/** Version fallback for documents that predate dataset metadata. Equal row counts do not imply equal data. */
export function datasetVersion(source: Pick<DataSource, 'rows' | 'fields'>): string {
  let hash = 2166136261
  for (const item of [source.fields ?? [], ...source.rows]) {
    const serialized = JSON.stringify(item)
    for (let index = 0; index < serialized.length; index++) hash = Math.imul(hash ^ serialized.charCodeAt(index), 16777619)
  }
  return 'v-' + (hash >>> 0).toString(16).padStart(8, '0')
}

function columns(source: DataSource): DatasetField[] {
  const declared = new Map(source.dataset?.fields?.map(field => [field.fieldId, field]))
  const names = new Set([...declared.keys(), ...(source.fields ?? [])])
  for (const row of source.rows) for (const key of Object.keys(row)) names.add(key)
  return [...names].map(fieldId => {
    const field = declared.get(fieldId)
    if (field) return field
    const values = source.rows.map(row => row[fieldId]).filter(value => value != null && value !== '')
    const type = !values.length ? 'text'
      : values.every(value => typeof value === 'number' || typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) ? 'number'
      : values.every(value => typeof value === 'boolean') ? 'boolean'
      : values.every(value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/u.test(value) && Number.isFinite(Date.parse(value))) ? 'date' : 'text'
    return { fieldId, label: fieldId, type, nullable: values.length !== source.rows.length,
      role: source.dataset?.keyFields?.includes(fieldId) ? 'key' : type === 'number' ? 'measure' : type === 'date' ? 'time' : 'dimension',
      ...(type === 'date' ? { timeZone: 'UTC', period: 'day' as const } : {}) }
  })
}

export function sourceSnapshot(doc: Pick<WorkbenchDoc, 'id'>, source: DataSource): DatasetSnapshot {
  const meta = source.dataset
  return {
    datasetId: meta?.datasetId ?? doc.id + ':' + source.id,
    version: meta?.version ?? datasetVersion(source),
    status: source.classification === 'sample' ? 'sample' : source.classification === 'pending' ? 'pending' : meta?.status ?? 'ready',
    grain: meta?.grain ?? '记录', keyFields: meta?.keyFields ?? [], fields: columns(source),
    metrics: meta?.metrics ?? [], rows: source.rows, name: source.name, mapping: {}, transforms: [],
  }
}

export function datasetSnapshot(doc: WorkbenchDoc, block: Block): DatasetSnapshot {
  const { binding, draftExample } = block
  const source = doc.dataSources.find(entry => entry.id === binding.sourceId)
  const pending = binding.pending || source?.classification === 'pending' || source?.dataset?.status === 'pending'
  if (pending && draftExample?.rows.length && !source?.rows.length && !binding.version && !binding.datasetId) {
    return { ...sourceSnapshot(doc, { kind: 'inline', id: 'draft:' + block.id, name: block.title || '效果示意',
      classification: 'sample', rows: draftExample.rows }), mapping: draftExample.mapping, transforms: binding.transforms }
  }
  const snapshot = sourceSnapshot(doc, source ?? { kind: 'inline', id: binding.sourceId, name: binding.sourceId, rows: [] })
  const mismatch = binding.datasetId !== undefined && binding.datasetId !== snapshot.datasetId
    || binding.version !== undefined && binding.version !== snapshot.version
  return { ...snapshot, mapping: binding.mapping, transforms: binding.transforms,
    status: mismatch || !source ? 'unreadable' : pending ? 'pending' : snapshot.status }
}
