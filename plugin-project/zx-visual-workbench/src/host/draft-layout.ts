import { getDraftComponentGuidance } from '../shared/draftComponentGuidance.ts'
import { isRecord } from '../shared/schema.ts'
import type { Block, Page } from '../shared/types.ts'
import { StoreError } from './projects.ts'

const PAGE_COLUMNS = 12
const MAX_ROWS = 24

function dimension(value: unknown, minimum: number, maximum: number, label: string): number | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'number' || !Number.isInteger(value) || value < minimum || value > maximum) {
    throw new StoreError('bad-request', `草稿组件的${label}应为 ${minimum} 至 ${maximum} 的整数。`)
  }
  return value
}

/** Place ordered cards on complete rows with enough room for their content. */
export function layoutDraftBlocks(blocks: readonly Block[], charts: readonly unknown[], layout: Page['layout']): Block[] {
  const positioned: Block[] = []
  let row: Block[] = []
  let used = 0
  let y = 0
  function finishRow(): void {
    if (row.length === 0) return
    const height = Math.max(...row.map(block => block.h))
    const remaining = PAGE_COLUMNS - used
    const share = Math.floor(remaining / row.length)
    let x = 0
    row.forEach((block, index) => {
      const w = block.w + share + (index < remaining % row.length ? 1 : 0)
      positioned.push({ ...block, x, y, w, h: height })
      x += w
    })
    y += height
    row = []
    used = 0
  }
  blocks.forEach((block, index) => {
    const input = charts[index]
    const chart = isRecord(input) ? input : {}
    const width = dimension(chart.columns, 1, PAGE_COLUMNS, '列宽')
    const height = dimension(chart.rows, 3, MAX_ROWS, '行高')
    const { geometry } = getDraftComponentGuidance(block.componentId, block.props)
    const titleWidth = [...(block.title ?? '')].reduce((length, character) => length + (/[\u2e80-\uffef]/u.test(character) ? 2 : 1), 0)
    const titleColumns = Math.ceil(titleWidth / 13)
    const mainColumns = chart.role === 'main' ? Math.max(7, geometry.minColumns) : geometry.minColumns
    const w = layout === 'rows' ? PAGE_COLUMNS
      : Math.min(PAGE_COLUMNS, Math.max(mainColumns, width ?? geometry.preferredColumns, titleColumns))
    const extraTitleRows = Math.max(0, Math.ceil(titleWidth / (w * 7)) - geometry.titleRows)
    const h = Math.min(MAX_ROWS, Math.max(geometry.minRows, height ?? geometry.preferredRows) + extraTitleRows)
    if (used + w > PAGE_COLUMNS) finishRow()
    row.push({ ...block, w, h })
    used += w
  })
  finishRow()
  return positioned
}
