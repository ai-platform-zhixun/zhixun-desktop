import { areaPrompt, isDraftBatchFill, pendingDesignAreas } from '../shared/designFlow'
import { assembleDesign, prepareDesign } from './progressive-design'
import { normalizeDraftViews, DraftAreaError } from './draft-view'
import { readStoryboard } from '../shared/draftStoryboard'
import { guidedTravel } from '../shared/draftRegions'
import { summarizeTravel, travelFacts, populationChoice } from './draft-facts'
import { regionsFor } from '../shared/draftRegions'
import { readFile } from 'node:fs/promises'
import { VIZ_EVENT_TYPES, type Interaction, type InteractionAction, type VizEventType } from '../shared/events'
import { isRecord, type LocalText, type SchemaNode } from '../shared/schema'
import { componentSizeLimits, constrainComponentSize, sceneRects } from '../shared/canvasGeometry'
import { DRAFT_PLANS, focusTravelDraftSlots, inferDraftPlanId, type DraftPlanId } from '../shared/draftPlans'
import { draftCardTitles, draftWorkTitle } from '../shared/draftTitles'
import { indexDraftExampleRows, validateDraftExample } from '../shared/draftExamples'
import { hasBusinessData } from '../shared/datasetSnapshot'
import { isDraftRelation } from '../shared/draftRelations'
import { distinctValues } from '../shared/transforms'
import type { Block, DataSource, Page, TransformOp, WorkbenchDoc } from '../shared/types'
import { allowsWorkbenchComponent, DEVELOPMENT_DIAGRAM_MESSAGE, isDevelopmentDiagramRequest } from '../shared/workbenchScope'
import { StoreError } from './projects'
import { requiredText, type SessionArtifactStore } from './session-artifacts'
import { resolveSessionTable, type Row, type SessionInput, type SourceTable } from './session-tables'
import { instantiateBusinessTemplate } from './business-templates'
import { prepareDraftExamples } from './draft-examples'
import { aggregateDraftRows, resolveDraftAggregations } from './draft-aggregation'
import { checkDraftConsistency } from './draft-consistency'
import { layoutDraftBlocks } from './draft-layout'
import { getDraftComponentGuidance, inferDraftPurpose, mentionsInternationalGeography, type DraftComponentGuidance, type DraftComponentVariant } from '../shared/draftComponentGuidance'
import { ADD_DRAFT_BLOCK, DRAFT_COMPONENT_ALIASES, draftActionText, draftCardRename, prohibitsDraftEdit, readDraftEdit, REMOVE_DRAFT_BLOCK, REPLACE_DRAFT_BLOCK,
  replacesDraftComposition, requestsDraftCardOperation, type DraftCardAction, type DraftEdit } from './gallery-draft-intent'

export interface CatalogComponent {
  id: string
  kind: string
  name: LocalText
  description: LocalText
  version: string
  fields: { key: string; role: string; required: boolean; multiple?: boolean; label: LocalText }[]
  events: { type: VizEventType; payload: string }[]
  suggestedMapping: Record<string, string>
  propsSchema?: SchemaNode
  styleSchema?: SchemaNode
  draftGuidance?: DraftComponentGuidance
  draftVariants?: DraftComponentVariant[]
  sampleReferences?: { variant?: string; title: LocalText; difference: LocalText }[]
}

let catalog: CatalogComponent[] | undefined

export async function loadCatalog(): Promise<CatalogComponent[]> {
  if (catalog === undefined) {
    const data: unknown = JSON.parse(await readFile(new URL('./assets/component-catalog.json', import.meta.url), 'utf8'))
    if (!Array.isArray(data)) throw new StoreError('unavailable', '组件目录暂不可用。')
    catalog = data as CatalogComponent[]
  }
  return catalog
}

function invalidFields(message: string): never {
  throw new StoreError('invalid-fields', message)
}

function draftAssumptions(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 8) throw new StoreError('bad-request', '草稿最多支持 8 项可调整建议。')
  return [...new Set(value.map(item => requiredText(item, '草稿建议')))]
}

function textRecord(value: unknown, label: string): Record<string, string> {
  if (!isRecord(value) || Object.values(value).some(item => typeof item !== 'string' || item.trim() === '' || item.length > 4096)) {
    invalidFields(`${label} 必须是角色名与真实字段名的映射。`)
  }
  return value as Record<string, string>
}

function validatedTransforms(value: unknown, sourceFields: readonly string[]): { transforms: TransformOp[]; fields: string[] } {
  const fields = new Set(sourceFields)
  if (value === undefined) return { transforms: [], fields: [...fields] }
  if (!Array.isArray(value) || value.length > 20) invalidFields('每个组件最多支持 20 条数据变换。')
  const requireField = (field: unknown): string => {
    if (typeof field !== 'string' || !fields.has(field)) invalidFields('数据变换引用了不存在的字段。')
    return field
  }
  const transforms = value.map((step): TransformOp => {
    if (!isRecord(step)) return invalidFields('数据变换格式无效。')
    switch (step.op) {
      case 'filter':
        if (typeof step.equals === 'string') return { op: 'filter', field: requireField(step.field), equals: step.equals }
        break
      case 'sort':
        if (step.order === 'asc' || step.order === 'desc') return { op: 'sort', field: requireField(step.field), order: step.order }
        break
      case 'aggregate': {
        const fn = step.fn
        if (fn !== 'sum' && fn !== 'avg' && fn !== 'count' && fn !== 'countDistinct' && fn !== 'min' && fn !== 'max') break
        const groupField = requireField(step.groupField)
        const valueField = requireField(step.valueField)
        if (valueField === groupField) invalidFields('聚合字段应与分组字段不同。')
        fields.clear()
        fields.add(groupField).add(valueField)
        return { op: 'aggregate', groupField, valueField, fn }
      }
      case 'ratioOfSums': {
        const groupField = step.groupField === undefined ? undefined : requireField(step.groupField)
        const numerator = requireField(step.numerator)
        const denominator = requireField(step.denominator)
        const as = requiredText(step.as, '变换输出字段')
        if (as === groupField || ['__proto__', 'constructor', 'prototype'].includes(as)) invalidFields('比率输出字段与分组冲突或名称无效。')
        fields.clear()
        if (groupField) fields.add(groupField)
        fields.add(as)
        return { op: 'ratioOfSums', ...(groupField ? { groupField } : {}), numerator, denominator, as }
      }
      case 'timeRange':
        if ((step.from === undefined || (typeof step.from === 'string' && Number.isFinite(Date.parse(step.from))))
          && (step.to === undefined || (typeof step.to === 'string' && Number.isFinite(Date.parse(step.to))))) {
          return { op: 'timeRange', field: requireField(step.field), ...(step.from === undefined ? {} : { from: step.from }), ...(step.to === undefined ? {} : { to: step.to }) }
        }
        break
      case 'dateBucket':
      case 'ratio':
      case 'format': {
        const field = requireField(step.field)
        const as = requiredText(step.as, '变换输出字段')
        if (['__proto__', 'constructor', 'prototype'].includes(as)) invalidFields('变换输出字段为保留字段。')
        fields.add(as)
        if (step.op === 'dateBucket' && (step.unit === 'day' || step.unit === 'month' || step.unit === 'quarter' || step.unit === 'year')) {
          return { op: 'dateBucket', field, as, unit: step.unit }
        }
        if (step.op === 'ratio') return { op: 'ratio', field, as }
        if (step.op === 'format' && (step.pattern === 'number' || step.pattern === 'date' || step.pattern === 'percent')) return { op: 'format', field, as, pattern: step.pattern }
        break
      }
      case 'fill':
        if (typeof step.value === 'string') return { op: 'fill', field: requireField(step.field), value: step.value }
        break
      case 'limit':
        if (typeof step.count === 'number' && Number.isInteger(step.count) && step.count > 0 && step.count <= 5000) return { op: 'limit', count: step.count }
        break
    }
    return invalidFields('数据变换的操作或参数无效。')
  })
  return { transforms, fields: [...fields] }
}

function numeric(value: unknown): boolean {
  return (typeof value === 'number' && Number.isFinite(value))
    || (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value)))
}

function draftProps(component: CatalogComponent, props: unknown): Record<string, unknown> {
  if (!component.propsSchema) return (props ?? {}) as Record<string, unknown>
  if (component.id === 'chart.bar' && isRecord(props) && props.sampleSigned === true) {
    const { sampleSigned, ...config } = props
    return { ...checkedConfig(config, component.propsSchema, '组件属性'), sampleSigned }
  }
  return checkedConfig(props, component.propsSchema, '组件属性')
}

const EXACT_CHARTS = /(?:只(?:做|要|用|需|放|放入|包含|保留)|仅(?:做|用|放|需|保留|包含)|单(?:图|张)|(?:一|1)张[^。\n]{0,16}(?:图|图表)数图|\b(?:only|single)\b|\b(?:one|two|three)\b[^.!?]{0,24}\b(?:chart|plot)\b)/iu
const SINGLE_DRAFT_VIEW = /(?:^|[，,。；;！？?!\n])\s*(?:我)?(?:只|仅|就)(?:看|要|放|留|画|做|展示)?(?:这|那)?(?:一|1)张\s*(?:图表|图|表格|表)?\s*(?=$|[，,。；;！？?!\n])/u
const OPTIONAL_CHART = /(?:不要|先别|无需|不需|不(?:用|放|选|加|包含|保留)|排除|可选|可考虑|\b(?:not|without|avoid|exclude|optional|maybe)\b)/iu
const draftText = (value: string) => value.normalize('NFKC').toLowerCase().trim()

function explicitDraftCharts(prompt: string, catalog: readonly CatalogComponent[], exactLabel = false) {
  const text = draftText(exactLabel ? prompt : draftActionText(prompt))
  const lowerNames = (name: LocalText) => [name.zh, name.en]
  if (exactLabel) {
    const byId = catalog.find(component => draftText(component.id) === text)
    if (byId) return [{ componentId: byId.id, variant: undefined }]
    const components = catalog.filter(component => !component.id.startsWith('dsh-context.'))
    const hasLabel = (names: readonly string[]) => names.some(name => draftText(name) === text)
    const variants = components.flatMap(component => (component.draftVariants ?? [])
      .filter(variant => hasLabel([`${component.id}:${variant.id}`, ...lowerNames(variant.name), ...(variant.aliases ?? []),
        `${component.name.zh}（${variant.name.zh}）`, `${component.name.en} (${variant.name.en})`]))
      .map(variant => ({ componentId: component.id, variant: variant.id })))
    if (variants.length) return variants.length === 1 ? variants : []
    const defaults = components.filter(component => hasLabel([...lowerNames(component.name), ...(DRAFT_COMPONENT_ALIASES[component.id] ?? [])]))
    return defaults.length === 1 ? [{ componentId: defaults[0].id, variant: undefined }] : []
  }
  const matches = catalog.filter(component => !component.id.startsWith('dsh-context.')).flatMap(component => [
    { componentId: component.id, variant: undefined, names: [component.id, ...lowerNames(component.name), ...(DRAFT_COMPONENT_ALIASES[component.id] ?? [])] },
    ...(component.draftVariants ?? []).map(variant => ({ componentId: component.id, variant: variant.id,
      names: [`${component.id}:${variant.id}`, ...lowerNames(variant.name), ...(variant.aliases ?? [])] })),
  ]).flatMap(({ names, ...choice }) => names.map(draftText)
    .filter(name => /[\p{Script=Han}]/u.test(name) ? name.length >= 2 : name.length >= 3 && /[\s.:]/u.test(name))
    .flatMap(name => {
      const index = text.indexOf(name)
      if (index < 0) return []
      const end = index + name.length
      if (/^[a-z0-9]/u.test(name) && /[a-z0-9]/u.test(text[index - 1] ?? '') ||
          /[a-z0-9]$/u.test(name) && /[a-z0-9]/u.test(text[end] ?? '') && !/^s\b/u.test(text.slice(end))) return []
      const clause = text.slice(0, index).split(/[，,。；;\n]|但(?:是)?|而是|\b(?:but|instead)\b/u).at(-1) ?? ''
      if (OPTIONAL_CHART.test(clause)) return []
      return [{ ...choice, index, end }]
    })).sort((left, right) => (right.end - right.index) - (left.end - left.index) || Number(Boolean(right.variant)) - Number(Boolean(left.variant)))
  const selected: typeof matches = []
  for (const match of matches) {
    if (!selected.some(entry => entry.index < match.end && match.index < entry.end)) selected.push(match)
  }
  return selected.sort((left, right) => left.index - right.index).map(({ componentId, variant }) => ({ componentId, variant }))
}

