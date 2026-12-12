import { canvasBounds, componentSizeLimits, sceneRects } from '../../shared/canvasGeometry'
import type { Block, Page } from '../../shared/types'
import { registry } from '../registry'
import { textWidth } from '../registry/toolkit'

const GAP = 8

function readableFlow(block: Block, width: number, height: number): Block {
  if (block.componentId !== 'process.flow-chart' || block.props.direction === 'TD' || !block.draftExample) return block
  const { rows, mapping } = block.draftExample
  const label = mapping.label
  if (!label) return block
  const nodes = rows.filter(row => row.type === 'node')
  if (nodes.length < 2 || height < 42 * nodes.length + 78) return block
  const labelWidth = (width - 56) / nodes.length * 0.78 - 8
  return nodes.some(node => textWidth(String(node[label] ?? ''), 12) > labelWidth)
    ? { ...block, props: { ...block.props, direction: 'TD' } }
    : block
}

/**
 * Reflow draft cards for a readable pane while preserving their sequence and content.
 * @param page Page whose geometry is being rendered.
 * @param width Available CSS pixels for the workbench stage.
 * @param columns 0 to preserve the scene, 1 or 2 for a local fallback.
 * @param requiredHeights Card heights requested by the previous rendered inspection.
 * @returns A presentation-only page with explicit card dimensions.
 */
export function positionDraftPreview(page: Page, width: number, columns: 0 | 1 | 2, requiredHeights: ReadonlyMap<number, number>): Page {
  const rects = sceneRects(page)
  if (columns === 0) return { ...page, positioning: 'freeform', blocks: page.blocks.map((block, index) => {
    const { width, height } = rects[index]!
    return { ...readableFlow(block, width, height), ...rects[index] }
  }) }
  const available = width - 2 * GAP
  const half = Math.floor((available - GAP) / 2)
  const primaryChart = page.blocks.findIndex(block => registry.get(block.componentId)?.kind === 'chart')
  let y = 0
  let rowHeight = 0
  let nextX = 0
  const blocks = page.blocks.map((block, index) => {
    const kind = registry.get(block.componentId)?.kind
    const limits = componentSizeLimits(block.componentId, block.props)
    const adjacent = page.blocks[index + 1]
    const pair = index === primaryChart && block.w <= 6 && adjacent && adjacent.w <= 6
      && rects[index + 1]?.y === rects[index]?.y && half >= 300
      && half >= componentSizeLimits(adjacent.componentId, adjacent.props).minWidth
    const narrow = columns === 2 && half >= limits.minWidth &&
      (limits.maxHeight < 250 || (index !== primaryChart || pair) && block.w <= 6 && kind === 'chart')
    if (!narrow && nextX > 0) {
      y += rowHeight + GAP
      rowHeight = 0
      nextX = 0
    }
    const cardHeight = Math.min(limits.maxHeight, Math.max(limits.minHeight + (columns === 1 ? 45 : 0),
      Math.min(rects[index]!.height, 560), requiredHeights.get(index) ?? 0))
    const cardWidth = Math.min(narrow ? half : available, limits.maxWidth)
    const placed = { ...readableFlow(block, cardWidth, cardHeight), x: nextX, y, width: cardWidth, height: cardHeight }
    rowHeight = Math.max(rowHeight, cardHeight)
    if (!narrow || nextX > 0) {
      y += rowHeight + GAP
      rowHeight = 0
      nextX = 0
    } else {
      nextX = placed.width + GAP
    }
    return placed
  })
  return { ...page, positioning: 'freeform', blocks }
}

function overlaps(a: DOMRect, b: DOMRect): boolean {
  return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2
    && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
}

function contains(scope: DOMRect, target: DOMRect): boolean {
  return target.width === 0 || target.height === 0 || (target.left >= scope.left - 2 && target.right <= scope.right + 2
    && target.top >= scope.top - 2 && target.bottom <= scope.bottom + 2)
}

