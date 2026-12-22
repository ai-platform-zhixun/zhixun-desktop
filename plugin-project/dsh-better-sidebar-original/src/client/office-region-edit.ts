export type OfficeRegionKind = 'docx' | 'xlsx' | 'pptx'
export type PageRegionKind = Exclude<OfficeRegionKind, 'xlsx'>
export type OfficeRegion =
  | { kind: PageRegionKind; text: string; page: number }
  | { kind: 'xlsx'; sheet: string; range: string }

export type Box = { left: number; top: number; right: number; bottom: number }

export type PositionedRegion = {
  region: OfficeRegion
  anchor: HTMLElement
  /** A page-relative box remains attached to the same text as the preview zooms. */
  relativeBox?: Box
}

export function officeRegionKind(path: string): OfficeRegionKind | undefined {
  const extension = /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase()
  return extension === 'docx' || extension === 'xlsx' || extension === 'pptx' ? extension : undefined
}

export function clipBox(box: Box, bounds: Box): Box {
  return {
    left: Math.max(box.left, bounds.left),
    top: Math.max(box.top, bounds.top),
    right: Math.min(box.right, bounds.right),
    bottom: Math.min(box.bottom, bounds.bottom),
  }
}

function hasArea(box: Box): boolean {
  return box.right > box.left && box.bottom > box.top
}

function pageRegion(layer: HTMLElement, box: Box, kind: PageRegionKind, original: string): PositionedRegion | undefined {
  const bounds = layer.getBoundingClientRect()
  const clipped = clipBox(box, bounds)
  const page = Number(layer.closest('[data-pdf-page]')?.getAttribute('data-pdf-page'))
  const text = original.trim()
  if (page < 1 || page > 10000 || !Number.isInteger(page) || text.length === 0 || text.length > 2000 || !hasArea(clipped)) return undefined
  return {
    region: { kind, text, page },
    anchor: layer,
    relativeBox: {
      left: (clipped.left - bounds.left) / bounds.width,
      top: (clipped.top - bounds.top) / bounds.height,
      right: (clipped.right - bounds.left) / bounds.width,
      bottom: (clipped.bottom - bounds.top) / bounds.height,
    },
  }
}

export function regionBox({ anchor, relativeBox }: PositionedRegion): Box {
  const bounds = anchor.getBoundingClientRect()
  if (relativeBox === undefined) return bounds
  return {
    left: bounds.left + bounds.width * relativeBox.left,
    top: bounds.top + bounds.height * relativeBox.top,
    right: bounds.left + bounds.width * relativeBox.right,
    bottom: bounds.top + bounds.height * relativeBox.bottom,
  }
}

/** Use the original text layer, keeping only a continuous range whose glyph centers fall inside the box. */
export function readPageRegion(layer: HTMLElement, bounds: Box, kind: PageRegionKind): PositionedRegion | undefined {
  const box = clipBox(bounds, layer.getBoundingClientRect())
  if (box.right - box.left < 4 || box.bottom - box.top < 4) return undefined
  const document = layer.ownerDocument
  const walker = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  let text = ''
  let gap = ''
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const value = node.textContent ?? ''
    range.selectNodeContents(node)
    const textBounds = range.getBoundingClientRect()
    if (!hasArea(textBounds)) continue
    if (!hasArea(clipBox(box, textBounds))) {
      if (text) gap += value
      continue
    }
    for (const { segment, index } of segmenter.segment(value)) {
      range.setStart(node, index)
      range.setEnd(node, index + segment.length)
      const glyph = range.getBoundingClientRect()
      const x = (glyph.left + glyph.right) / 2
      const y = (glyph.top + glyph.bottom) / 2
      if (hasArea(glyph) && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) {
        if (text && gap.trim()) return undefined
        text += (text ? gap : '') + segment
        if (text.length > 2000) return undefined
        gap = ''
      } else if (text) {
        gap += segment
      }
    }
  }
  return pageRegion(layer, box, kind, text)
}

export function readKeyboardRegion(root: HTMLElement, kind: PageRegionKind): PositionedRegion | undefined {
  const selection = root.ownerDocument.getSelection()
  if (selection === null || selection.isCollapsed || selection.rangeCount !== 1) return undefined
  const range = selection.getRangeAt(0)
  const start = range.startContainer.nodeType === 1 ? range.startContainer as Element : range.startContainer.parentElement
  const layer = start?.closest<HTMLElement>('[data-pdf-text]')
  if (layer === undefined || layer === null || !root.contains(layer) || !layer.contains(range.endContainer)) return undefined
  return pageRegion(layer, range.getBoundingClientRect(), kind, selection.toString())
}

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

/** Use the native spreadsheet's range and active worksheet, independent of row heights, zoom or scroll. */
export function readSpreadsheetRegion(workbook: HTMLElement): PositionedRegion | undefined {
  const selection = workbook.querySelectorAll<HTMLElement>('.luckysheet-cell-selected')
  const anchor = selection[0]
  const sheet = workbook.querySelector('.luckysheet-sheets-item-active .luckysheet-sheets-item-name')?.textContent
  const range = workbook.querySelector('.fortune-name-box')?.textContent?.trim().toUpperCase()
  if (selection.length !== 1 || anchor === undefined || !sheet || !range || !validRange(range) || !hasArea(anchor.getBoundingClientRect())) return undefined
  return { region: { kind: 'xlsx', sheet, range }, anchor }
}

export function buildOfficeRegionRequest(path: string, ref: OfficeRegion, instruction: string): string | undefined {
  const change = instruction.trim()
  if (!path || officeRegionKind(path) !== ref.kind || change.length === 0 || change.length > 2000) return undefined
  const region = ref.kind === 'xlsx'
    ? { sheet: ref.sheet, range: ref.range }
    : { original: ref.text, ...(ref.kind === 'pptx' ? { slide: ref.page } : {}) }
  const target = JSON.stringify({ file: path, kind: ref.kind, region })
  return '使用随包 Office 指定位置修订工具。仅修改下列范围，选区原文作为资料引用，保留原件和区域之外的内容与格式。'
    + '定位不唯一或不能安全保留格式时，请说明原因并停止。生成修订副本后核对改动前后并交付文件。\n'
    + '指定位置（JSON）：' + target + '\n'
    + '修改要求：' + change
}