function completeDraftCharts(charts: readonly unknown[], required: ReturnType<typeof explicitDraftCharts>, exact: boolean) {
  const available = [...charts]
  const locked = required.map(pick => {
    const index = available.findIndex(layer => isRecord(layer) && layer.componentId === pick.componentId
      && (!pick.variant || layer.variant === pick.variant || !layer.variant))
    const existing = index < 0 ? undefined : available.splice(index, 1)[0]
    return { ...isRecord(existing) ? existing : {}, ...pick,
      ...(!pick.variant && isRecord(existing) && existing.variant ? { variant: existing.variant } : {}) }
  })
  if (exact) return locked
  const bindingKey = (example: unknown): string | undefined => {
    if (!isRecord(example) || typeof example.dataset !== 'string' || !isRecord(example.mapping)) return
    const { aggregate, mapping } = example
    const fieldRoles = Object.entries(mapping).sort(([left], [right]) => left.localeCompare(right))
    const measure = isRecord(aggregate)
      ? [aggregate.groupBy, aggregate.value, aggregate.denominator, aggregate.method, aggregate.percentage]
      : fieldRoles
    return JSON.stringify([example.dataset, measure])
  }
  const used = new Map<string, Set<string>>()
  for (const layer of locked) {
    if (!('example' in layer)) continue
    const key = bindingKey(layer.example)
    if (key === undefined) continue
    const keys = used.get(layer.componentId) ?? new Set()
    keys.add(key)
    used.set(layer.componentId, keys)
  }
  const extra = available.filter(layer => {
    if (!isRecord(layer) || typeof layer.componentId !== 'string' ||
        !required.some(pick => pick.componentId === layer.componentId)) return true
    const key = bindingKey(layer.example)
    const keys = used.get(layer.componentId)
    if (!keys || key === undefined || keys.has(key)) return false
    keys.add(key)
    return true
  })
  return [...locked, ...extra].slice(0, 12)
}

function simplifyDraftCharts(charts: readonly unknown[], requiredCount: number, catalog: readonly CatalogComponent[], semantic?: boolean) {
  const signatures = new Set<string>()
  return charts.filter((chart, index) => {
    if (!isRecord(chart) || typeof chart.componentId !== 'string') return true
    const component = catalog.find(entry => entry.id === chart.componentId)
    if (!component) return true
    const variant = component.draftVariants?.find(entry => entry.id === chart.variant)
    const props = { ...(isRecord(chart.props) ? chart.props : {}), ...variant?.props }
    const title = typeof chart.title === 'string' ? draftText(chart.title).replace(/[\s\p{P}]+/gu, '') : ''
    const guidance = getDraftComponentGuidance(component.id, props)
    const purpose = chart.role === 'detail' && guidance.purposes.includes('details') ? 'details'
      : inferDraftPurpose(typeof chart.title === 'string' ? chart.title : '')
    const role = purpose ?? guidance.purposes[0]
    // Two views can have the same caption but compare different fields, populations or formulas.
    const example = isRecord(chart.example) ? chart.example : undefined
    const bindings = example && typeof example.dataset === 'string' ? [
      example.dataset,
      isRecord(example.mapping) ? Object.entries(example.mapping).sort(([a], [b]) => a.localeCompare(b)) : [],
      isRecord(example.aggregate) ? Object.entries(example.aggregate).sort(([a], [b]) => a.localeCompare(b)) : [],
    ] : []
    const signature = JSON.stringify([role, title || component.id, ...bindings])
    const keep = index < requiredCount || !signatures.has(signature) && (semantic || !purpose
      || purpose === 'overview' && component.kind === 'chart' || guidance.purposes.includes(purpose))
    if (keep) signatures.add(signature)
    return keep
  })
}

function registeredPresentationSettings(value: unknown, schema: SchemaNode | undefined): unknown {
  return isRecord(value) && schema?.type === 'object'
    ? Object.fromEntries(Object.entries(value).filter(([key]) => Object.hasOwn(schema.properties, key)))
    : value
}

function makeBlock(value: unknown, index: number, count: number, table: SourceTable, catalog: readonly CatalogComponent[], pending = false,
  examples?: ReturnType<typeof indexDraftExampleRows>, suggestedPresentation = false): { block: Block; component: CatalogComponent } {
  if (!isRecord(value)) throw new StoreError('bad-request', '组件配置应为对象。')
  const componentId = requiredText(value.componentId, '组件 ID')
  const component = catalog.find(item => item.id === componentId)
  if (component === undefined) throw new StoreError('unknown-component', `组件 ${componentId} 未注册。`)
  const mapping = textRecord(value.mapping ?? {}, '组件字段')
  const { transforms, fields } = validatedTransforms(value.transforms, table.fields)
  for (const field of component.fields) {
    if (!pending && field.required && mapping[field.key] === undefined) invalidFields(`组件 ${componentId} 需要字段角色 ${field.key}。`)
  }
  for (const [key, expression] of Object.entries(mapping)) {
    const role = component.fields.find(field => field.key === key)
    if (!role && !['category', 'value', 'time', 'series', 'label', 'relation', 'size', 'group', 'detail'].includes(key)) {
      invalidFields(`组件 ${componentId} 没有字段角色 ${key}。`)
    }
    const columns = fields.includes(expression) ? [expression] : expression.split(/[,，、;；]/u).map(field => field.trim())
    const multiple = role?.multiple === true || (key === 'detail' && componentId.includes('table'))
    if ((columns.length > 1 && !multiple) || columns.some(field => !fields.includes(field))) invalidFields(`字段 ${expression} 不存在或该角色不支持多字段。`)
    if (component.kind === 'chart' && (role?.role === 'value' || role?.role === 'size' || role?.role === 'weight') && transforms.length === 0) {
      for (const column of columns) {
        const cells = table.rows.map(row => row[column]).filter(cell => cell !== '' && cell !== null && cell !== undefined)
        if (cells.length === 0 || cells.some(cell => !numeric(cell))) invalidFields(`字段 ${column} 需要提供有效数值。`)
        if ((componentId === 'dsh-context.donut' || componentId === 'chart.pie') && cells.some(cell => Number(cell) < 0)) {
          invalidFields(`饼图与环形图的数值字段 ${column} 不能包含负值。`)
        }
      }
    }
  }
  if (value.props !== undefined && !isRecord(value.props) || value.style !== undefined && !isRecord(value.style)) {
    throw new StoreError('bad-request', '组件属性与样式必须是对象。')
  }
  const variant = pending && value.variant !== undefined ? component.draftVariants?.find(entry => entry.id === value.variant) : undefined
  if (pending && value.variant !== undefined && !variant && !suggestedPresentation) {
    throw new StoreError('bad-request', `组件 ${componentId} 没有该变体。`)
  }
  const appearance = suggestedPresentation ? registeredPresentationSettings(value.props, component.propsSchema) : value.props
  const decoration = suggestedPresentation ? registeredPresentationSettings(value.style, component.styleSchema) : value.style
  if (suggestedPresentation && componentId === 'process.flow-chart' && isRecord(appearance)) {
    if (appearance.direction === 'TB' || appearance.direction === 'vertical') appearance.direction = 'TD'
    if (appearance.direction === 'horizontal') appearance.direction = 'LR'
  }
  const config = variant ? { ...isRecord(appearance) ? appearance : {}, ...variant.props } : appearance
  const props = pending ? draftProps(component, config) : (value.props ?? {}) as Record<string, unknown>
  const style = pending && component.styleSchema ? checkedConfig(decoration, component.styleSchema, '组件样式') : (decoration ?? {}) as Record<string, unknown>
  const title = value.title === undefined ? component.name.zh : requiredText(value.title, '组件名称')
  const example = pending && isRecord(value.example) && typeof value.example.dataset === 'string'
    ? validateDraftExample({
      rows: aggregateDraftRows(examples?.get(value.example.dataset), value.example.aggregate, title),
      mapping: value.example.mapping,
    }, component.fields, componentId) : undefined
  const category = example?.mapping.category
  if (componentId === 'chart.line' && example && category) {
    const series = example.mapping.series
    const points = new Set(example.rows.map(row => JSON.stringify([
      String(row[category] ?? ''), series ? String(row[series] ?? '') : '',
    ])))
    if (points.size !== example.rows.length) {
      throw new StoreError('invalid-draft-example', `「${title}」在同一横轴分类和系列有多个数值。请先按口径汇总，或提供能区分数据的系列。`)
    }
  }
  const order = isRecord(value.example) && isRecord(value.example.aggregate) ? value.example.aggregate.order : undefined
  if (example && category && (componentId === 'chart.line' || componentId === 'chart.bar' && order === undefined) &&
    example.rows.every(row =>
      typeof row[category] === 'string' && /^\d{4}-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?$/u.test(row[category]))) {
    example.rows.sort((left, right) => String(left[category]).localeCompare(String(right[category])))
  }
  if (pending && componentId === 'process.gantt' && value.example !== undefined && !example) {
    throw new StoreError('invalid-draft-example', `「${title}」甘特图需要任务名、开始日期和结束日期三列。请将日期拆为两列，使用 YYYY-MM-DD，分别映射到 time 和 detail，并确保结束日期不早于开始日期。`)
  }
  if (pending && isRecord(value.example) && isRecord(value.example.aggregate)) {
    const { method } = value.example.aggregate
    if ((componentId === 'chart.pie' || componentId === 'dsh-context.donut') && (method === 'ratio' || method === 'average')) {
      throw new StoreError('invalid-draft-example', `「${title}」各组分别计算的比率或均值不能直接相加。请保留原指标，改用比较图或表格。`)
    }
    if (componentId === 'chart.scatter' && !example) {
      throw new StoreError('invalid-draft-example', `「${title}」散点图需同一条记录的 x 和 y。已有数值列时直接映射。要用同一行计算比值时使用 row-ratio，并把 y 映射到 output。`)
    }
  }
  if (pending && isRecord(value.example) && value.example.aggregate !== undefined && !example) {
    if (isRecord(value.example.aggregate) && value.example.aggregate.method === 'total') {
      throw new StoreError('invalid-draft-example', `「${title}」的 total 只返回一个数值字段。请选择只要求 value 的单指标组件（如 ui.metric-card），并将 value 映射到 aggregate.output。`)
    }
    throw new StoreError('invalid-draft-example', `「${title}」请把组件字段映射到 aggregate.groupBy 和 aggregate.output，并选择合适的组件角色。`)
  }
  return { component, block: {
    id: `block-${index + 1}`, componentId, title,
    x: count === 1 ? 0 : index % 2 * 6, y: Math.floor(index / 2) * 5, w: count === 1 ? 12 : 6, h: 5,
    props, style,
    binding: { sourceId: 'session-source', mapping, transforms },
    ...(example ? { draftExample: example } : {}),
  } }
}

function nameDraftCards(components: readonly ReturnType<typeof makeBlock>[], plan: DraftPlanId, topic?: string): Block[] {
  const titles = draftCardTitles(components.map(({ block, component }) => ({ ...block,
    componentNames: [component.name.zh, component.name.en, ...(component.draftVariants ?? []).flatMap(variant => [variant.name.zh, variant.name.en])],
  })), plan, 'zh', topic)
  return components.map(({ block }, index) => ({ ...block, title: titles[index] ?? block.title }))
}

function interactionAction(value: unknown, fields: readonly string[]): InteractionAction {
  if (!isRecord(value)) throw new StoreError('bad-request', '联动动作必须是对象。')
  if (value.kind === 'filter') {
    const field = requiredText(value.field, '联动筛选字段')
    if (!fields.includes(field)) invalidFields('联动筛选引用了不存在的数据字段。')
    return { kind: 'filter', field, valueFrom: requiredText(value.valueFrom, '事件取值字段') }
  }
  if (value.kind === 'selection') return { kind: 'selection', valueFrom: requiredText(value.valueFrom, '事件取值字段') }
  if (value.kind === 'drilldown') return { kind: 'drilldown', dimensionFrom: requiredText(value.dimensionFrom, '下钻字段') }
  if (value.kind === 'refresh') return { kind: 'refresh' }
  throw new StoreError('bad-request', '组件组支持 filter、selection、drilldown 和 refresh 联动。')
}

function groupLinks(value: unknown, definitions: ReturnType<typeof makeBlock>[], fields: readonly string[]): Interaction[] {
  if (value !== undefined) {
    if (!Array.isArray(value) || value.length > 64) throw new StoreError('bad-request', '最多支持 64 条组件联动。')
    return value.map((link, index) => {
      if (!isRecord(link) || !Number.isInteger(link.source) || !Number.isInteger(link.target)
        || typeof link.source !== 'number' || typeof link.target !== 'number') throw new StoreError('bad-request', '组件联动需要从 1 开始的源和目标序号。')
      const source = definitions[link.source - 1]
      const target = definitions[link.target - 1]
      const event = link.event as VizEventType
      if (source === undefined || target === undefined || !VIZ_EVENT_TYPES.includes(event)
        || !source.component.events.some(item => item.type === event)) throw new StoreError('bad-request', '组件联动使用了不可用的组件或事件。')
      return { id: `link-${index + 1}`, source: source.block.id, target: target.block.id, event, action: interactionAction(link.action, fields), enabled: true }
    })
  }
  return definitions.flatMap(({ block, component }) => {
    const role = ['category', 'label'].find(key => block.binding.mapping[key] !== undefined)
    if (role === undefined) return []
    const field = block.binding.mapping[role]
    if (field === undefined || !fields.includes(field)) return []
    const event = ['selection', 'click'].find(type => component.events.some(item => item.type === type && item.payload.includes(role))) as VizEventType | undefined
    const hover = component.events.some(item => item.type === 'hover' && item.payload.includes(role))
    return definitions.filter(target => target.block.id !== block.id).flatMap(({ block: target }): Interaction[] => {
      const links: Interaction[] = []
      if (event !== undefined) links.push({ id: `${block.id}-${target.id}-${event}`, source: block.id, target: target.id, event, action: { kind: 'filter', field, valueFrom: role }, enabled: true })
      if (hover) links.push({ id: `${block.id}-${target.id}-hover`, source: block.id, target: target.id, event: 'hover', action: { kind: 'selection', valueFrom: role }, enabled: true })
      return links
    })
  })
}