function luminance(color: string): number | undefined {
  const channels = /^rgba?\((\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?)(?:,\s*1)?\)$/u.exec(color)
  if (!channels) return undefined
  return [0.2126, 0.7152, 0.0722].reduce((total, weight, index) => {
    const value = Number(channels[index + 1]) / 255
    return total + weight * (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  }, 0)
}

function insufficientContrast(foreground: string, background: string): boolean {
  const a = luminance(foreground)
  const b = luminance(background)
  return a !== undefined && b !== undefined && (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 4.5
}

/**
 * Detect readability faults in the rendered scene, including after a preview reflow.
 * @param stage Mounted draft preview with the formal workbench renderer inside it.
 * @param blockCount Number of cards expected in the rendered scene.
 * @returns Whether geometry, content, or contrast require repair, with measured card height requirements.
 */
export function inspectDraftRender(stage: HTMLElement, blockCount: number): { defect: boolean; minTableWidth: number; requiredHeights: ReadonlyMap<number, number> } {
  let minTableWidth = 0
  const requiredHeights = new Map<number, number>()
  const canvas = stage.querySelector('.zx-static-canvas')
  if (!canvas) return { defect: blockCount > 0, minTableWidth, requiredHeights }
  const canvasRect = canvas.getBoundingClientRect()
  const panels = [...canvas.querySelectorAll<HTMLElement>('.zx-infinite-card > .zx-panel')]
  const cardRects = panels.map(panel => panel.getBoundingClientRect())
  const bounds = canvasBounds(cardRects)
  const painted = cardRects.reduce((area, card) => area + card.width * card.height, 0)
  const sparse = cardRects.length > 1 && painted < bounds.width * bounds.height * 0.48
  let defect = sparse || panels.length !== blockCount
  panels.forEach((panel, index) => {
    const card = cardRects[index]
    if (!card.width || !card.height || !contains(canvasRect, card) || cardRects.slice(index + 1).some(other => overlaps(card, other))) defect = true
    const title = panel.querySelector<HTMLElement>('.zx-panel-title')
    const background = getComputedStyle(panel).backgroundColor
    if (title && (!contains(card, title.getBoundingClientRect()) || title.scrollWidth > title.clientWidth + 2
      || insufficientContrast(getComputedStyle(title).color, background))) defect = true
    const body = panel.querySelector<HTMLElement>('.zx-panel-body')
    if (!body?.firstElementChild || body.getBoundingClientRect().height <= 2) {
      requiredHeights.set(index, panel.offsetHeight + 245)
      defect = true
      return
    }
    const content = body.firstElementChild
    const scrollers = [content, ...content.querySelectorAll('[style*="overflow: auto"], [style*="overflow-y: auto"]')]
    const overflowHeight = Math.max(...scrollers.map(node => node.scrollHeight - node.clientHeight))
    if (overflowHeight > 2) {
      requiredHeights.set(index, panel.offsetHeight + overflowHeight + GAP)
      defect = true
    }
    for (const node of scrollers) {
      const overflow = node.scrollWidth - node.clientWidth
      if (overflow <= 2) continue
      defect = true
      // An inert table cannot be scrolled. Measure its columns before scaling the full preview.
      if (node.querySelector('table')) minTableWidth = Math.max(minTableWidth, 2 * GAP + panel.offsetWidth + overflow)
    }
    const note = content.querySelector(':scope > section, :scope > aside')
    if (note && insufficientContrast(getComputedStyle(note).color, background)) defect = true
    const legend = [...body.querySelectorAll<SVGTextElement>(':is(.zx-legend-item, [data-legend], [data-legend-item], [data-legend-key]) text')]
    if (legend.some((label, offset) => {
      const rect = label.getBoundingClientRect()
      return !contains(card, rect) || insufficientContrast(getComputedStyle(label).fill, background)
        || legend.slice(offset + 1).some(other => overlaps(rect, other.getBoundingClientRect()))
    })) defect = true
  })
  return { defect, minTableWidth, requiredHeights }
}
