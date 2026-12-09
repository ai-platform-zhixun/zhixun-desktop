import { readFile } from 'node:fs/promises'
import { VIZ_EVENT_TYPES, type Interaction, type InteractionAction, type VizEventType } from '../shared/events'
import { isRecord, type LocalText } from '../shared/schema'
import { distinctValues } from '../shared/transforms'
import type { Block, DataSource, TransformOp, WorkbenchDoc } from '../shared/types'
import { StoreError } from './projects'
import { requiredText, type SessionArtifactStore } from './session-artifacts'
import { resolveSessionTable, type Row, type SessionInput, type SourceTable } from './session-tables'
import { instantiateBusinessTemplate } from './business-templates'

export interface CatalogComponent {
  id: string
  kind: string
  name: LocalText
  description: LocalText
  version: string
  fields: { key: string; role: string; required: boolean; multiple?: boolean; label: LocalText }[]
  events: { type: VizEventType; payload: string }[]
  suggestedMapping: Record<string, string>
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
        if (fn !== 'sum' && fn !== 'avg' && fn !== 'count' && fn !== 'min' && fn !== 'max') break
        const groupField = requireField(step.groupField)
        const valueField = requireField(step.valueField)
        if (valueField === groupField) invalidFields('聚合字段应与分组字段不同。')
        fields.clear()
        fields.add(groupField).add(valueField)
        return { op: 'aggregate', groupField, valueField, fn }
      }
      case 'timeRange':
        if ((step.from === undefined || (typeof step.from === 'string' && Number.isFinite(Date.parse(step.from))))
          && (step.to === undefined || (typeof step.to === 'string' && Number.isFinite(Date.parse(step.to))))) {
          return { op: 'timeRange', field: requireField(step.field), ...(step.from === undefined ? {} : { from: step.from }), ...(step.to === undefined ? {} : { to: step.to }) }
        }
        break
      case 'ratio':
      case 'format': {
        const field = requireField(step.field)
        const as = requiredText(step.as, '变换输出字段')
        if (['__proto__', 'constructor', 'prototype'].includes(as)) invalidFields('变换输出字段为保留字段。')
        fields.add(as)
        if (step.op === 'ratio') return { op: 'ratio', field, as }
        if (step.pattern === 'number' || step.pattern === 'date' || step.pattern === 'percent') return { op: 'format', field, as, pattern: step.pattern }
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

function makeBlock(value: unknown, index: number, count: number, table: SourceTable, catalog: readonly CatalogComponent[]): { block: Block; component: CatalogComponent } {
  if (!isRecord(value)) throw new StoreError('bad-request', '组件配置应为对象。')
  const componentId = requiredText(value.componentId, '组件 ID')
  const component = catalog.find(item => item.id === componentId)
  if (component === undefined) throw new StoreError('unknown-component', `组件 ${componentId} 未注册。`)
  const mapping = textRecord(value.mapping ?? {}, '组件字段')
  const { transforms, fields } = validatedTransforms(value.transforms, table.fields)
  for (const field of component.fields) {
    if (field.required && mapping[field.key] === undefined) invalidFields(`组件 ${componentId} 需要字段角色 ${field.key}。`)
  }
  for (const [key, expression] of Object.entries(mapping)) {
    const role = component.fields.find(field => field.key === key)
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
  return { component, block: {
    id: `block-${index + 1}`, componentId, title: value.title === undefined ? component.name.zh : requiredText(value.title, '组件名称'),
    x: count === 1 ? 0 : index % 2 * 6, y: Math.floor(index / 2) * 5, w: count === 1 ? 12 : 6, h: 5,
    props: (value.props ?? {}) as Record<string, unknown>, style: (value.style ?? {}) as Record<string, unknown>,
    binding: { sourceId: 'session-source', mapping, transforms },
  } }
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
  const expected = new Map(template.dataSources.map(source => [source.id, [...new Set(source.rows.flatMap(row => Object.keys(row)))]]))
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

export async function executeVisualWorkbench(store: SessionArtifactStore, input: Record<string, unknown>, owner: SessionInput, employeeTemplate?: WorkbenchDoc, definitions?: CatalogComponent[]) {
  if (owner.sessionId.trim() === '') throw new StoreError('session-required', '请在智询会话中运行此工具。')
  const kind = input.kind
  if (kind !== 'chart' && kind !== 'group' && kind !== 'employee' && kind !== 'template') {
    throw new StoreError('bad-request', '成果类型须为 chart、group、employee 或 template。')
  }
  const artifactId = input.artifactId === undefined ? undefined : requiredText(input.artifactId, 'artifactId')
  const revisionId = input.revisionId === undefined ? undefined : requiredText(input.revisionId, 'revisionId')
  if ((artifactId === undefined) !== (revisionId === undefined)) throw new StoreError('bad-request', '更新会话成果需要同时提供 artifactId 与 revisionId。')
  const persist = (doc: WorkbenchDoc) => {
    owner.signal.throwIfAborted()
    return artifactId === undefined ? store.create(owner.sessionId, doc) : store.save(owner.sessionId, artifactId, revisionId, doc)
  }
  const table = await resolveSessionTable(input.source, owner, store)
  if (kind === 'template') return persist(await instantiateBusinessTemplate(input, table, owner, store))
  if (kind === 'employee') {
    if (employeeTemplate === undefined) throw new StoreError('unavailable', '员工画像模板暂不可用。')
    const doc = await employeeDoc(input, table, owner, store, employeeTemplate)
    return persist(doc)
  }
  const charts = input.charts
  if (!Array.isArray(charts) || (kind === 'chart' ? charts.length !== 1 : charts.length < 2 || charts.length > 12)) {
    throw new StoreError('bad-request', '单图需要一个组件，组件组需要 2 至 12 个组件。')
  }
  const registry = definitions ?? await loadCatalog()
  const components = charts.map((chart, index) => makeBlock(chart, index, charts.length, table, registry))
  const blocks = components.map(({ block }) => block)
  const name = input.title === undefined ? (kind === 'chart' ? blocks[0]?.title ?? '会话图表' : '会话组件组') : requiredText(input.title, '成果名称')
  return persist({
    id: 'session-artifact', name, description: '', version: '1.0.0', updatedAt: '',
    theme: { mode: 'dark', accent: '#4c8dff', density: 'compact' },
    pages: [{ id: 'page-1', name: '总览', layout: 'grid', blocks, filters: [] }],
    dataSources: [tableSource('session-source', '会话数据', table)], interactions: groupLinks(input.links, components, table.fields),
    dependencies: Object.fromEntries(components.map(({ component }) => [component.id, component.version])),
  })
}