function tableSource(id: string, name: string, table: SourceTable): DataSource {
  return { id, name, kind: 'inline', rows: table.rows, fields: table.fields, provenance: table.provenance }
}

const EMPLOYEE_PEOPLE = 'ds-ep-people'
const EMPLOYEE_KPI = 'ds-ep-kpi'
const EMPLOYEE_EDU = 'ds-ep-edu'
const EMPLOYEE_NAME = 'name'
const EMPLOYEE_KEY = 'employeeKey'
const REQUIRED_EMPLOYEE_FIELDS: Record<string, string[]> = {
  [EMPLOYEE_PEOPLE]: [EMPLOYEE_NAME], [EMPLOYEE_KPI]: ['metric', 'value'], [EMPLOYEE_EDU]: ['education', 'headcount'],
  'ds-ep-perf': ['quarter', 'score'], 'ds-ep-ability': ['dimension', 'score'], 'ds-ep-achieve': ['project', 'achievement'],
  'ds-ep-engagement': ['month', 'investIndex'], 'ds-ep-career': ['time', 'label'], 'ds-ep-evidence': ['label', 'detail'],
}

function employeeTable(id: string, raw: SourceTable, knownFields: string[], input: unknown): SourceTable {
  const required = REQUIRED_EMPLOYEE_FIELDS[id] ?? []
  const overrides = textRecord(input ?? {}, '员工数据字段')
  for (const [field, from] of Object.entries(overrides)) {
    if (!knownFields.includes(field) || !raw.fields.includes(from)) invalidFields(`人员数据字段 ${field} 或来源字段 ${from} 不存在。`)
  }
  const pairs = knownFields.map(field => [field, overrides[field] ?? field] as const).filter(([, source]) => raw.fields.includes(source))
  for (const field of required) if (!pairs.some(([name]) => name === field)) invalidFields(`${id} 缺少必需字段 ${field}。`)
  const rows = raw.rows.map(row => Object.fromEntries(pairs.map(([key, source]) => [key, row[source] ?? null])))
  if (required.some(field => rows.every(row => String(row[field] ?? '').trim() === ''))) invalidFields(`${id} 的必需字段没有数据。`)
  if (id === EMPLOYEE_PEOPLE && rows.some(row => String(row[EMPLOYEE_NAME] ?? '').trim() === '')) invalidFields('每条员工记录都需要姓名。')
  return { rows, fields: pairs.map(([key]) => key), provenance: raw.provenance }
}

function identityText(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''
}

function indexEmployeeRoster(table: SourceTable) {
  const usesId = table.fields.includes('empId')
  const byKey = new Set<string>()
  const byId = new Map<string, string>()
  const byName = new Map<string, string | null>()
  const rows = table.rows.map(row => {
    const name = identityText(row[EMPLOYEE_NAME])
    const key = usesId ? identityText(row.empId) : name
    if (key === '' || byKey.has(key)) invalidFields(usesId ? '员工名册的工号必须完整且唯一。' : '名册包含重名员工。请提供唯一工号 empId。')
    byKey.add(key)
    if (usesId) byId.set(key, key)
    byName.set(name, byName.has(name) ? null : key)
    return { ...row, [EMPLOYEE_KEY]: key }
  })
  return { roster: { ...table, rows, fields: [...table.fields, EMPLOYEE_KEY] }, byId, byName }
}

function joinEmployeeSupplement(sourceId: string, table: SourceTable, identities: ReturnType<typeof indexEmployeeRoster>): SourceTable {
  const usesId = table.fields.includes('empId')
  if (!usesId && !table.fields.includes(EMPLOYEE_NAME)) return table
  const rows = table.rows.map(row => {
    const key = usesId ? identities.byId.get(identityText(row.empId)) : identities.byName.get(identityText(row[EMPLOYEE_NAME]))
    if (key === undefined || key === null) invalidFields(`${sourceId} 含未匹配或重名的员工记录。请按名册提供唯一工号 empId。`)
    return { ...row, [EMPLOYEE_KEY]: key }
  })
  return { ...table, rows, fields: [...table.fields, EMPLOYEE_KEY] }
}

function deriveEmployeeSources(people: SourceTable): Map<string, SourceTable> {
  const result = new Map<string, SourceTable>()
  const provenance = { kind: 'derived' as const, sourceId: EMPLOYEE_PEOPLE }
  const education = distinctValues(people.rows, 'education').map(value => ({
    education: value, headcount: people.rows.filter(row => row.education === value).length,
  }))
  if (education.length > 0) result.set(EMPLOYEE_EDU, { rows: education, fields: ['education', 'headcount'], provenance })
  const rows: Row[] = []
  if (distinctValues(people.rows, 'status').length > 0) {
    rows.push({ metric: '在岗人数', value: people.rows.filter(row => ['在岗', 'active'].includes(String(row.status).toLowerCase())).length })
  }
  for (const [field, metric] of [['annualScore', '年度绩效均分'], ['annualAchievements', '本年成果数'], ['trainingHours', '培训学时']] as const) {
    const values = people.rows.map(row => row[field]).filter(numeric).map(Number)
    if (values.length === 0) continue
    const sum = values.reduce((left, right) => left + right, 0)
    rows.push({ metric, value: field === 'annualScore' ? sum / values.length : sum })
  }
  if (rows.length > 0) result.set(EMPLOYEE_KPI, { rows, fields: ['metric', 'value'], provenance })
  return result
}

async function employeeDoc(input: Record<string, unknown>, table: SourceTable, owner: SessionInput, store: SessionArtifactStore, template: WorkbenchDoc): Promise<WorkbenchDoc> {
  const expected = new Map(template.dataSources.map(source => [source.id, [...new Set([...(source.fields ?? []), ...source.rows.flatMap(row => Object.keys(row))])]]))
  const sources = new Map<string, SourceTable>()
  const rawPeople = employeeTable(EMPLOYEE_PEOPLE, table, [...expected.get(EMPLOYEE_PEOPLE) ?? [], 'annualScore', 'annualAchievements', 'trainingHours'], input.employeeFields)
  const identities = indexEmployeeRoster(rawPeople)
  const people = identities.roster
  sources.set(EMPLOYEE_PEOPLE, people)
  for (const [id, derived] of deriveEmployeeSources(people)) sources.set(id, derived)
  const supplements = input.employeeTables ?? []
  if (!Array.isArray(supplements) || supplements.length > 8) throw new StoreError('bad-request', '最多可提供八张员工补充数据表。')
  const specified = new Set<string>([EMPLOYEE_PEOPLE])
  for (const item of supplements) {
    if (!isRecord(item) || typeof item.sourceId !== 'string' || !expected.has(item.sourceId) || specified.has(item.sourceId)) {
      throw new StoreError('bad-request', '员工补充表的 sourceId 无效或重复。')
    }
    const raw = await resolveSessionTable(item.source, owner, store)
    const supplemental = employeeTable(item.sourceId, raw, [...expected.get(item.sourceId) ?? [], 'name', 'empId'], item.fields)
    sources.set(item.sourceId, joinEmployeeSupplement(item.sourceId, supplemental, identities))
    specified.add(item.sourceId)
  }
  const doc = structuredClone(template)
  doc.name = input.title === undefined ? '员工画像工作台' : requiredText(input.title, '成果名称')
  doc.description = '基于会话提供数据的员工画像。'
  doc.dataSources = doc.dataSources.map(source => {
    const name = source.name.replace(/模拟数据$/u, '')
    const data = sources.get(source.id)
    return data === undefined ? { id: source.id, name, kind: 'inline', rows: [], fields: expected.get(source.id) ?? [] } : tableSource(source.id, name, data)
  })
  for (const page of doc.pages) {
    page.filters = page.filters.flatMap(filter => {
      const options = distinctValues(people.rows, filter.field)
      return options.length > 0 ? [{ id: filter.id, label: filter.label, field: filter.field, options }] : []
    })
    for (const block of page.blocks) {
      if (block.id === 'ep-b1') block.binding.transforms = block.binding.transforms.filter(step => step.op !== 'filter')
      if (block.id === 'ep-b6') {
        block.componentId = 'dsh-context.donut'
        block.binding.transforms = block.binding.transforms.filter(step => step.op !== 'filter')
      }
      if (block.binding.sourceId === EMPLOYEE_KPI) block.props.showDelta = false
      if (block.id === 'ep-b7') block.binding.mapping.detail = EMPLOYEE_KEY
      else if (sources.get(block.binding.sourceId)?.fields.includes(EMPLOYEE_KEY)) {
        doc.interactions.push({ id: `employee-selection-${block.id}`, source: 'ep-b7', target: block.id, event: 'click', action: { kind: 'filter', field: EMPLOYEE_KEY, valueFrom: 'detail' }, enabled: true })
      }
    }
  }
  doc.dependencies['dsh-context.donut'] = '1.0.0'
  const educationLink = doc.interactions.find(link => link.source === 'ep-b6')
  if (educationLink !== undefined) {
    educationLink.event = 'selection'
    doc.interactions.push({ id: 'education-hover', source: 'ep-b6', target: educationLink.target, event: 'hover', action: { kind: 'selection', valueFrom: 'category' }, enabled: true })
  }
  return doc
}

function validCoordinate(value: unknown, label: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new StoreError('bad-request', `${label} 的范围应为 ${min} 至 ${max}。`)
  }
  return value
}

