import { isRecord } from '../shared/schema'
import type { DataSource, WorkbenchDoc } from '../shared/types'
import { StoreError } from './projects'
import { requiredText, type SessionArtifactStore } from './session-artifacts'
import { resolveSessionTable, type Row, type SessionInput, type SourceTable } from './session-tables'
import { BUSINESS_TEMPLATES, loadBundledTemplates } from './templates'

function invalidFields(message: string): never {
  throw new StoreError('invalid-fields', message)
}

function identity(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''
}

function measure(value: unknown, field: string): number {
  const text = identity(value)
  const number = Number(text)
  if (text === '' || !Number.isFinite(number)) invalidFields(`${field} 需要有效数值。`)
  return number
}

function bindTable(source: DataSource, input: SourceTable, fields: unknown, required: readonly string[]): DataSource {
  const columns = source.fields ?? []
  if (!isRecord(fields)) invalidFields(`${source.name} 的字段映射必须是对象。`)
  for (const [field, column] of Object.entries(fields)) {
    if (!columns.includes(field) || typeof column !== 'string' || !input.fields.includes(column)) {
      invalidFields(`${source.name} 的角色 ${field} 或来源字段 ${String(column)} 不存在。`)
    }
  }
  const mapped = columns.map(field => [field, (fields[field] as string | undefined) ?? field] as const)
  const rows: Row[] = input.rows.map(row => Object.fromEntries(mapped.map(([key, column]) => [key, Object.hasOwn(row, column) ? row[column] ?? null : null])))
  for (const field of required) {
    if (rows.some(row => identity(row[field]) === '')) invalidFields(`${source.name} 每条记录都需要 ${field}。`)
  }
  return { ...source, rows, provenance: input.provenance }
}

function normalizeRoster(source: DataSource): Map<string, Record<string, unknown>> {
  const roster = new Map<string, Record<string, unknown>>()
  for (const row of source.rows) {
    const id = identity(row.empId)
    if (roster.has(id)) invalidFields('人员名册的工号 empId 必须唯一。')
    row.empId = id
    roster.set(id, row)
  }
  return roster
}

async function bindPersonal(doc: WorkbenchDoc, input: Record<string, unknown>, roster: SourceTable, owner: SessionInput, store: SessionArtifactStore): Promise<void> {
  const [profile, performance, evidence] = doc.dataSources
  if (profile === undefined || performance === undefined || evidence === undefined) {
    throw new StoreError('unavailable', '员工个人画像的模板数据源不完整。')
  }
  const source = bindTable(profile, roster, input.fields ?? input.employeeFields ?? {}, ['empId', 'name'])
  const employees = normalizeRoster(source)
  const employeeId = input.employeeId === undefined && employees.size === 1 ? employees.keys().next().value : identity(input.employeeId)
  const employee = employeeId === undefined ? undefined : employees.get(employeeId)
  if (employee === undefined) invalidFields('请使用名册中的唯一工号 employeeId 选择一名员工。')
  source.rows = [employee]

  const supplemental = new Map([
    [performance.id, { source: performance, fields: ['empId', 'quarter', 'score'] }],
    [evidence.id, { source: evidence, fields: ['empId', 'label', 'detail'] }],
  ])
  const tables = input.employeeTables ?? []
  if (!Array.isArray(tables) || tables.length > supplemental.size) {
    throw new StoreError('bad-request', '员工个人画像最多支持绩效和成果证据两张补充表。')
  }
  const received = new Map<string, DataSource>()
  for (const entry of tables) {
    const definition = isRecord(entry) && typeof entry.sourceId === 'string' ? supplemental.get(entry.sourceId) : undefined
    if (definition === undefined || received.has(definition.source.id) || !isRecord(entry)) {
      throw new StoreError('bad-request', '员工个人画像补充表的 sourceId 无效或重复。')
    }
    const raw = await resolveSessionTable(entry.source, owner, store)
    const table = bindTable(definition.source, raw, entry.fields ?? {}, definition.fields)
    for (const row of table.rows) {
      const id = identity(row.empId)
      if (!employees.has(id)) invalidFields(`${table.name} 含未匹配的工号 empId。`)
      row.empId = id
      if (table.id === performance.id) row.score = measure(row.score, '绩效评分 score')
    }
    table.rows = table.rows.filter(row => row.empId === employeeId)
    received.set(table.id, table)
  }
  doc.dataSources = [source, received.get(performance.id) ?? performance, received.get(evidence.id) ?? evidence]
}

function bindOrganization(doc: WorkbenchDoc, input: Record<string, unknown>, raw: SourceTable, source: DataSource): void {
  const personnel = bindTable(source, raw, input.fields ?? {}, ['empId', 'name', 'dept'])
  normalizeRoster(personnel)
  doc.dataSources = [personnel]
  const hasEducation = personnel.rows.some(row => identity(row.education) !== '')
  for (const row of personnel.rows) {
    row.dept = identity(row.dept)
    if (hasEducation) row.education = identity(row.education) || '未填写'
  }
  if (hasEducation) return
  for (const page of doc.pages) {
    page.blocks = page.blocks.filter(block => block.id !== 'structure-education')
    const department = page.blocks.find(block => block.id === 'structure-departments')
    if (department !== undefined) department.w = 12
  }
  doc.interactions = doc.interactions.filter(link => link.source !== 'structure-education')
}

function bindComposition(doc: WorkbenchDoc, input: Record<string, unknown>, raw: SourceTable, source: DataSource): void {
  const composition = bindTable(source, raw, input.fields ?? {}, ['category', 'value'])
  let total = 0
  for (const row of composition.rows) {
    const value = measure(row.value, '构成数值 value')
    total += value
    if (value < 0 || !Number.isFinite(total)) invalidFields('构成数值需为非负数，且合计须为有限数。')
    row.category = identity(row.category)
    row.value = value
    row.label = row.label ?? row.category
    row.detail = row.detail ?? value
  }
  doc.dataSources = [composition]
}

export async function instantiateBusinessTemplate(input: Record<string, unknown>, raw: SourceTable, owner: SessionInput, store: SessionArtifactStore): Promise<WorkbenchDoc> {
  const id = requiredText(input.templateId, 'templateId')
  if (id !== BUSINESS_TEMPLATES.personal && id !== BUSINESS_TEMPLATES.organization && id !== BUSINESS_TEMPLATES.composition) {
    throw new StoreError('bad-request', '请选择员工个人画像、组织人员结构或构成分析模板。')
  }
  const template = (await loadBundledTemplates()).find(doc => doc.id === id)
  if (template === undefined) throw new StoreError('unavailable', '业务模板暂不可用。')
  const doc = structuredClone(template)
  const [source] = doc.dataSources
  if (source === undefined) throw new StoreError('unavailable', '业务模板的数据源不完整。')
  if (input.title !== undefined) doc.name = requiredText(input.title, '成果名称')
  if (id === BUSINESS_TEMPLATES.personal) await bindPersonal(doc, input, raw, owner, store)
  else if (id === BUSINESS_TEMPLATES.organization) bindOrganization(doc, input, raw, source)
  else bindComposition(doc, input, raw, source)
  return doc
}
