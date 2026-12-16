import { extname } from 'node:path'
import { inflateRawSync } from 'node:zlib'
import type { FileAttachmentRef } from '@deepseek-ai/dsh-attachment'
import { read as readWorkbook, utils as workbookUtils } from 'xlsx'
import { isRecord } from '../shared/schema'
import type { DataProvenance, WorkbenchDoc } from '../shared/types'
import { StoreError } from './projects'
import { requiredText, type SessionArtifactStore } from './session-artifacts'

export type Row = Record<string, string | number | boolean | null>
export interface SourceTable {
  rows: Row[]
  fields: string[]
  provenance: DataProvenance
}

export interface SessionInput {
  sessionId: string
  attachments: readonly FileAttachmentRef[]
  read?: (ref: FileAttachmentRef, signal: AbortSignal) => AsyncIterable<Uint8Array>
  projectSource?: (sourceId: string) => Promise<{ projectId: string; rows: Record<string, unknown>[] }>
  creationComponents?: readonly import('../shared/types').CreationComponent[] | undefined
  creationTemplate?: WorkbenchDoc | undefined
  galleryDraft?: boolean | undefined
  draftRequirements?: string | undefined
  draftSubject?: string | undefined
  draftQuickPlan?: import('../shared/draftPlans').DraftPlanId
  semanticDraft?: true
  confirmedDraftTarget?: true
  confirmedDraftFocus?: string | undefined
  historicalDraft?: true
  canvas?: import('../shared/project-conversation').SessionCanvasContext | undefined
  signal: AbortSignal
}

const MAX_BYTES = 4 * 1024 * 1024
const MAX_EXPANDED = 32 * 1024 * 1024
const MAX_ROWS = 5000
const MAX_FIELDS = 128
const RESERVED_FIELDS = new Set(['__proto__', 'constructor', 'prototype'])

function invalid(message: string): never {
  throw new StoreError('invalid-data', message)
}

function validateField(field: string): void {
  if (field.trim() === '' || field.length > 200 || RESERVED_FIELDS.has(field)) invalid('字段名为空、过长或保留。')
}

function primitive(value: unknown): value is Row[string] {
  return value === null || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))
    || (typeof value === 'string' && value.length <= 8192)
}

export function validateRows(value: unknown): { rows: Row[]; fields: string[] } {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_ROWS) invalid(`需要 1 至 ${MAX_ROWS} 行数据。`)
  const fields = new Set<string>()
  let totalTextBytes = 0
  for (const row of value) {
    if (!isRecord(row)) invalid('数据行必须是由字段名和值组成的对象。')
    for (const [field, cell] of Object.entries(row)) {
      validateField(field)
      if (!primitive(cell)) invalid('数据值必须是有限数字、布尔值、空值或最多 8192 字符的文本。')
      fields.add(field)
      totalTextBytes += Buffer.byteLength(field) + (typeof cell === 'string' ? Buffer.byteLength(cell) : 8)
    }
    if (fields.size > MAX_FIELDS || totalTextBytes > MAX_BYTES) invalid('数据列数或内容大小超过上限。')
  }
  if (fields.size === 0) invalid('数据没有可用字段。')
  return { rows: value as Row[], fields: [...fields] }
}

function matrixRows(matrix: unknown[][]): { rows: Row[]; fields: string[] } {
  const [headers, ...body] = matrix
  if (headers === undefined || headers.length === 0 || headers.length > MAX_FIELDS) invalid('首行应包含有效的表头。')
  const fields = (headers as unknown[]).map(cell => typeof cell === 'string' ? cell.trim() : String(cell ?? '').trim())
  fields.forEach(validateField)
  if (new Set(fields).size !== fields.length) invalid('表头字段重复。')
  const rows = body.filter(row => row.some(cell => cell !== '' && cell !== null && cell !== undefined)).map(row => {
    if (row.length > fields.length) invalid('数据列多于表头字段。')
    return Object.fromEntries(fields.map((field, index) => {
      const value = row[index]
      return [field, value instanceof Date ? value.toISOString() : value ?? null]
    }))
  })
  return validateRows(rows)
}

function csvRows(bytes: Buffer): unknown[][] {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let state: 'plain' | 'quoted' | 'after-quote' = 'plain'
  const finishField = () => {
    row.push(field)
    if (row.length > MAX_FIELDS) invalid('CSV 数据列数超过上限。')
    field = ''
    state = 'plain'
  }
  const finishRow = () => {
    finishField()
    if (row.some(cell => cell !== '')) rows.push(row)
    if (rows.length > MAX_ROWS + 1) invalid('CSV 数据行数超过上限。')
    row = []
  }
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (state === 'quoted') {
      if (char === '"' && text[index + 1] === '"') { field += '"'; index += 1 }
      else if (char === '"') state = 'after-quote'
      else field += char
    } else if (char === ',') finishField()
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index += 1
      finishRow()
    } else if (state === 'after-quote') invalid('CSV 引号后的字符无效。')
    else if (char === '"') {
      if (field !== '') invalid('CSV 字段内的引号未转义。')
      state = 'quoted'
    } else field += char
    if (field.length > 8192) invalid('CSV 单元格文本超过上限。')
  }
  if (state === 'quoted') invalid('CSV 存在未闭合引号。')
  if (field !== '' || row.length > 0) finishRow()
  return rows
}

