/** Geometry-only review and layout proposals for one page. */
import { canvasBounds, componentSizeLimits, constrainComponentSize, sceneRects, type BlockRect } from './canvasGeometry.ts'
import { COMPONENT_GRID } from './draftComponentGuidance.ts'
import type { Page } from './types'

export function asFreeform(page: Page): Page {
  if (page.positioning === 'freeform') return page
  const rects = sceneRects(page)
  return { ...page, positioning: 'freeform', blocks: page.blocks.map((block, i) => {
    const { x, y, width, height } = rects[i]
    const sameSize = (block.width === undefined || block.width === width) && (block.height === undefined || block.height === height)
    if (sameSize && block.x === x && block.y === y) return block
    return sameSize ? { ...block, x, y } : { ...block, x, y, width, height }
  }) }
}

function overlaps(a: BlockRect, b: BlockRect, gap = 0): boolean {
  return a.x < b.x + b.width + gap && a.x + a.width + gap > b.x
    && a.y < b.y + b.height + gap && a.y + a.height + gap > b.y
}

/** Keep every protected or unselected rectangle as an obstacle, including those below the first row. */
export function arrangeCanvas(page: Page, ids: readonly string[]): Page {
  const free = asFreeform(page)
  const all = sceneRects(free)
  const moving = new Set(ids)
  const fixed = all.filter(rect => !moving.has(rect.id))
  const blocks = new Map(free.blocks.map(block => [block.id, block]))
  const ordered = all.filter(rect => moving.has(rect.id)).sort((a, b) => a.y - b.y || a.x - b.x)
  const origin = canvasBounds(all)
  const gap = COMPONENT_GRID.gap * 2
  const right = origin.x + COMPONENT_GRID.columns * COMPONENT_GRID.columnStep - COMPONENT_GRID.gap
  let x = origin.x
  let y = origin.y
  for (const rect of ordered) {
    const block = blocks.get(rect.id)!
    const size = constrainComponentSize(componentSizeLimits(block.componentId, block.props), rect)
    const candidate = { ...rect, ...size, x, y }
    for (;;) {
      if (candidate.x > origin.x && candidate.x + candidate.width > right) {
        const bottoms = fixed.filter(r => r.y <= candidate.y && r.y + r.height + gap > candidate.y)
        if (bottoms.length) candidate.y = Math.min(...bottoms.map(r => r.y + r.height + gap))
        candidate.x = origin.x
      }
      const collision = fixed.find(other => overlaps(candidate, other, gap))
      if (!collision) break
      candidate.x = collision.x + collision.width + gap
      if (candidate.x + candidate.width > right) {
        candidate.y = collision.y + collision.height + gap
        candidate.x = origin.x
      }
    }
    if (candidate.y > 1_000_000) throw new Error('排版超出画布边界，请缩小调整范围。')
    fixed.push(candidate)
    blocks.set(rect.id, { ...block, ...candidate })
    x = candidate.x + candidate.width + gap
    y = candidate.y
  }
  return { ...free, blocks: [...blocks.values()] }
}

export function inspectCanvas(page: Page): string[] {
  const rects = sceneRects(page)
  const issues: string[] = []
  const seen = new Set<string>()
  for (const [index, block] of page.blocks.entries()) {
    const rect = rects[index]
    const title = block.title || block.componentId
    const other = rects.findIndex((r, i) => i < index && overlaps(rect, r))
    if (other >= 0) issues.push(`「${title}」与「${page.blocks[other].title || page.blocks[other].componentId}」重叠`)
    const bounds = componentSizeLimits(block.componentId, block.props)
    if (rect.width < bounds.minWidth || rect.height < bounds.minHeight) issues.push(`「${title}」尺寸偏小，标签可能被裁切`)
    const series = block.binding.mapping.value?.split(',') ?? []
    if (series.length > 1 && series.join('').length * 14 + series.length * 30 > rect.width) {
      issues.push(`「${title}」的系列图例可能需要翻页`)
    }
    if (!block.binding.pending && block.componentId.startsWith('chart.')) {
      const key = JSON.stringify(block.binding)
      if (seen.has(key)) issues.push(`「${title}」与已有图使用同一组字段和统计口径`)
      seen.add(key)
    }
  }
  return issues
}