function checkedConfig(value: unknown, schema: SchemaNode | undefined, label: string): Record<string, unknown> {
  if (value === undefined) return {}
  function accepts(input: unknown, node: SchemaNode): boolean {
    switch (node.type) {
      case 'object': return isRecord(input) && Object.entries(input).every(([key, child]) =>
        Object.hasOwn(node.properties, key) && accepts(child, node.properties[key]))
      case 'boolean': return typeof input === 'boolean'
      case 'number': return typeof input === 'number' && Number.isFinite(input) && input >= (node.min ?? -Infinity) && input <= (node.max ?? Infinity)
      case 'string': return typeof input === 'string' && input.length <= (node.maxLength ?? 10000)
      case 'enum': return node.options.some(option => option.value === input)
      case 'color': return typeof input === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/iu.test(input)
      case 'colors': return Array.isArray(input) && input.length <= 64 && input.every(child => typeof child === 'string' && /^#[0-9a-f]{3,8}$/iu.test(child))
      case 'string-list': return Array.isArray(input) && input.length <= 128 && input.every(child => typeof child === 'string' && child.length <= 1000)
    }
  }
  if (!isRecord(value) || schema === undefined || !accepts(value, schema)) {
    const invalid = schema?.type === 'object' && isRecord(value) ? Object.entries(value).find(([key, child]) =>
      !Object.hasOwn(schema.properties, key) || !accepts(child, schema.properties[key]))?.[0] : undefined
    throw new StoreError('bad-request', invalid ? `${label}中的「${invalid}」不符合组件配置。` : `${label}不符合组件配置。`)
  }
  return value
}

function editCanvas(store: SessionArtifactStore, input: Record<string, unknown>, owner: SessionInput, registry: readonly CatalogComponent[]) {
  const scope = owner.canvas
  const artifactId = requiredText(input.artifactId, '成果 ID')
  const revisionId = requiredText(input.revisionId, '基准版本')
  const pageId = requiredText(input.pageId, '页面 ID')
  if (!scope || scope.artifactId !== artifactId || scope.revisionId !== revisionId || scope.pageId !== pageId) {
    throw new StoreError('conflict', '当前画布或版本已变化。请在工作台打开实际作品，并保存后重试。')
  }
  if (!Array.isArray(input.edits) || input.edits.length === 0 || input.edits.length > 24) {
    throw new StoreError('bad-request', '一次修改须包含 1 至 24 张卡片。')
  }
  const { doc } = store.get(owner.sessionId, artifactId, revisionId)
  const proposed = editCanvasDocument(doc, pageId, scope.selectedBlockIds, input.edits, registry)
  owner.signal.throwIfAborted()
  return store.propose(owner.sessionId, artifactId, revisionId, proposed, owner.signal)
}

export function editCanvasDocument(doc: WorkbenchDoc, pageId: string, selected: readonly string[], edits: unknown[], registry: readonly CatalogComponent[]) {
  if (!edits.length || edits.length > 24) throw new StoreError('bad-request', '一次修改须包含 1 至 24 张卡片。')
  const page = doc.pages.find(item => item.id === pageId)
  if (!page) throw new StoreError('not-found', '作品中没有此页面。')
  const rects = new Map(sceneRects(page).map(rect => [rect.id, rect]))
  const revisions = new Map<string, Partial<Block>>()
  let needsFreeform = false
  for (const raw of edits) {
    if (!isRecord(raw)) throw new StoreError('bad-request', '卡片修改格式不正确。')
    const blockId = requiredText(raw.blockId, '卡片 ID')
    const block = page.blocks.find(item => item.id === blockId)
    if (!block || revisions.has(blockId) || (selected.length > 0 && !selected.includes(blockId))) {
      throw new StoreError('bad-request', '修改目标须为当前页内的不同卡片，并遵守当前选中范围。')
    }
    if (raw.componentId !== undefined && raw.componentId !== block.componentId) {
      throw new StoreError('bad-request', '局部修改须保留原组件类型。')
    }
    const component = registry.find(item => item.id === block.componentId)
    if (!component) throw new StoreError('unknown-component', '目标组件未注册。')
    const patch: Partial<Block> = {}
    if (raw.title !== undefined) patch.title = requiredText(raw.title, '卡片标题')
    if (raw.props !== undefined) patch.props = { ...block.props, ...checkedConfig(raw.props, component.propsSchema, '组件属性') }
    if (raw.style !== undefined) patch.style = { ...block.style, ...checkedConfig(raw.style, component.styleSchema, '组件样式') }
    for (const key of ['x', 'y', 'width', 'height'] as const) {
      if (raw[key] === undefined) continue
      const size = key === 'width' || key === 'height'
      patch[key] = validCoordinate(raw[key], key, size ? 1 : -1_000_000, size ? 4000 : 1_000_000)
      needsFreeform = true
    }
    Object.assign(patch, constrainComponentSize(componentSizeLimits(block.componentId, patch.props ?? block.props), patch, rects.get(block.id)))
    if (raw.sourceId !== undefined || raw.mapping !== undefined || raw.transforms !== undefined) {
      const source = doc.dataSources.find(item => item.id === (raw.sourceId ?? block.binding.sourceId))
      if (!source || source.classification === 'pending' || source.rows.length === 0) invalidFields('请先在画布中保存真实数据源。')
      const table: SourceTable = {
        rows: source.rows as SourceTable['rows'],
        fields: source.fields ?? Object.keys(source.rows[0] ?? {}),
        provenance: source.provenance ?? { kind: 'session-input', name: source.name },
      }
      const changed = makeBlock({ componentId: block.componentId, mapping: raw.mapping ?? block.binding.mapping,
        transforms: raw.transforms ?? block.binding.transforms }, 0, 1, table, registry)
      patch.binding = { ...changed.block.binding, sourceId: source.id,
        ...(source.dataset && { datasetId: source.dataset.datasetId, version: source.dataset.version }) }
    }
    if (Object.keys(patch).length === 0) throw new StoreError('bad-request', '卡片没有可应用的修改。')
    revisions.set(blockId, patch)
  }
  const blocks = page.blocks.map(block => ({ ...block, ...(needsFreeform ? rects.get(block.id) : undefined), ...revisions.get(block.id) }))
  const updated = { ...page, ...(needsFreeform ? { positioning: 'freeform' as const } : {}), blocks }
  return { ...doc, pages: doc.pages.map(item => item.id === page.id ? updated : item) }
}

function applyDraftBlockUpdates(page: WorkbenchDoc['pages'][number], updates: unknown, registry: readonly CatalogComponent[],
  locked: SessionInput['creationComponents']): WorkbenchDoc['pages'][number] {
  if (!Array.isArray(updates) || !updates.length || updates.length > page.blocks.length) throw new StoreError('bad-request', '请指定待修改的草稿卡片。')
  const patches = new Map<string, Block>()
  for (const update of updates) {
    if (!isRecord(update) || Object.keys(update).some(key => !['blockId', 'title', 'props', 'style'].includes(key))) {
      throw new StoreError('bad-request', '草稿卡片修改只接受标题、属性、样式。')
    }
    const id = requiredText(update.blockId, '卡片 ID')
    const index = page.blocks.findIndex(block => block.id === id)
    const block = page.blocks[index]
    if (!block || patches.has(id)) throw new StoreError('bad-request', '卡片不在当前页面或被重复修改。')
    const component = registry.find(entry => entry.id === block.componentId)
    if (!component) throw new StoreError('unknown-component', `组件 ${block.componentId} 未注册。`)
    const componentLocks = locked?.filter(candidate => candidate.id === block.componentId)
    const preset = componentLocks?.find(candidate => Object.entries(candidate.props ?? {}).every(([key, value]) => block.props[key] === value))?.props
    const props = update.props === undefined ? block.props : { ...block.props, ...draftProps(component, update.props), ...preset }
    patches.set(id, { ...block, props,
      title: update.title === undefined ? block.title : requiredText(update.title, '组件名称'),
      style: update.style === undefined ? block.style : { ...block.style, ...checkedConfig(update.style, component.styleSchema, '组件样式') },
    })
  }
  return { ...page, blocks: page.blocks.map(block => patches.get(block.id) ?? block) }
}

export class DraftTargetChoiceError extends StoreError {
  constructor(readonly candidates: readonly Block[], readonly choose: (id: string) => Record<string, unknown>) {
    super('draft-target-choice', '请先选择本轮要修改的卡片。')
  }
}

function validateSemanticTargets(page: Page, input: Record<string, unknown>, request: string,
  registry: readonly CatalogComponent[], confirmed: boolean): void {
  const references = [
    ...['updateBlocks', 'replaceBlocks', 'removeBlockIds'].flatMap(key => {
      const items = input[key]
      if (!Array.isArray(items)) return []
      return items.map((item, index) => ({
        id: isRecord(item) ? item.blockId : item,
        choose: (id: string) => ({ ...input, [key]: items.map((entry, offset) =>
          index !== offset ? entry : isRecord(entry) ? { ...entry, blockId: id } : id) }),
      }))
    }),
    ...(isRecord(input.moveBlock) ? [{ id: input.moveBlock.blockId, choose: (id: string) =>
      ({ ...input, moveBlock: { ...input.moveBlock as Record<string, unknown>, blockId: id } }) }] : []),
  ]
  if (!references.length) return
  if (references.some(reference => !page.blocks.some(block => block.id === reference.id))) {
    throw new StoreError('bad-request', '只能修改本轮页面中的卡片。')
  }
  if (page.blocks.length === 1 || confirmed && references.length === 1) return
  const text = draftText(request)
  const anchors = new Set<string>()
  for (const match of request.matchAll(/首张|第[一二三四五六七八九十0-9]{1,3}(?:张|个|项)|\b(?:card|chart) (?:1[0-2]|[1-9])\b/giu)) {
    for (const block of matchDraftCards(page, match[0], registry)) anchors.add(block.id)
  }
  for (const block of page.blocks) {
    const title = draftText(block.title ?? '')
    const sameType = page.blocks.filter(candidate => candidate.componentId === block.componentId)
    const names = registry.find(component => component.id === block.componentId)?.name
    const referenceText = draftText(request.split(REPLACE_DRAFT_BLOCK, 1)[0])
    if (text.includes(draftText(block.id)) || title && text.includes(title) &&
      page.blocks.filter(candidate => draftText(candidate.title ?? '') === title).length === 1
      || sameType.length === 1 && names && [names.zh, names.en].some(name => referenceText.includes(draftText(name)))) anchors.add(block.id)
  }
  if (Array.isArray(input.removeBlockIds) && references.length === input.removeBlockIds.length && anchors.size > 0
    && /(?:保留|留下|留着|留).{0,32}(?:其余|其他|别的|剩下的).{0,10}(?:不要|去掉|删|移除)|(?:其余|其他|别的|剩下的).{0,10}(?:不要|去掉|删|移除)/u.test(request)) {
    const others = page.blocks.filter(block => !anchors.has(block.id))
    if (others.length === references.length && others.every(block => references.some(reference => reference.id === block.id))) return
    throw new StoreError('bad-request', '请保留用户指定卡片，只移除其余卡片。')
  }
  if (references.every(reference => anchors.has(String(reference.id)))) return
  if (!anchors.size && references.length === 1) throw new DraftTargetChoiceError(page.blocks, references[0].choose)
  throw new StoreError('bad-request', '草稿方案的目标卡片与当前要求不一致。')
}

function editDraftStructure(base: WorkbenchDoc, page: WorkbenchDoc['pages'][number], input: Record<string, unknown>,
  registry: readonly CatalogComponent[], owner: SessionInput): WorkbenchDoc {
  const request = owner.semanticDraft ? undefined : owner.draftRequirements
  const required = request ? explicitDraftCharts(request, registry) : []
  const emptyTable: SourceTable = { rows: [], fields: [], provenance: { kind: 'session-input', name: '待绑定数据' } }
  const examples = indexDraftExampleRows(input.draftExamples)
  if (input.draftExamples !== undefined && (!Array.isArray(input.draftExamples) || examples.size !== input.draftExamples.length)) {
    throw new StoreError('invalid-draft-example', '请检查示意数据集的编号和行数。每张示意表最多 36 行，不能截断后保存。')
  }
  const configured = (value: unknown, label: string): unknown[] => {
    if (value === undefined) return []
    if (!Array.isArray(value) || value.length > 12) throw new StoreError('bad-request', `${label}最多支持 12 张卡片。`)
    return value
  }
  const current = new Map(page.blocks.map(block => [block.id, block]))
  const removed = new Set<string>()
  const replacements = new Map<string, Block>()
  const dependencies = { ...base.dependencies }
  const target = (value: unknown): Block => {
    const id = requiredText(value, '卡片 ID')
    const block = current.get(id)
    if (!block || removed.has(id) || replacements.has(id)) throw new StoreError('bad-request', '请选择当前页面中未重复提及的卡片。')
    const name = draftText(block.title ?? '')
    const catalogName = draftText(registry.find(component => component.id === block.componentId)?.name.zh ?? '')
    if (request !== undefined && !draftText(request).includes(draftText(id)) &&
        ![name, catalogName].some(candidate => candidate && draftText(request).includes(candidate)
          && page.blocks.filter(entry => draftText(entry.title ?? '') === candidate || entry.componentId === block.componentId && candidate === catalogName).length === 1)) {
      throw new StoreError('bad-request', '请在请求中明确写出唯一的卡片标题或 ID。')
    }
    if (owner.creationComponents?.some(pick => pick.id === block.componentId &&
        Object.entries(pick.props ?? {}).every(([key, setting]) => block.props[key] === setting))) {
      throw new StoreError('bad-request', '请保留已锁定的组件和变体。')
    }
    return block
  }
  for (const id of configured(input.removeBlockIds, '删除')) {
    if (request !== undefined && !REMOVE_DRAFT_BLOCK.test(request)) throw new StoreError('bad-request', '只可删除用户明确要求移除的卡片。')
    removed.add(target(id).id)
  }
  for (const value of configured(input.replaceBlocks, '替换')) {
    if (!isRecord(value) || request !== undefined && !REPLACE_DRAFT_BLOCK.test(request)) {
      throw new StoreError('bad-request', '请指定用户明确要求替换的卡片和新组件。')
    }
    const original = target(value.blockId)
    if (request !== undefined && !required.some(pick => pick.componentId === value.componentId)) {
      throw new StoreError('bad-request', '请明确替换后的组件类型。')
    }
    const selected = required.findLast(pick => pick.componentId === value.componentId && pick.variant)
    const proposal = makeBlock(selected ? { ...value, ...selected } : value, 0, 1, emptyTable, registry, true, examples)
    const { component } = proposal
    const [block] = nameDraftCards([proposal], inferDraftPlanId(base.name))
    const { minColumns, minRows } = getDraftComponentGuidance(block.componentId, block.props).geometry
    if (page.positioning === 'freeform' || original.w < minColumns || original.h < minRows) {
      throw new StoreError('bad-request', '原卡片空间不足或使用自由定位。请在画布中调整空间后替换。')
    }
    dependencies[component.id] = component.version
    replacements.set(original.id, { ...original, componentId: block.componentId, title: block.title, props: block.props, style: block.style,
      ...(block.draftExample !== undefined ? { draftExample: block.draftExample } : {}),
      binding: { ...block.binding, sourceId: original.binding.sourceId } })
  }
  const rawAdditions = configured(input.addBlocks, '添加')
  const additions = input.addBlocks === undefined || request === undefined ? rawAdditions
    : completeDraftCharts(rawAdditions, explicitDraftCharts(request.split(ADD_DRAFT_BLOCK).slice(1).join(' '), registry), true)
  if (input.addBlocks !== undefined && request !== undefined && (!ADD_DRAFT_BLOCK.test(request) || !additions.length)) {
    throw new StoreError('bad-request', '请明确需要添加的已注册组件或变体。')
  }
  if (additions.length && page.positioning === 'freeform') throw new StoreError('bad-request', '自由定位页面请在画布中添加和摆放卡片。')
  const blocks = page.blocks.filter(block => !removed.has(block.id)).map(block => replacements.get(block.id) ?? block)
  const source = base.dataSources.find(entry => entry.classification === 'pending' || entry.rows.length === 0)
  if (additions.length && !source) throw new StoreError('bad-request', '请在画布中为新增卡片选择数据源。')
  const used = new Set(base.pages.flatMap(entry => entry.blocks.map(block => block.id)))
  const addedComponents = additions.map((value, index) => makeBlock(value, index, additions.length, emptyTable, registry, true, examples))
  for (const { component } of addedComponents) dependencies[component.id] = component.version
  const appended = nameDraftCards(addedComponents, inferDraftPlanId(base.name), base.name).map(block => {
    let id = block.id
    while (used.has(id)) id = `draft-${id}`
    used.add(id)
    return { ...block, id, binding: { ...block.binding, sourceId: source!.id } }
  })
  const bottom = Math.max(0, ...page.blocks.map(block => block.y + block.h))
  const updated = [...blocks, ...layoutDraftBlocks(appended, additions, page.layout).map(block => ({ ...block, y: block.y + bottom }))]
  if (!updated.length || updated.length > 12 || !removed.size && !replacements.size && !additions.length) {
    throw new StoreError('bad-request', '结构修改需保留 1 至 12 张卡片，并明确至少一项有效操作。')
  }
  return { ...base, dependencies, pages: base.pages.map(entry => entry.id === page.id ? { ...page, blocks: updated } : entry),
    interactions: base.interactions.filter(link => !removed.has(link.source) && !removed.has(link.target)
      && !replacements.has(link.source) && !replacements.has(link.target)) }
}

function matchDraftCards(page: WorkbenchDoc['pages'][number], target: string | undefined, registry: readonly CatalogComponent[]): readonly Block[] {
  const label = target && draftText(target)
  if (label === '首张') return page.blocks.slice(0, 1)
  if (label === '左图' || label === '右图') {
    if (page.blocks.length !== 2) return []
    const [left, right] = [...page.blocks].sort((a, b) => a.x - b.x)
    if (!left || !right || left.x + left.w > right.x || left.y + left.h <= right.y || right.y + right.h <= left.y) return []
    return [label === '左图' ? left : right]
  }
  const ordinal = label?.match(/^(?:第([一二三四五六七八九十]|1[0-2]|[1-9])(?:张|个|项)(?:卡片|图表|图|组件)?|(?:card|chart) (1[0-2]|[1-9]))$/u)
  if (ordinal) {
    const value = ordinal[1] ?? ordinal[2]
    const index = /^\d+$/u.test(value) ? Number(value) - 1 : '一二三四五六七八九十'.indexOf(value)
    return page.blocks.slice(index, index + 1)
  }
  const exact = label ? page.blocks.filter(block => draftText(block.id) === label || draftText(block.title ?? '') === label) : page.blocks
  const byType = label && exact.length === 0 ? explicitDraftCharts(label, registry, true)[0] : undefined
  const variant = byType && registry.find(component => component.id === byType.componentId)?.draftVariants?.find(item => item.id === byType.variant)
  return byType ? page.blocks.filter(block => block.componentId === byType.componentId &&
    Object.entries(variant?.props ?? {}).every(([key, value]) => block.props[key] === value)) : exact
}

/** Offer current-page cards when a direct edit needs a target. */
export function draftTargetChoices(request: string, page: WorkbenchDoc['pages'][number], registry: readonly CatalogComponent[]) {
  const edit = readDraftEdit(request)
  if (!edit || !('target' in edit)) return undefined
  if (edit.kind === 'replace' && !explicitDraftCharts(edit.component, registry, true).length) return undefined
  const applicable = edit.kind === 'orientation' ? page.blocks.filter(block => block.componentId === 'chart.bar') : page.blocks
  const matches = matchDraftCards(page, edit.target, registry).filter(block => applicable.includes(block))
  if (!page.blocks.length || matches.length === 1 || edit.kind === 'remove' && page.blocks.length === 1) return undefined
  const eligible = matches.length ? matches : applicable
  if (!eligible.length) return undefined
  const question = { remove: '要移除这页的哪张卡片？', rename: '要给这页的哪张卡片改名？',
    replace: '要替换这页的哪张卡片？', orientation: '要调整这页哪张柱状图的方向？' }[edit.kind]
  return { question,
    options: eligible.map(block => {
      const name = registry.find(component => component.id === block.componentId)?.name.zh ?? block.componentId
      const label = `第 ${page.blocks.indexOf(block) + 1} 张 · ${block.title || name}`
      const target = `「${block.id}」`
      const requirement = edit.kind === 'replace' ? `把${target}换成${edit.component}`
        : edit.kind === 'rename' ? `把卡片${target}的标题改为「${edit.title}」`
          : edit.kind === 'orientation' ? `把${target}${edit.orientation === 'horizontal' ? '横过来' : '竖过来'}` : `删除${target}`
      return { label, requirement }
    }),
  }
}

function editSpecificDraftCard(base: WorkbenchDoc, page: WorkbenchDoc['pages'][number], request: DraftCardAction,
  input: Record<string, unknown>, registry: readonly CatalogComponent[], owner: SessionInput): WorkbenchDoc {
  const matches = matchDraftCards(page, request.target, registry)
    .filter(block => request.kind !== 'orientation' || block.componentId === 'chart.bar')
  if (request.kind === 'orientation' && !matches.length) throw new StoreError('bad-request', '请选择当前页的一张柱状图来调整方向。')
  if (matches.length !== 1) throw new StoreError('bad-request', '请指定当前页唯一的卡片标题或 ID。')
  const [original] = matches
  if (request.kind === 'orientation') {
    const updated = applyDraftBlockUpdates(page, [{ blockId: original.id, props: { orientation: request.orientation } }], registry, undefined)
    return { ...base, pages: base.pages.map(entry => entry.id === page.id ? updated : entry) }
  }
  if (request.kind === 'rename') {
    const updates = [{ blockId: original.id, title: request.title }]
    if (input.updateBlocks !== undefined && (!Array.isArray(input.updateBlocks) || input.updateBlocks.length !== 1 ||
      !isRecord(input.updateBlocks[0]) || input.updateBlocks[0].blockId !== original.id || input.updateBlocks[0].title !== request.title)) {
      throw new StoreError('bad-request', '请使用用户所指定的卡片操作，保留其他卡片。')
    }
    const updated = applyDraftBlockUpdates(page, updates, registry, owner.creationComponents)
    return { ...base, pages: base.pages.map(entry => entry.id === page.id ? updated : entry) }
  }
  if (request.kind === 'remove') {
    if (input.removeBlockIds !== undefined && (!Array.isArray(input.removeBlockIds) ||
      input.removeBlockIds.length !== 1 || input.removeBlockIds[0] !== original.id)) {
      throw new StoreError('bad-request', '请删除用户明确指定的卡片。')
    }
    return editDraftStructure(base, page, { removeBlockIds: [original.id] }, registry,
      { ...owner, draftRequirements: undefined, creationComponents: undefined })
  }
  const [selection] = explicitDraftCharts(request.component, registry, true)
  if (!selection) throw new StoreError('unknown-component', '请使用组件库中的组件名称。指定变体时，可写成「组件名称（变体名称）」。')
  const emptyTable: SourceTable = { rows: [], fields: [], provenance: { kind: 'session-input', name: '待绑定数据' } }
  const { block, component } = makeBlock(selection, 0, 1, emptyTable, registry, true)
  const { minColumns, minRows, maxColumns, maxRows } = getDraftComponentGuidance(block.componentId, block.props).geometry
  const gridDimensions = page.positioning === 'freeform' ? {} : {
    w: Math.min(maxColumns, Math.max(minColumns, original.w)), h: Math.min(maxRows, Math.max(minRows, original.h)),
  }
  const replacement = { ...original, ...gridDimensions, componentId: block.componentId, props: block.props, style: block.style,
    binding: { ...block.binding, sourceId: original.binding.sourceId, pending: true as const } }
  return { ...base, dependencies: { ...base.dependencies, [component.id]: component.version },
    pages: base.pages.map(entry => entry.id === page.id ? { ...page,
      blocks: page.blocks.map(card => card.id === original.id ? replacement : card) } : entry),
    interactions: base.interactions.filter(link => link.source !== original.id && link.target !== original.id),
  }
}

function keepOnlyDraftComponent(base: WorkbenchDoc, page: WorkbenchDoc['pages'][number], label: string,
  registry: readonly CatalogComponent[]): WorkbenchDoc {
  const [selection] = explicitDraftCharts(label, registry, true)
  const component = registry.find(entry => entry.id === selection?.componentId)
  if (!component) throw new StoreError('bad-request', '请明确指定要保留的一种已注册组件。')
  const variant = component.draftVariants?.find(entry => entry.id === selection?.variant)
  const existing = page.blocks.find(block => block.componentId === component.id &&
    Object.entries(variant?.props ?? {}).every(([key, value]) => block.props[key] === value))
  const pending: SourceTable = { rows: [], fields: [], provenance: { kind: 'session-input', name: '待绑定数据' } }
  const source = base.dataSources[0] ?? { ...tableSource('session-source', '待绑定数据', pending), classification: 'pending' as const }
  let kept = existing
  if (!kept) {
    const proposal = makeBlock(selection, 0, 1, pending, registry, true)
    const charts = nameDraftCards([proposal], inferDraftPlanId(base.name))
    const [block] = layoutDraftBlocks(charts, [], page.layout)
    const used = new Set(base.pages.flatMap(entry => entry.blocks.map(card => card.id)))
    let id = block.id
    while (used.has(id)) id = `draft-${id}`
    kept = { ...block, id, binding: { ...block.binding, sourceId: source.id } }
  }
  const maxColumns = getDraftComponentGuidance(kept.componentId, kept.props).geometry.maxColumns
  const retained = { ...kept, x: 0, y: 0, ...(page.positioning ? {} : { w: Math.min(12, maxColumns) }) }
  const removed = new Set(page.blocks.filter(block => block.id !== retained.id).map(block => block.id))
  return { ...base,
    pages: base.pages.map(entry => entry.id === page.id ? { ...page, blocks: [retained], filters: [] } : entry),
    dataSources: base.dataSources.length ? base.dataSources : [source],
    interactions: base.interactions.filter(link => !removed.has(link.source) && !removed.has(link.target)),
    dependencies: { ...base.dependencies, [component.id]: component.version },
  }
}

function applyScopedDraftEdit(base: WorkbenchDoc, page: WorkbenchDoc['pages'][number], edit: DraftEdit,
  input: Record<string, unknown>, registry: readonly CatalogComponent[], owner: SessionInput): WorkbenchDoc {
  switch (edit.kind) {
    case 'replace':
    case 'remove':
    case 'rename':
    case 'orientation':
      return editSpecificDraftCard(base, page, edit, input, registry, owner)
    case 'keep':
      return keepOnlyDraftComponent(base, page, edit.component, registry)
    case 'add': {
      const [component] = explicitDraftCharts(edit.component, registry, true)
      if (!component) throw new StoreError('unknown-component', '请使用组件库中的图表名称或变体。')
      return editDraftStructure(base, page, { addBlocks: [component] }, registry, { ...owner, draftRequirements: undefined })
    }
    case 'add-text':
      return editDraftStructure(base, page, { addBlocks: [{ componentId: 'ui.text-block', title: edit.title, props: { text: edit.text } }] },
        registry, { ...owner, draftRequirements: undefined })
    case 'appearance': {
      const { layout } = edit
      if (layout && page.positioning) throw new StoreError('bad-request', '此页使用自由定位，请进入画布调整布局。')
      const pages = layout ? base.pages.map(entry => entry.id === page.id ? {
        ...page, layout, blocks: layoutDraftBlocks(page.blocks, page.blocks.map(block => ({ columns: block.w, rows: block.h })), layout),
      } : entry) : base.pages
      return { ...base, pages, name: edit.title ?? base.name, theme: { ...base.theme, mode: edit.themeMode ?? base.theme.mode } }
    }
  }
}

/** A named component change carries over the approved dataset, calculation and mapping. */
export function progressiveTextReplacement(request: string, page: Page, registry: readonly CatalogComponent[]) {
  const design = page.draftContext?.design
  if (!design) return undefined
  const scoped = design.areas.find(area => request.startsWith(areaPrompt(area)))
  const detail = scoped ? request.slice(areaPrompt(scoped).length).replace(/^[，,\s]+/u, '') : request
  const edit = readDraftEdit(detail)
  if (edit?.kind !== 'replace') return undefined
  const [pick] = explicitDraftCharts(edit.component, registry, true)
  if (!pick) return undefined
  const named = edit.target && design.areas.find(area => draftText(area.title) === draftText(edit.target!))
  const matched = scoped || named ? undefined : matchDraftCards(page, edit.target, registry)
  const area = scoped || named || (matched?.length === 1 ? design.areas.find(area => area.blockIds.includes(matched[0]!.id)) : undefined)
  if (!area || area.deferred || area.question || area.blockIds.length !== 1) return undefined
  const original = page.blocks.find(block => block.id === area.blockIds[0])
  const sample = original && design.examples?.[original.id]
  const component = registry.find(item => item.id === pick.componentId)
  if (!original?.draftExample || !sample || !component) return undefined
  if (scoped && edit.target && ![original.title, original.id, scoped.title].some(name => name && draftText(name) === draftText(edit.target!))) return undefined
  const mapping = original.draftExample.mapping
  const prior = registry.find(item => item.id === original.componentId)
  const usage = component.draftVariants?.find(variant => variant.id === pick.variant)?.guidance.usage ?? component.draftGuidance?.usage
  const fields = component.fields.filter(field => !usage?.hiddenFields?.includes(field.key))
  const adapted = Object.fromEntries(fields.filter(field => mapping[field.key]).map(field => [field.key, mapping[field.key]]))
  const used = new Set(Object.values(adapted))
  for (const field of fields) {
    if (adapted[field.key] || !field.required && !usage?.requiredForVariant?.includes(field.key)) continue
    const available = new Set(prior?.fields.filter(item => item.role === field.role && mapping[item.key] && !used.has(mapping[item.key]))
      .map(item => mapping[item.key]))
    if (available.size !== 1) return undefined
    const [column] = available
    adapted[field.key] = column!
    used.add(column!)
  }
  const unit = original.props.unit
  const props = typeof unit === 'string' && component.propsSchema?.type === 'object' &&
    component.propsSchema.properties.unit?.type === 'string' ? { unit } : undefined
  return { design: { action: 'render', areaId: area.id }, charts: [{ ...pick, areaId: area.id, title: original.title,
    props, example: { ...sample, mapping: adapted } }] }
}

/** Build and validate a progressive draft without creating or writing an artifact. */
export function prepareProgressiveDocument(input: Record<string, unknown>, owner: SessionInput, registry: CatalogComponent[],
  base?: WorkbenchDoc, activePage?: Page, themeMode?: 'light' | 'dark'): WorkbenchDoc {
  const priorDesign = activePage?.draftContext?.design
  const fillRemaining = isDraftBatchFill(owner.draftRequirements)
  if (fillRemaining && priorDesign) {
    const pending = pendingDesignAreas(priorDesign)
    if (!pending.length) throw new StoreError('bad-request', '当前没有可补齐的区域。')
    const pendingIds = new Set(pending.map(area => area.id))
    const scope = (entries: unknown[]) => entries.flatMap(entry => {
      if (!isRecord(entry)) return [entry]
      if (typeof entry.areaId === 'string') return pendingIds.has(entry.areaId) ? [entry] : []
      if (pending.length === 1) return [{ ...entry, areaId: pending[0]!.id }]
      throw new DraftAreaError('bad-request', pending[0]!.id, '批量补齐时，每个组件需指定待补齐的区域 ID。')
    })
    input = { ...input, title: undefined, purpose: undefined, design: { action: 'render', remaining: true },
      ...(Array.isArray(input.charts) && { charts: scope(input.charts) }),
      ...(Array.isArray(input.views) && { views: scope(input.views) }) }
    const submissions = input.views ?? input.charts
    if (submissions === undefined || Array.isArray(submissions) && !submissions.length) {
      throw new DraftAreaError('bad-request', pending[0]!.id, `还缺「${pending[0]!.title}」的组件，请只补这一处。`)
    }
    if (Array.isArray(input.draftExamples) && Array.isArray(submissions)) {
      const used = new Set(submissions.filter(isRecord).map(card => card.dataset ?? (isRecord(card.example) ? card.example.dataset : undefined)))
      input = { ...input, draftExamples: input.draftExamples.filter(sample => !isRecord(sample) || used.has(sample.id)) }
    }
  }
  input = normalizeDraftViews(input, registry)
  const scoped = priorDesign?.areas.find(a => owner.draftRequirements?.startsWith(areaPrompt(a)))
  const areaRequest = scoped && owner.draftRequirements?.slice(areaPrompt(scoped).length).replace(/^[，,\s]+/u, '')
  const edit = areaRequest ? readDraftEdit(areaRequest) : undefined
  const visualReplacement = areaRequest === '更换组件' || edit?.kind === 'replace' && explicitDraftCharts(edit.component, registry, true).length > 0
  if ((visualReplacement || fillRemaining) && priorDesign && Array.isArray(input.draftExamples)) {
    const previous = indexDraftExampleRows(priorDesign.samples)
    input = { ...input, draftExamples: input.draftExamples.filter(sample => !isRecord(sample) ||
      typeof sample.id !== 'string' || !previous.has(sample.id)) }
  }
  const { design, area, remaining } = prepareDesign(input, activePage)
  const command = isRecord(input.design) ? input.design : {}
  if (scoped && (area?.id !== scoped.id || remaining || command.action === 'plan' || command.action === 'frame')) {
    throw new StoreError('conflict', '请只更新选中的区域。')
  }
  if (fillRemaining && !remaining) throw new StoreError('conflict', '请保留已生成的区域。')
  if (area && command.action === 'render' && area.question) {
    const answer = owner.confirmedDraftFocus ?? ''
    if (!answer || !area.options.some(option => answer.split(' · ').includes(option))) throw new StoreError('bad-request', '请先用原生选项确认「' + area.title + '」的口径。')
    area.answer = answer
    area.question = ''
    area.options = []
  }
  const table: SourceTable = { rows: [], fields: [], provenance: { kind: 'session-input', name: '待绑定数据' } }
  const charts = input.charts ?? []
  if (!Array.isArray(charts) || charts.length > 24) throw new StoreError('bad-request', '请核对区域组件数量。')
  const changes = new Map<string, Block[]>()
  const examples = indexDraftExampleRows(design.samples)
  const proposals = resolveDraftAggregations(charts, examples, owner.draftRequirements)
  const references = { ...activePage?.draftContext?.design?.examples }
  proposals.forEach((chart, i) => {
    const target = isRecord(chart) && typeof chart.areaId === 'string' ? chart.areaId : area?.id
    if (!target || area && target !== area.id || !design.areas.some(a => a.id === target)) throw new StoreError('bad-request', '每个组件必须指向本次设计的区域 ID。')
    let result: ReturnType<typeof makeBlock>
    try { result = makeBlock(chart, i, charts.length, table, registry, true, examples) }
    catch (error) {
      if (!(error instanceof StoreError)) throw error
      throw new DraftAreaError(error.code, target, error.message)
    }
    const { component, block } = result
    if (!block.draftExample && (component.fields.some(f => f.required) || component.kind === 'chart' || component.kind === 'process' || component.id === 'ui.table')) {
      throw new DraftAreaError('invalid-draft-example', target, '「' + block.title + '」需要匹配业务的示意记录与映射。')
    }
    const list = changes.get(target) ?? []
    const id = design.areas.find(a => a.id === target)?.blockIds[list.length] ?? 'design-' + target + '-' + (list.length + 1)
    list.push({ ...block, id })
    changes.set(target, list)
    delete references[id]
    if (isRecord(chart) && isRecord(chart.example) && typeof chart.example.dataset === 'string') {
      references[id] = { dataset: chart.example.dataset, ...(chart.example.aggregate ? { aggregate: chart.example.aggregate } : {}) }
    }
  })
  const blocks = assembleDesign(design, activePage?.blocks ?? [], changes, remaining, Boolean(design.layoutId && command.action === 'render'))
  design.examples = Object.fromEntries(Object.entries(references).filter(([id]) => blocks.some(b => b.id === id)))
  const changedAreas = new Map([...changes].flatMap(([areaId, cards]) => cards.map(card => [card.id, areaId] as const)))
  checkDraftConsistency(design.samples, examples, blocks.map(block => ({
    block, chart: { example: references[block.id] }, areaId: changedAreas.get(block.id),
  })), owner.draftRequirements)
  const title = input.title === undefined ? base?.name ?? design.goal : requiredText(input.title, '草稿标题')
  if (!title || blocks.length > 48) throw new StoreError('bad-request', '请核对标题和组件数量。')
  const page: Page = { id: activePage?.id ?? 'page-1', name: activePage?.name ?? '总览', filters: [], layout: 'grid',
    positioning: 'freeform', blocks, draftContext: { ...activePage?.draftContext, design, goal: design.goal } }
  const doc: WorkbenchDoc = { id: base?.id ?? 'session-artifact', name: title, description: '', version: '1.0.0', updatedAt: '',
    pages: [page], theme: { accent: '#3478eb', density: 'compact', ...base?.theme, mode: themeMode ?? base?.theme.mode ?? 'light' },
    dataSources: [{ ...tableSource('session-source', '待绑定数据', table), classification: 'pending' }], interactions: [],
    dependencies: Object.fromEntries(blocks.map(b => [b.componentId, registry.find(c => c.id === b.componentId)!.version])) }
  return doc
}

export async function executeVisualWorkbench(store: SessionArtifactStore, input: Record<string, unknown>, owner: SessionInput, employeeTemplate?: WorkbenchDoc, definitions?: CatalogComponent[]) {
  if (owner.sessionId.trim() === '') throw new StoreError('session-required', '请在智询会话中运行此工具。')
  if (input.repairAreaId !== undefined) throw new StoreError('bad-request', '请在提交该分区设计的会话轮次内修复。')
  const requested = [input.views, input.charts, input.addBlocks, input.replaceBlocks, input.edits, owner.creationComponents]
    .flatMap(items => Array.isArray(items) ? items : [])
  if ([owner.draftRequirements, input.title, input.purpose].some(text => typeof text === 'string' && isDevelopmentDiagramRequest(text))
    || requested.some(item => isRecord(item) && typeof (item.componentId ?? item.id) === 'string'
      && !allowsWorkbenchComponent(String(item.componentId ?? item.id)))) {
    throw new StoreError('outside-scope', DEVELOPMENT_DIAGRAM_MESSAGE)
  }
  const kind = input.kind
  if (owner.galleryDraft && (kind !== 'draft'
    || ['source', 'templateId', 'fields', 'employeeId', 'employeeFields', 'employeeTables', 'links'].some(key => input[key] !== undefined)
    || [input.charts, input.addBlocks, input.replaceBlocks].some(items => Array.isArray(items)
      && items.some(chart => isRecord(chart) && (chart.mapping !== undefined || chart.transforms !== undefined))))) {
    throw new StoreError('bad-request', '新建数图会话用于样式草稿和组件选择。请先生成草稿，再点击「进入画布编辑」绑定数据。')
  }
  if (kind === 'edit') return editCanvas(store, input, owner, definitions ?? await loadCatalog())
  if (owner.canvas) throw new StoreError('bad-request', '当前处于画布阶段。请使用 edit 修改此作品，或返回主页创建另一张数图。')
  if (kind !== 'chart' && kind !== 'group' && kind !== 'employee' && kind !== 'template' && kind !== 'draft') {
    throw new StoreError('bad-request', '成果类型须为 chart、group、employee、template 或 draft。')
  }
  const artifactId = input.artifactId === undefined ? undefined : requiredText(input.artifactId, 'artifactId')
  const revisionId = input.revisionId === undefined ? undefined : requiredText(input.revisionId, 'revisionId')
  if ((artifactId === undefined) !== (revisionId === undefined)) throw new StoreError('bad-request', '更新会话成果需要同时提供 artifactId 与 revisionId。')
  const themeMode = kind === 'draft' ? input.themeMode : undefined
  if (themeMode !== undefined && themeMode !== 'light' && themeMode !== 'dark') throw new StoreError('bad-request', '草稿主题应为浅色或深色。')
  const layout = kind === 'draft' ? input.layout : undefined
  if (layout !== undefined && layout !== 'grid' && layout !== 'rows') throw new StoreError('bad-request', '草稿布局应为网格或通栏。')
  const plan = kind === 'draft' && input.planId !== undefined ? DRAFT_PLANS.find(entry => entry.id === input.planId) : undefined
  if (kind === 'draft' && input.planId !== undefined && !plan) throw new StoreError('bad-request', '请选择已注册的数图构图方案。')
  const purpose = kind === 'draft' && input.purpose !== undefined ? requiredText(input.purpose, '展示重点') : undefined
  const assumptions = kind === 'draft' && owner.galleryDraft && input.assumptions !== undefined
    ? draftAssumptions(input.assumptions) : undefined
  const base = kind === 'draft' && artifactId !== undefined && revisionId !== undefined
    ? store.get(owner.sessionId, artifactId, revisionId).doc
    : undefined
  const pageId = kind === 'draft' && input.pageId !== undefined ? requiredText(input.pageId, '页面 ID') : undefined
  const activePage = base?.pages.find(page => page.id === (pageId ?? base.pages[0]?.id))
  if (pageId && !activePage) throw new StoreError('bad-request', '该版本中没有指定的草稿页面。')
  if (owner.galleryDraft && base && hasBusinessData(base)) {
    throw new StoreError('bad-request', '这份作品已绑定数据。请点击「进入画布编辑」继续修改。')
  }
  if (input.views !== undefined && input.design === undefined && !activePage?.draftContext?.design) {
    if (kind !== 'draft' || !owner.galleryDraft) throw new StoreError('bad-request', '简洁表达只用于数图草稿。')
    definitions ??= await loadCatalog()
    input = normalizeDraftViews(input, definitions)
  }
  const quickPlan = plan && plan.id === owner.draftQuickPlan && owner.galleryDraft && !base &&
    !owner.creationTemplate && !owner.creationComponents?.length && input.charts === undefined ? plan : undefined
  if (input.design !== undefined || activePage?.draftContext?.design) {
    if (!owner.galleryDraft || kind !== 'draft' || owner.creationTemplate || owner.creationComponents?.length && !base ||
      [input.planId, input.addBlocks, input.replaceBlocks, input.removeBlockIds, input.updateBlocks, input.moveBlock, input.nextRegion].some(x => x !== undefined)) {
      throw new StoreError('bad-request', '分区设计请使用 design 操作，保留所选模板和组件。')
    }
    const doc = prepareProgressiveDocument(input, owner, definitions ?? await loadCatalog(), base, activePage, themeMode)
    owner.signal.throwIfAborted()
    return artifactId ? store.save(owner.sessionId, artifactId, revisionId, doc, owner.signal) : store.create(owner.sessionId, doc, owner.signal)
  }
  const persist = async (doc: WorkbenchDoc, allowHistorical = true, recomposedPageId?: string, primary?: CatalogComponent) => {
    if (kind === 'draft' && owner.galleryDraft && (purpose || assumptions !== undefined || owner.confirmedDraftFocus)) {
      const reviewedPage = activePage?.id ?? doc.pages[0]?.id
      doc = { ...doc, pages: doc.pages.map(page => {
        if (page.id !== reviewedPage) return page
        const previous = activePage?.draftContext ?? page.draftContext
        const goal = purpose ?? previous?.goal
        const confirmedFocus = owner.confirmedDraftFocus ?? (purpose === undefined || purpose === previous?.goal ? previous?.confirmedFocus : undefined)
        const suggestions = assumptions ?? previous?.assumptions
        const draftContext = { ...previous }
        if (goal) draftContext.goal = goal
        if (confirmedFocus) draftContext.confirmedFocus = confirmedFocus
        else delete draftContext.confirmedFocus
        if (suggestions?.length) draftContext.assumptions = suggestions
        else delete draftContext.assumptions
        return { ...page, draftContext }
      }) }
    }
    if (kind === 'draft' && owner.galleryDraft && (!base || recomposedPageId) && doc.dataSources.every(source => source.rows.length === 0)) {
      const catalog = definitions ?? await loadCatalog()
      const brief = owner.draftRequirements ?? purpose ?? ''
      // Only an unbound first layout may use the gallery samples. Explicit datasets,
      // incomplete mappings, edits and saved templates keep their validation rules.
      const layoutOnly = !base && !owner.creationTemplate && owner.semanticDraft === true &&
        input.draftExamples === undefined && Array.isArray(input.charts) && input.charts.length > 0 &&
        input.charts.every(chart => isRecord(chart) && chart.example === undefined)
      const requiredRelations = new Set(owner.creationTemplate ? [] : explicitDraftCharts(brief, catalog)
        .map(entry => entry.componentId).filter(isDraftRelation))
      doc = prepareDraftExamples(doc, catalog, {
        brief,
        layoutOnly,
        ...(quickPlan && { preset: quickPlan.id }),
        hasSubject: Boolean(owner.draftSubject?.trim()),
        hasModelExamples: input.draftExamples !== undefined,
        requiredRelations,
        ...(recomposedPageId && { pageId: recomposedPageId }),
      })
      const incomplete = doc.pages.flatMap(page => recomposedPageId === undefined || page.id === recomposedPageId ? page.blocks : [])
        .find(block => requiredRelations.has(block.componentId) && !block.draftExample && !block.previewSample)
      if (incomplete) throw new StoreError('invalid-draft-relation',
        `请为「${incomplete.title}」提供与当前业务有关的节点和连线。节点行用 type=node，连线行用 type=link，起终点引用已有节点。组织树使用节点 ID 和直接上级 ID。`)
      if (primary) for (const block of doc.pages[0]?.blocks ?? []) {
        if (block.draftExample || block.previewSample === 'component') continue
        const component = catalog.find(entry => entry.id === block.componentId)
        if (!component || component.kind !== 'chart' && component.kind !== 'process' && component.id !== 'ui.table'
          && !component.fields.some(field => field.required)) continue
        const fields = component.fields.filter(field => field.required).map(field => `${field.key}（${field.label.zh}）`).join('、')
        throw new StoreError('invalid-draft-example',
          `「${block.title}」缺少可展示的业务示意数据。保留当前业务口径，在 draftExamples 提供示意行，在该卡的 example 中引用数据集 ID 并映射字段角色${fields ? `：${fields}` : ''}。若该卡只重复已有结论且用户未要求，去掉它。`)
      }
    }
    if (kind === 'draft' && owner.galleryDraft) {
      const id = activePage?.id ?? doc.pages[0]?.id
      doc = { ...doc, pages: doc.pages.map(page => {
        if (page.id !== id || (!page.draftContext?.regions && !input.nextRegion && page.blocks.length < 2)) return page
        const regions = regionsFor(page.blocks, page.draftContext?.regions ?? activePage?.draftContext?.regions,
          owner.draftRequirements ?? purpose ?? '', input.nextRegion)
        if (!base && !owner.creationTemplate && !owner.creationComponents?.length && input.nextRegion && regions[0] && regions[1] && guidedTravel(owner.draftRequirements ?? '') && page.blocks[0]?.componentId === 'chart.map') {
          const facts = travelFacts()
          const { byProvince } = summarizeTravel(facts, 'all')
          const map = page.blocks[0]
          regions[0].dependencies = ['出差明细']
          regions[1].dependencies = ['员工名册', '出差明细']
          const blocks = [{ ...map, draftExample: { rows: byProvince, mapping: { category: '省份', value: '人次' } } }, ...page.blocks.slice(1)]
          return { ...page, blocks, draftContext: { ...page.draftContext, regions, travel: { facts, mapId: map.id } } }
        }
        return { ...page, draftContext: { ...page.draftContext, regions } }
      }) }
    }
    owner.signal.throwIfAborted()
    const historical = allowHistorical && !owner.semanticDraft && owner.historicalDraft && artifactId !== undefined &&
      store.get(owner.sessionId, artifactId).receipt.revisionId !== revisionId
    return artifactId === undefined || historical
      ? store.create(owner.sessionId, doc, owner.signal) : store.save(owner.sessionId, artifactId, revisionId, doc, owner.signal)
  }
  if (owner.galleryDraft && base && activePage && artifactId && revisionId && owner.draftRequirements) {
    if (prohibitsDraftEdit(owner.draftRequirements)) throw new StoreError('bad-request', '本轮要求保留当前设置。')
    const travel = activePage.draftContext?.travel
    const population = populationChoice(owner.draftRequirements)
    if (travel && population) {
      const map = activePage.blocks.find(block => block.id === travel.mapId && block.componentId === 'chart.map')
      const old = activePage.blocks.find(block => block.id === travel.rankingId)
      if (!map || (travel.rankingId && !old) || old && old.componentId !== 'chart.bar' || !old && activePage.blocks.length >= 12)
        throw new StoreError('conflict', '原图已改变，请重新确认要调整的部门图。')
      const { ranking } = summarizeTravel(travel.facts, population)
      const title = '部门人均出差次数'
      const table: SourceTable = { rows: [], fields: [], provenance: { kind: 'session-input', name: '待绑定数据' } }
      const { block, component } = makeBlock({ componentId: 'chart.bar', title }, 0, 1, table, definitions ?? await loadCatalog(), true)
      const bottom = Math.max(...activePage.blocks.map(b => b.y + b.h))
      let id = old?.id ?? 'department-trips'
      while (!old && base.pages.some(page => page.blocks.some(b => b.id === id))) id += '-1'
      const next = { ...(old ?? { ...block, id, y: bottom, h: 8, binding: { ...block.binding, sourceId: map.binding.sourceId } }),
        draftExample: { rows: ranking, mapping: { category: '部门', value: '人均次数' } } }
      const blocks = old ? activePage.blocks.map(b => b === old ? next : b) : [...activePage.blocks, next]
      const regions = (activePage.draftContext?.regions ?? []).map(r => {
        if (r.id !== 'pending' && !r.blockIds.includes(id)) return r
        const updated = { ...r, blockIds: [id] }
        delete updated.question
        return updated
      })
      const draftContext = { ...activePage.draftContext, travel: { ...travel, rankingId: id, population }, regions,
        confirmedFocus: '部门出差次数 ÷ ' + (population === 'all' ? '部门全员人数（含零出差）' : '实际出差员工去重人数') }
      return persist({ ...base, dependencies: { ...base.dependencies, [component.id]: component.version },
        pages: base.pages.map(page => page === activePage ? { ...page, blocks, draftContext } : page) }, false)
    }
    const edit = readDraftEdit(owner.draftRequirements)
    if (edit) {
      const registry = definitions ?? await loadCatalog()
      const doc = applyScopedDraftEdit(base, activePage, edit, input, registry, owner)
      return persist(doc, edit.kind !== 'keep' && edit.kind !== 'replace' && edit.kind !== 'orientation' && edit.kind !== 'add-text')
    }
  }
  const theme = base?.theme ?? owner.creationTemplate?.theme ?? { mode: 'dark' as const, accent: '#4c8dff', density: 'compact' as const }
  const locked = owner.creationComponents
  if (base && owner.draftRequirements !== undefined) {
    const request = owner.draftRequirements
    if ([input.title, themeMode, layout, plan, input.charts, input.updateBlocks, input.addBlocks, input.removeBlockIds, input.replaceBlocks, input.moveBlock]
      .every(value => value === undefined)) {
      throw new StoreError('bad-request', '请指定需要修改的草稿内容。')
    }
    const rename = activePage ? draftCardRename(request, activePage.blocks) : undefined
    if (!owner.semanticDraft && (requestsDraftCardOperation(request, ADD_DRAFT_BLOCK) && input.addBlocks === undefined
        || requestsDraftCardOperation(request, REMOVE_DRAFT_BLOCK) && input.removeBlockIds === undefined
        || rename && (!rename.blockId || !Array.isArray(input.updateBlocks) || input.updateBlocks.length !== 1
          || !isRecord(input.updateBlocks[0]) || input.updateBlocks[0].blockId !== rename.blockId || input.updateBlocks[0].title !== rename.title))) {
      throw new StoreError('bad-request', '请使用用户所指定的卡片操作，保留其他卡片。')
    }
  }
  if (owner.galleryDraft && owner.semanticDraft && activePage) {
    validateSemanticTargets(activePage, input, owner.draftRequirements ?? '', definitions ?? await loadCatalog(), owner.confirmedDraftTarget === true)
  }
  if (input.moveBlock !== undefined) {
    if (!owner.galleryDraft || !base || !activePage || activePage.positioning === 'freeform' || !isRecord(input.moveBlock)
      || [input.charts, plan, input.updateBlocks, input.addBlocks, input.removeBlockIds, input.replaceBlocks].some(value => value !== undefined)) {
      throw new StoreError('bad-request', '请在当前草稿页单独调整一张卡片的顺序。')
    }
    const from = activePage.blocks.findIndex(block => block.id === (input.moveBlock as Record<string, unknown>).blockId)
    const position = input.moveBlock.position
    if (from < 0 || typeof position !== 'number' || !Number.isInteger(position) || position < 1 || position > activePage.blocks.length) {
      throw new StoreError('bad-request', '请指定当前页的卡片和有效位置。')
    }
    const cards = [...activePage.blocks]
    cards.splice(position - 1, 0, ...cards.splice(from, 1))
    const blocks = layoutDraftBlocks(cards, cards.map(block => ({ columns: block.w, rows: block.h })), layout ?? activePage.layout)
    return persist({ ...base, name: input.title === undefined ? base.name : requiredText(input.title, '成果名称'),
      theme: { ...theme, mode: themeMode ?? theme.mode },
      pages: base.pages.map(entry => entry.id === activePage.id ? { ...activePage, layout: layout ?? activePage.layout, blocks } : entry) })
  }
  if (kind === 'draft' && [input.addBlocks, input.removeBlockIds, input.replaceBlocks].some(value => value !== undefined)) {
    if (!base || !activePage || input.source !== undefined || input.charts !== undefined || layout !== undefined || plan !== undefined || input.updateBlocks !== undefined) {
      throw new StoreError('bad-request', '请在当前草稿版本和页面中单独提交卡片结构修改。')
    }
    const updated = editDraftStructure(base, activePage, input, definitions ?? await loadCatalog(), owner)
    return persist({ ...updated, name: input.title === undefined ? base.name : requiredText(input.title, '成果名称'),
      theme: { ...theme, mode: themeMode ?? theme.mode } })
  }
  if (kind === 'draft' && input.updateBlocks !== undefined) {
    if (!base || !activePage || input.source !== undefined || input.charts !== undefined || layout !== undefined || plan !== undefined) {
      throw new StoreError('bad-request', '请在当前草稿版本和页面中单独修改指定卡片。')
    }
    const page = applyDraftBlockUpdates(activePage, input.updateBlocks, definitions ?? await loadCatalog(), locked)
    return persist({ ...base, name: input.title === undefined ? base.name : requiredText(input.title, '成果名称'),
      theme: { ...theme, mode: themeMode ?? theme.mode }, pages: base.pages.map(entry => entry.id === page.id ? page : entry) })
  }
  if (base && owner.draftRequirements !== undefined && (input.charts !== undefined || plan !== undefined)
      && !replacesDraftComposition(owner.draftRequirements)) {
    throw new StoreError('bad-request', '请使用卡片的准确 ID 仅修改指定卡片。整页替换需要用户明确要求。')
  }
  if (base && activePage && layout !== undefined && input.charts === undefined && plan === undefined && owner.galleryDraft
      && !activePage.positioning) {
    const blocks = layoutDraftBlocks(activePage.blocks, activePage.blocks.map(block => ({ columns: block.w, rows: block.h })), layout)
    return persist({ ...base, name: input.title === undefined ? base.name : requiredText(input.title, '成果名称'),
      theme: { ...theme, mode: themeMode ?? theme.mode },
      pages: base.pages.map(entry => entry.id === activePage.id ? { ...activePage, layout, blocks } : entry) })
  }
  if (owner.creationTemplate) {
    if (kind !== 'draft' || input.source !== undefined) {
      throw new StoreError('bad-request', '请先生成所选模板的待绑定草稿，进入画布后再绑定真实数据。')
    }
    const template = owner.creationTemplate
    if (!base || input.charts === undefined && plan === undefined && layout === undefined) {
      const current = base ?? template
      const name = input.title === undefined ? current.name : requiredText(input.title, '成果名称')
      return persist({ ...current, name, theme: { ...theme, mode: themeMode ?? theme.mode }, templateId: template.id })
    }
  }
  const pending = kind === 'draft' && input.source === undefined
  const matchesSelection = !locked?.length || activePage?.blocks.length === locked.length
    && activePage.blocks.every((block, index) => block.componentId === locked[index].id
      && Object.entries(locked[index].props ?? {}).every(([key, value]) => block.props[key] === value))
  if (base && pending && matchesSelection && input.charts === undefined && plan === undefined && layout === undefined
    && !hasBusinessData(base)) {
    return persist({ ...base, name: input.title === undefined ? base.name : requiredText(input.title, '成果名称'),
      theme: { ...theme, mode: themeMode ?? theme.mode } })
  }
  const table: SourceTable = pending ? { rows: [], fields: [], provenance: { kind: 'session-input', name: '待绑定数据' } }
    : await resolveSessionTable(input.source, owner, store)
  if (locked?.length && (kind === 'template' || kind === 'employee')) throw new StoreError('bad-request', '当前构图使用用户所选的组件。')
  if (kind === 'template') return persist(await instantiateBusinessTemplate(input, table, owner, store))
  if (kind === 'employee') {
    if (employeeTemplate === undefined) throw new StoreError('unavailable', '员工画像模板暂不可用。')
    const doc = await employeeDoc(input, table, owner, store, employeeTemplate)
    return persist(doc)
  }
  const registry = definitions ?? await loadCatalog()
  const evidence = owner.draftRequirements ?? purpose ?? ''
  const chartEvidence = plan?.id === 'employee-basic'
    ? evidence.replace(/(?<!柱线)组合图|(?<!bar-line )\bcombination chart\b/giu, '') : evidence
  const exact = EXACT_CHARTS.test(evidence)
  // A confirmed storyboard already supplies an ordered list. Inferring components from
  // its labels again would move explicitly named cards (notably tables) to the front.
  const orderedBrief = pending && owner.galleryDraft && !base && !owner.semanticDraft && Array.isArray(input.charts)
    && input.draftExamples !== undefined && readStoryboard(evidence)
  const required = !quickPlan && !orderedBrief && owner.galleryDraft && pending && !locked?.length && (!base || replacesDraftComposition(evidence))
    && (owner.draftRequirements !== undefined || exact) ? explicitDraftCharts(chartEvidence, registry) : []
  if (required.length > 12) throw new StoreError('bad-request', '草稿最多支持 12 个指定组件。')
  const recommended = !quickPlan && owner.galleryDraft && !base && !locked?.length
    ? DRAFT_PLANS.find(entry => entry.id === inferDraftPlanId(evidence || purpose || (typeof input.title === 'string' ? input.title : '')))
    : undefined
  const hasFocus = owner.draftRequirements !== undefined && inferDraftPurpose(evidence) !== undefined && recommended?.id !== 'overview'
  const composition = quickPlan ?? (owner.semanticDraft && plan ? plan : !required.length && hasFocus ? recommended : plan ?? recommended)
  const slots = composition && (composition.id === 'travel' || composition.id === 'travel-count')
    ? focusTravelDraftSlots(composition.slots, evidence, composition.id === 'travel-count') : composition?.slots
  let charts = input.charts ?? (pending && locked?.length ? locked.map(item => ({ componentId: item.id }))
    : pending && slots ? slots.map(slot => ({ ...slot, title: slot.title.zh }))
    : pending && activePage ? activePage.blocks.map(block => ({ componentId: block.componentId, title: block.title, props: block.props, style: block.style,
      columns: block.w, rows: block.h })) : undefined)
  if (required.length && (charts === undefined || Array.isArray(charts))) charts = completeDraftCharts(charts ?? [], required, exact)
  const semanticCreation = pending && owner.galleryDraft && owner.semanticDraft && !base && !locked?.length
    && !owner.creationTemplate && Array.isArray(input.charts)
  if (semanticCreation && !required.length && Array.isArray(charts)) {
    const lead = charts.findIndex(chart => isRecord(chart) && chart.role === 'main')
    const ordered = lead > 0 ? [charts[lead], ...charts.filter((_, index) => index !== lead)] : charts
    charts = SINGLE_DRAFT_VIEW.test(evidence) ? ordered.slice(0, 1) : ordered
  }
  if (pending && owner.galleryDraft && !base && !locked?.length && mentionsInternationalGeography(evidence)
    && !required.some(choice => choice.componentId === 'chart.map') && Array.isArray(charts)
    && charts.some(chart => isRecord(chart) && chart.componentId === 'chart.map')) {
    throw new StoreError('bad-request', '真实中国地图只覆盖中国地区。当前境外或全球范围请使用按地区的排序柱图或明细表。')
  }
  if (!owner.semanticDraft && !required.length && hasFocus && Array.isArray(charts) && input.draftExamples === undefined && slots === composition?.slots) {
    const primary = recommended?.slots.find(slot => slot.role === 'main')
    if (primary && registry.some(component => component.id === primary.componentId)) {
      const purpose = getDraftComponentGuidance(primary.componentId, 'props' in primary ? primary.props : undefined).purposes[0]
      const index = charts.findIndex(chart => {
        if (!isRecord(chart) || typeof chart.componentId !== 'string') return false
        if (primary.componentId === chart.componentId) return true
        return getDraftComponentGuidance(chart.componentId, isRecord(chart.props) ? chart.props : undefined).purposes.includes(purpose)
      })
      if (index !== -1 && isRecord(charts[index])) {
        if (index !== 0 && !charts.some(chart => isRecord(chart) && chart.role === 'main')) {
          const card = charts[index]
          charts = [{ ...card, role: 'main' }, ...charts.filter((_, position) => position !== index)]
        }
      } else {
        charts = [{ ...primary, title: primary.title.zh }, ...charts].slice(0, 12)
      }
    }
  }
  if (!quickPlan && owner.galleryDraft && owner.draftRequirements !== undefined && !base && !locked?.length && Array.isArray(charts)) {
    const filtered = simplifyDraftCharts(charts, required.length, registry, owner.semanticDraft)
    if (filtered.length) charts = filtered
  }
  if (!Array.isArray(charts) || (kind === 'chart' ? charts.length !== 1 : charts.length < (kind === 'draft' ? 1 : 2) || charts.length > 12)) {
    throw new StoreError('bad-request', '单图需要一个组件，草稿支持 1 至 12 个组件，组件组需要 2 至 12 个组件。')
  }
  if (locked?.length && (charts.length !== locked.length || charts.some((chart, index) => !isRecord(chart) || chart.componentId !== locked[index].id))) {
    throw new StoreError('bad-request', '请保留用户选择的组件，按所选顺序传入。')
  }
  const examples = pending ? indexDraftExampleRows(input.draftExamples) : undefined
  const chartCount = charts.length
  const proposals = examples && owner.galleryDraft && owner.semanticDraft ? resolveDraftAggregations(charts, examples, owner.draftRequirements) : charts
  const components = proposals.map((chart, index) => {
    const preset = locked?.[index]?.props
    const configured = preset && isRecord(chart) ? { ...chart, variant: undefined, props: { ...isRecord(chart.props) ? chart.props : {}, ...preset } } : chart
    return { chart, ...makeBlock(configured, index, chartCount, table, registry, pending, examples, pending && !base && owner.semanticDraft === true) }
  })
  if (owner.galleryDraft && owner.semanticDraft && examples) checkDraftConsistency(input.draftExamples, examples, components, owner.draftRequirements)
  const pageLayout = layout ?? activePage?.layout ?? 'grid'
  const requestedTitle = input.title === undefined ? undefined : requiredText(input.title, '成果名称')
  const titleContext = [evidence, purpose, base?.name, requestedTitle].filter(Boolean).join('\n')
  const inferredPlan = inferDraftPlanId(titleContext)
  const titlePlan = quickPlan?.id ?? (inferredPlan === 'travel' || inferredPlan === 'travel-count' ? inferredPlan : recommended?.id ?? plan?.id ?? inferredPlan)
  const subject = owner.draftSubject?.trim()
  const compositionName = composition?.id === 'overview' && subject ? subject : composition?.name.zh
  const name = pending && owner.galleryDraft ? draftWorkTitle(requestedTitle ?? base?.name ?? compositionName ?? subject, titleContext, 'zh')
    : requestedTitle ?? base?.name ?? composition?.name.zh ?? (kind === 'chart' ? components[0]?.block.title ?? '会话图表' : pending ? '数图草稿' : '会话组件组')
  const built = pending && owner.galleryDraft && !quickPlan
    ? nameDraftCards(components, titlePlan, subject ?? requestedTitle ?? base?.name)
    : components.map(({ block }) => block)
  const blocks = layoutDraftBlocks(built, pending ? components.map(({ chart }) => chart) : built.map(block => ({ columns: block.w, rows: block.h })), pageLayout)
  const pendingSource = { ...tableSource('session-source', pending ? '待绑定数据' : '会话数据', table),
    ...(pending ? { classification: 'pending' as const } : {}) }
  if (pending && base && activePage) {
    const remaining = base.pages.filter(page => page.id !== activePage.id)
    const replaced = new Set(activePage.blocks.map(block => block.id))
    const used = new Set(remaining.flatMap(page => page.blocks.map(block => block.id)))
    const draftBlocks = blocks.map(block => {
      let id = block.id
      while (used.has(id)) id = `draft-${id}`
      used.add(id)
      return { ...block, id }
    })
    const updatedPage = { ...activePage, layout: pageLayout, blocks: draftBlocks, filters: [] }
    delete updatedPage.positioning
    return persist({
      ...base, name, theme: { ...theme, mode: themeMode ?? theme.mode },
      pages: base.pages.map(page => page.id === activePage.id ? updatedPage : page),
      dataSources: [...base.dataSources.filter(source => source.id !== pendingSource.id), pendingSource],
      interactions: base.interactions.filter(link => !replaced.has(link.source) && !replaced.has(link.target)),
      dependencies: { ...base.dependencies, ...Object.fromEntries(components.map(({ component }) => [component.id, component.version])) },
    }, true, activePage.id)
  }
  return persist({
    id: 'session-artifact', name, description: '', version: '1.0.0', updatedAt: '',
    theme: { ...theme, mode: themeMode ?? theme.mode },
    pages: [{ id: 'page-1', name: '总览', layout: pageLayout, blocks, filters: [] }],
    dataSources: [pendingSource],
    interactions: groupLinks(input.links, components, table.fields),
    dependencies: Object.fromEntries(components.map(({ component }) => [component.id, component.version])),
  }, true, undefined, semanticCreation ? components[0]?.component : undefined)
}