function checkWorkbookZip(bytes: Buffer): void {
  const end = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  if (end < 0 || end + 22 > bytes.length || end + 22 + bytes.readUInt16LE(end + 20) !== bytes.length
    || bytes.readUInt32LE(end + 4) !== 0) invalid('XLSX 压缩目录无效。')
  const entries = bytes.readUInt16LE(end + 10)
  let position = bytes.readUInt32LE(end + 16)
  if (entries === 0 || entries > 1024 || bytes.readUInt16LE(end + 8) !== entries
    || position + bytes.readUInt32LE(end + 12) !== end) invalid('XLSX 压缩目录超出限制。')
  let expanded = 0
  for (let entry = 0; entry < entries; entry += 1) {
    if (position + 46 > end || bytes.readUInt32LE(position) !== 0x02014b50) invalid('XLSX 压缩目录项无效。')
    const method = bytes.readUInt16LE(position + 10)
    const compressedSize = bytes.readUInt32LE(position + 20)
    const size = bytes.readUInt32LE(position + 24)
    const extra = bytes.readUInt16LE(position + 30)
    const local = bytes.readUInt32LE(position + 42)
    const directory = bytes.readUInt32LE(end + 16)
    const centralExtra = position + 46 + bytes.readUInt16LE(position + 28)
    position = centralExtra + extra + bytes.readUInt16LE(position + 32)
    if (position > end || ![0, 8].includes(method) || local + 30 > directory || bytes.readUInt32LE(local) !== 0x04034b50
      || bytes.readUInt16LE(local + 8) !== method || (bytes.readUInt16LE(local + 6) & 0x2041) !== 0) invalid('XLSX 压缩条目无效。')
    const localExtra = local + 30 + bytes.readUInt16LE(local + 26)
    const offset = localExtra + bytes.readUInt16LE(local + 28)
    // ZIP64 can override the inspected lengths in the workbook reader.
    for (const [start, limit] of [[centralExtra, centralExtra + extra], [localExtra, offset]] as const) {
      if (limit > end) invalid('XLSX 压缩条目越界。')
      for (let next = start; next < limit;) {
        if (next + 4 > limit || bytes.readUInt16LE(next) === 1) invalid('XLSX 的 ZIP 扩展字段无效。')
        next += 4 + bytes.readUInt16LE(next + 2)
        if (next > limit) invalid('XLSX 的 ZIP 扩展字段越界。')
      }
    }
    const usesDescriptor = (bytes.readUInt16LE(local + 6) & 8) !== 0
    const localCompressed = bytes.readUInt32LE(local + 18)
    const localSize = bytes.readUInt32LE(local + 22)
    if (offset + compressedSize > directory || expanded + size > MAX_EXPANDED
      || (localCompressed !== compressedSize && (!usesDescriptor || localCompressed !== 0))
      || (localSize !== size && (!usesDescriptor || localSize !== 0))) invalid('XLSX 解压大小超出限制或与记录不符。')
    const actual = method === 0 ? compressedSize : inflateRawSync(bytes.subarray(offset, offset + compressedSize), { maxOutputLength: Math.max(1, size) }).length
    if (actual !== size) invalid('XLSX 解压大小与记录不符。')
    expanded += size
  }
  if (position !== end) invalid('XLSX 压缩目录长度无效。')
}

function fromWorkbook(bytes: Buffer, requestedSheet: string | undefined): { rows: Row[]; fields: string[]; sheet: string } {
  checkWorkbookZip(bytes)
  const workbook = readWorkbook(bytes, { type: 'buffer', cellDates: true, sheetRows: MAX_ROWS + 2, ...(requestedSheet === undefined ? {} : { sheets: requestedSheet }) })
  if (requestedSheet === undefined && workbook.SheetNames.length !== 1) invalid(`XLSX 含多个工作表，请通过 sheet 指定表名。可用表：${workbook.SheetNames.slice(0, 12).join('、')}`)
  const sheet = requestedSheet ?? workbook.SheetNames[0]
  const worksheet = sheet === undefined || !Object.hasOwn(workbook.Sheets, sheet) ? undefined : workbook.Sheets[sheet]
  if (sheet === undefined || worksheet === undefined || worksheet['!ref'] === undefined) invalid('指定的工作表不存在或为空。')
  const range = workbookUtils.decode_range(worksheet['!ref'])
  if (range.e.c - range.s.c + 1 > MAX_FIELDS || range.e.r - range.s.r > MAX_ROWS) invalid('XLSX 工作表的行列数超过上限。')
  return { ...matrixRows(workbookUtils.sheet_to_json<unknown[]>(worksheet, { header: 1, defval: null, raw: true, blankrows: false })), sheet }
}

