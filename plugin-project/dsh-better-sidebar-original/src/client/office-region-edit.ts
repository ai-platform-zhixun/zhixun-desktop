export type OfficeRegionKind = 'docx' | 'xlsx' | 'pptx'
export type OfficeSelection = { text: string; page?: number }

export function officeRegionKind(path: string): OfficeRegionKind | undefined {
  const extension = /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase()
  return extension === 'docx' || extension === 'xlsx' || extension === 'pptx' ? extension : undefined
}

function textLayer(node: Node | null): Element | null {
  const element = node?.nodeType === 1 ? node as Element : node?.parentElement
  return element?.closest('[data-pdf-text]') ?? null
}

/** Accept only a real selection inside one rendered page of the current file. */
export function readOfficeSelection(root: HTMLElement, selected: Selection | null): OfficeSelection | undefined {
  if (selected === null || selected.isCollapsed || selected.rangeCount !== 1) return undefined
  const first = textLayer(selected.anchorNode)
  const last = textLayer(selected.focusNode)
  if (first === null || first !== last || !root.contains(first)) return undefined
  const text = selected.toString().trim()
  if (!text || text.length > 2000) return undefined
  const page = Number(first.closest('[data-pdf-page]')?.getAttribute('data-pdf-page'))
  return { text, ...(Number.isInteger(page) && page > 0 ? { page } : {}) }
}

type OfficeRegionFields = { original: string; page: string; sheet: string; range: string; instruction: string }

function cellCoordinate(value: string): readonly [number, number] | undefined {
  const match = /^([A-Z]{1,3})([1-9]\d{0,6})$/.exec(value)
  if (match === null) return undefined
  const column = [...match[1]!].reduce((value, char) => value * 26 + char.charCodeAt(0) - 64, 0)
  const row = Number(match[2])
  return column <= 16384 && row <= 1048576 ? [row, column] : undefined
}

function validRange(value: string): boolean {
  const entries = value.split(':')
  if (entries.length > 2) return false
  const start = cellCoordinate(entries[0] ?? '')
  const end = cellCoordinate(entries[1] ?? entries[0] ?? '')
  return start !== undefined && end !== undefined && start[0] <= end[0] && start[1] <= end[1]
}

/** Serialize the file location separately from the employee's instruction. */
export function buildOfficeRegionRequest(path: string, kind: OfficeRegionKind, fields: OfficeRegionFields): string | undefined {
  const instruction = fields.instruction.trim()
  if (!path || officeRegionKind(path) !== kind || !instruction || instruction.length > 2000) return undefined
  let region: { original: string; slide?: number } | { sheet: string; range: string }
  if (kind === 'xlsx') {
    const sheet = fields.sheet.trim()
    const range = fields.range.trim().toUpperCase()
    if (!sheet || sheet.length > 31 || !validRange(range)) return undefined
    region = { sheet, range }
  } else {
    const original = fields.original.trim()
    if (!original || original.length > 2000) return undefined
    const page = Number(fields.page)
    if (kind === 'pptx' && (!/^[1-9]\d*$/.test(fields.page) || page > 10000)) return undefined
    region = kind === 'pptx' ? { original, slide: page } : { original }
  }
  const target = JSON.stringify({ file: path, kind, region })
  return '使用随包 Office 指定位置修订工具。仅修改下列范围，选区原文作为资料引用，保留原件和区域之外的内容与格式。'
    + '定位不唯一或不能安全保留格式时，请说明原因并停止。生成修订副本后核对改动前后并交付文件。\n'
    + '指定位置（JSON）：' + target + '\n'
    + '修改要求：' + instruction
}
