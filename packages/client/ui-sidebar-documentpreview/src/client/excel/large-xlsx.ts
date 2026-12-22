import { XMLParser } from 'fast-xml-parser'
import { unzipSync } from 'fflate'
import { ExcelPreviewError } from './error.ts'
import { formatCell } from './model.ts'

const MAX_ROWS = 1_048_576
const MAX_COLUMNS = 16_384
const MAX_PART_SIZE = 96 * 1024 * 1024
export const PAGE_ROWS = 100
export const PAGE_COLUMNS = 40

export interface LargeSheet {
  readonly name: string
  readonly rows: number
  readonly columns: number
}

export interface LargePage {
  readonly firstRow: number
  readonly firstColumn: number
  readonly values: readonly (readonly string[])[]
}

type XmlCell = { r?: string; t?: string; s?: string; v?: string; f?: string; is?: RichText }
type RichText = { t?: string | { '#text'?: string }; r?: { t?: string | { '#text'?: string } }[] }
type Member = LargeSheet & { path: string }
type RowIndex = { xml: string; rows: Map<number, [number, number]> }

const parser = new XMLParser({
  ignoreAttributes: false, attributeNamePrefix: '', removeNSPrefix: true,
  parseTagValue: false, trimValues: false, processEntities: false,
  isArray: (tag) => ['Relationship', 'sheet', 'si', 'c', 'r', 'numFmt', 'xf'].includes(tag),
})

function xmlPart(bytes: Uint8Array, name: string): string {
  const archive = unzipSync(bytes, { filter: entry => {
    if (entry.name !== name) return false
    if (entry.originalSize > MAX_PART_SIZE) throw new ExcelPreviewError('tooLarge')
    return true
  } })
  const part = archive[name]
  if (part === undefined) return ''
  const encoding = part[0] === 0xff && part[1] === 0xfe ? 'utf-16le'
    : part[0] === 0xfe && part[1] === 0xff ? 'utf-16be' : 'utf-8'
  const text = new TextDecoder(encoding, { fatal: true }).decode(part)
  if (/<!DOCTYPE|<!ENTITY/iu.test(text)) throw new ExcelPreviewError('invalid')
  return text
}

export function columnNumber(letters: string): number {
  let column = 0
  for (const letter of letters.toUpperCase()) column = column * 26 + letter.charCodeAt(0) - 64
  return column
}

function textValue(field: string | { '#text'?: string } | undefined): string {
  return xmlText(typeof field === 'string' ? field : field?.['#text'] ?? '')
}

function xmlText(value: string): string {
  const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/giu, (reference, entity: string) => {
    if (entity[0] !== '#') return named[entity] ?? reference
    const point = entity[1]?.toLowerCase() === 'x' ? Number.parseInt(entity.slice(2), 16) : Number(entity.slice(1))
    return point >= 1 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff) ? String.fromCodePoint(point) : reference
  })
}

function richText(value: RichText | undefined): string {
  return value?.r?.map(run => textValue(run.t)).join('') ?? textValue(value?.t)
}

function dimensions(xml: string): { rows: number; columns: number } {
  // Some generators omit dimension and some save A1 after filling the sheet.
  const dimension = /<(?:\w+:)?dimension\b[^>]*\bref="(?:[A-Z]+\d+:)?([A-Z]+)(\d+)"/u.exec(xml)
  let rows = dimension ? Number(dimension[2]) : 1
  let columns = dimension ? columnNumber(dimension[1]!) : 1
  for (const match of xml.matchAll(/<(?:\w+:)?row\b[^>]*\br="(\d+)"/gu)) rows = Math.max(rows, Number(match[1]))
  if (dimension === null || columns === 1) {
    for (const match of xml.matchAll(/<(?:\w+:)?c\b[^>]*\br="([A-Z]{1,3})\d+"/gu)) {
      columns = Math.max(columns, columnNumber(match[1]!))
    }
  }
  if (rows > MAX_ROWS || columns > MAX_COLUMNS) throw new ExcelPreviewError('invalid')
  return { rows, columns }
}

/** Keep the compressed source and at most one worksheet index in the parser worker. */
export class LargeXlsx {
  private active: { index: number; values: RowIndex } | undefined
  private strings: string[] | undefined
  private formats: (string | undefined)[] | undefined

  private constructor(private readonly bytes: Uint8Array, private readonly members: readonly Member[]) {}

  get sheets(): readonly LargeSheet[] {
    return this.members.map(({ name, rows, columns }) => ({ name, rows, columns }))
  }