export function importWorkbenchTable(name: string, encoded: unknown): { rows: Row[]; fields: string[] } {
  const extension = extname(name).toLowerCase()
  if (!['.csv', '.xlsx', '.json'].includes(extension)) invalid('请选择 CSV、XLSX 或 JSON 表格文件。')
  if (typeof encoded !== 'string' || encoded.length > 4 * Math.ceil(MAX_BYTES / 3)) invalid('文件超过 4 MiB 上限。')
  const bytes = Buffer.from(encoded, 'base64')
  if (bytes.length === 0 || bytes.length > MAX_BYTES || bytes.toString('base64') !== encoded) invalid('文件为空、超过上限或编码无效。')
  try {
    if (extension === '.csv') return matrixRows(csvRows(bytes))
    if (extension === '.xlsx') {
      const { rows, fields } = fromWorkbook(bytes, undefined)
      return { rows, fields }
    }
    return validateRows(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)))
  } catch (error) {
    if (error instanceof StoreError) throw error
    return invalid('无法解析文件，请检查表格格式和编码。')
  }
}

export async function resolveSessionTable(input: unknown, owner: SessionInput, store: SessionArtifactStore): Promise<SourceTable> {
  owner.signal.throwIfAborted()
  if (!isRecord(input) || ['attachmentId', 'artifactId', 'projectSourceId', 'rows'].filter(key => Object.hasOwn(input, key)).length !== 1) {
    throw new StoreError('bad-request', '请提供且仅提供附件、会话成果、已保存项目数据源或原始数据行中的一种来源。')
  }
  if (Object.hasOwn(input, 'projectSourceId')) {
    const sourceId = requiredText(input.projectSourceId, '项目数据源 ID')
    if (owner.projectSource === undefined) throw new StoreError('not-found', '该会话未绑定工作台项目。')
    const { projectId, rows } = await owner.projectSource(sourceId)
    return { ...validateRows(rows), provenance: { kind: 'project', projectId, sourceId } }
  }
  if (Object.hasOwn(input, 'rows')) return {
    ...validateRows(input.rows),
    provenance: { kind: 'session-input', name: input.inputName === undefined ? '会话输入数据' : requiredText(input.inputName, '来源名称') },
  }
  if (Object.hasOwn(input, 'artifactId')) {
    const artifactId = requiredText(input.artifactId, 'artifactId')
    const revisionId = input.revisionId === undefined ? undefined : requiredText(input.revisionId, 'revisionId')
    const { doc, receipt } = store.get(owner.sessionId, artifactId, revisionId)
    const source = input.sourceId === undefined && doc.dataSources.length === 1 ? doc.dataSources[0]
      : doc.dataSources.find(item => item.id === input.sourceId)
    if (source === undefined) throw new StoreError('invalid-data', '请指定成果中的数据源 sourceId。')
    return { ...validateRows(source.rows), provenance: { kind: 'artifact', artifactId, revisionId: receipt.revisionId, sourceId: source.id } }
  }
  const reference = requiredText(input.attachmentId, '附件 ID 或文件名')
  // A name is a lookup key in this conversation's admitted file references.
  // The caller never supplies a host path or a fabricated reference to the provider.
  const exactId = owner.attachments.find(item => item.attachmentId === reference)
  const names = new Map(owner.attachments.filter(item => item.name === reference).map(item => [item.attachmentId, item]))
  if (exactId === undefined && names.size > 1) throw new StoreError('ambiguous-attachment', '会话中有多个同名附件，请使用附件 ID。')
  const attachment = exactId ?? names.values().next().value
  if (attachment === undefined) throw new StoreError('attachment-not-found', '当前会话中找不到指定附件。')
  if (owner.read === undefined) throw new StoreError('unavailable', '宿主的附件读取服务暂不可用。')
  const extension = extname(attachment.name).toLowerCase()
  if (extension !== '.csv' && extension !== '.xlsx') invalid('附件格式须为 CSV 或 XLSX。')
  if (attachment.bytes > MAX_BYTES) invalid('附件超过 4 MiB 上限。')
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    for await (const chunk of owner.read(attachment, owner.signal)) {
      size += chunk.byteLength
      if (size > MAX_BYTES || size > attachment.bytes) invalid('附件大小超过上限或与记录不符。')
      chunks.push(chunk)
    }
    if (size !== attachment.bytes) invalid('附件大小与记录不符。')
    const bytes = Buffer.concat(chunks, size)
    const provenance = { kind: 'attachment' as const, attachmentId: attachment.attachmentId, name: attachment.name }
    if (extension === '.csv') return { ...matrixRows(csvRows(bytes)), provenance }
    const requestedSheet = input.sheet === undefined ? undefined : requiredText(input.sheet, '工作表名称')
    const { rows, fields, sheet } = fromWorkbook(bytes, requestedSheet)
    return { rows, fields, provenance: { ...provenance, sheet } }
  } catch (error) {
    owner.signal.throwIfAborted()
    if (error instanceof StoreError) throw error
    throw new StoreError('invalid-data', '附件读取失败，或文件不符合 CSV/XLSX 格式。')
  }
}