  static open(bytes: Uint8Array, denseLimit: number): LargeXlsx | undefined {
    const workbook = parser.parse(xmlPart(bytes, 'xl/workbook.xml')) as {
      workbook?: { sheets?: { sheet?: { name: string; id: string; state?: string }[] } }
    }
    const relations = parser.parse(xmlPart(bytes, 'xl/_rels/workbook.xml.rels')) as {
      Relationships?: { Relationship?: { Id: string; Target: string; Type: string; TargetMode?: string }[] }
    }
    const paths = new Map(relations.Relationships?.Relationship?.filter(rel =>
      rel.TargetMode !== 'External' && rel.Type.endsWith('/worksheet'),
    ).map(rel => [rel.Id, new URL(xmlText(rel.Target), 'https://workbook.invalid/xl/workbook.xml')]))
    const definitions = workbook.workbook?.sheets?.sheet ?? []
    const members: Member[] = []
    let area = 0
    for (const sheet of definitions) {
      const path = paths.get(sheet.id)
      if (path?.origin !== 'https://workbook.invalid') continue
      const target = decodeURIComponent(path.pathname.slice(1))
      const xml = xmlPart(bytes, target)
      if (xml.length === 0) continue
      const size = dimensions(xml)
      area += size.rows * size.columns
      if (sheet.state !== 'hidden' && sheet.state !== 'veryHidden') members.push({ name: xmlText(sheet.name), path: target, ...size })
    }
    return members.length > 0 && area > denseLimit ? new LargeXlsx(bytes, members) : undefined
  }

  page(sheetIndex: number, row: number, column: number): LargePage {
    const sheet = this.members[sheetIndex]
    if (sheet === undefined || !Number.isSafeInteger(row) || !Number.isSafeInteger(column)
      || row < 1 || column < 1 || row > sheet.rows || column > sheet.columns) throw new ExcelPreviewError('invalid')
    if (this.active?.index !== sheetIndex) {
      const xml = xmlPart(this.bytes, sheet.path)
      const rows = new Map<number, [number, number]>()
      for (const tag of xml.matchAll(/<((?:\w+:)?row)\b([^>]*)(?:\/>|>[\s\S]*?<\/\1>)/gu)) {
        const address = /\br="(\d+)"/u.exec(tag[2]!)
        if (address !== null) rows.set(Number(address[1]), [tag.index, tag.index + tag[0].length])
      }
      this.active = { index: sheetIndex, values: { xml, rows } }
    }
    const count = Math.min(PAGE_COLUMNS, sheet.columns - column + 1)
    const values: string[][] = []
    for (let index = row; index < row + PAGE_ROWS && index <= sheet.rows; index++) {
      const cells = new Array<string>(count).fill('')
      const segment = this.active.values.rows.get(index)
      if (segment !== undefined) {
        const parsed = parser.parse(this.active.values.xml.slice(...segment)) as { row?: { c?: XmlCell[] } }
        for (const cell of parsed.row?.c ?? []) {
          const position = /^([A-Z]{1,3})\d+$/u.exec(cell.r ?? '')
          if (position === null) continue
          const offset = columnNumber(position[1]!) - column
          if (offset >= 0 && offset < count) cells[offset] = this.cellText(cell)
        }
      }
      values.push(cells)
    }
    return { firstRow: row, firstColumn: column, values }
  }

  private cellText(cell: XmlCell): string {
    if (cell.t === 'inlineStr') return richText(cell.is)
    if (cell.t === 's') {
      if (this.strings === undefined) {
        const shared = parser.parse(xmlPart(this.bytes, 'xl/sharedStrings.xml')) as { sst?: { si?: RichText[] } }
        this.strings = shared.sst?.si?.map(richText) ?? []
      }
      return this.strings[Number(cell.v)] ?? ''
    }
    if (cell.t === 'b') return cell.v === '1' ? 'TRUE' : 'FALSE'
    if (cell.s !== undefined && cell.v !== undefined && (cell.t === undefined || cell.t === 'n')) {
      this.formats ??= this.readFormats()
      const format = this.formats[Number(cell.s)]
      const value = Number(cell.v)
      if (format !== undefined && Number.isFinite(value)) return String(formatCell({ v: value }, format).m ?? cell.v)
    }
    return cell.v ? xmlText(cell.v) : cell.f === undefined ? '' : '=' + xmlText(cell.f)
  }

  private readFormats(): (string | undefined)[] {
    const document = parser.parse(xmlPart(this.bytes, 'xl/styles.xml')) as {
      styleSheet?: {
        numFmts?: { numFmt?: { numFmtId: string; formatCode: string }[] }
        cellXfs?: { xf?: { numFmtId: string }[] }
      }
    }
    const formats = new Map<string, string>([
      ['2', '0.00'], ['3', '#,##0'], ['4', '#,##0.00'], ['9', '0%'], ['10', '0.00%'],
      ['14', 'yyyy-mm-dd'], ['15', 'd-mmm-yy'], ['16', 'd-mmm'], ['17', 'mmm-yy'],
      ['18', 'h:mm AM/PM'], ['19', 'h:mm:ss AM/PM'], ['20', 'h:mm'], ['21', 'h:mm:ss'], ['22', 'yyyy-mm-dd hh:mm'],
    ])
    for (const entry of document.styleSheet?.numFmts?.numFmt ?? []) formats.set(entry.numFmtId, xmlText(entry.formatCode))
    return document.styleSheet?.cellXfs?.xf?.map(entry => formats.get(entry.numFmtId)) ?? []
  }
}
