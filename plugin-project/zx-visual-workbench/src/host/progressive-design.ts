import { componentSizeLimits } from '../shared/canvasGeometry'
import { designGrid, designRects, validDesign, type DesignArea, type DesignFlow } from '../shared/designFlow'
import { indexDraftExampleRows } from '../shared/draftExamples'
import { isRecord } from '../shared/schema'
import type { Block, Page } from '../shared/types'
import { StoreError } from './projects'

function reject(message: string): never { throw new StoreError('bad-request', message) }

export function prepareDesign(input: Record<string, unknown>, page?: Page) {
  const change = input.design
  if (!isRecord(change) || !['frame','plan','render','defer','resume','review'].includes(String(change.action))) reject('请指定设计操作。')
  const old = page?.draftContext?.design
  if (page && !old) reject('请在当前作品上使用原有的局部编辑。')
  const layout = change.action === 'frame' || change.action === 'plan'
  if (!layout && !old) reject('请先确定画幅与分区。')
  if (!layout && [change.width, change.height, change.scroll, change.areas].some(x => x !== undefined)) reject('调整分区与生成区域请分开提交。')
  if (change.action === 'frame' && change.areas !== undefined) reject('画幅操作不能改动分区。')
  const draft = structuredClone(old ?? { version: 1, focus: '', samples: [], areas: [] })
  const areas = change.areas
  if (change.action === 'plan' && !Array.isArray(areas)) reject('请提交完整的区域清单。')
  if (change.action !== 'render' && change.remaining) reject('只有生成操作可以补齐其余区域。')
  const views = input.views ?? input.charts
  if (change.action === 'plan' && old && views !== undefined) reject('请先更新布局，再逐区生成。')
  if (areas !== undefined && (!Array.isArray(areas) || !areas.length || areas.length > 24)) reject('页面需要一至二十四个分区。')
  const sections = Array.isArray(areas) ? areas.map((a, i) => {
    if (!isRecord(a)) reject('请提供分区名称和布局。')
    const id = a.id ?? (old?.areas.length ? undefined : 'area-' + (i + 1))
    const prior = draft.areas.find(item => item.id === id)
    return { id, title: a.title ?? prior?.title, intent: a.intent ?? prior?.intent ?? '',
      suggestion: a.suggestion ?? prior?.suggestion ?? '', question: a.question ?? prior?.question ?? '',
      options: a.options ?? prior?.options ?? [], answer: prior?.answer ?? '', deferred: prior?.deferred ?? false,
      columns: a.columns ?? prior?.columns ?? 12, weight: a.weight ?? prior?.weight ?? 7, blockIds: prior?.blockIds ?? [] }
  }) : draft.areas
  for (const a of draft.areas) {
    if (!sections.some(item => item.id === a.id) && (!Array.isArray(change.remove) || !change.remove.includes(a.id))) {
      reject('遗漏已有区域「' + a.title + '」。保留该区域或在 remove 明确列出它的 ID。')
    }
  }
  const samples = draft.samples.slice()
  if (input.draftExamples !== undefined) {
    if (!Array.isArray(input.draftExamples)) reject('示意记录格式无效。')
    for (const next of input.draftExamples) {
      if (!isRecord(next)) reject('无效的示意记录。')
      const saved = samples.find(table => isRecord(table) && table.id === next.id)
      if (saved && JSON.stringify(saved) !== JSON.stringify(next)) reject('同一示意记录已有数据，请复用原 ID，独立口径使用另一 ID。')
      if (!saved) samples.push(next)
    }
  }
  const design: unknown = { version: 1, goal: input.purpose ?? old?.goal ?? input.title ?? '',
    width: change.width ?? old?.width ?? 1920, height: change.height ?? old?.height ?? 1080,
    scroll: change.scroll ?? old?.scroll ?? false, areas: sections, samples,
    layoutConfirmed: change.action === 'plan' ? change.layoutConfirmed === true : change.action === 'render' || old?.layoutConfirmed === true,
    checked: change.action === 'review', focus: change.areaId ?? (sections.some(a => a.id === draft.focus) ? draft.focus : ''),
    ...(!layout && old?.rowHeights && { rowHeights: old.rowHeights }) }
  if (!validDesign(design) || indexDraftExampleRows(samples).size !== samples.length) reject('请核对画幅尺寸、示意数据、区域 ID 和待确认选项。')
  const area = design.areas.find(item => item.id === change.areaId)
  if (change.action === 'defer' || change.action === 'resume') {
    if (!area) reject('请选择要暂缓或继续的区域。')
    area.deferred = change.action === 'defer'
  }
  if (design.checked && (!design.areas.length || design.areas.some(item => !item.blockIds.length || item.question))) reject('仍有未完成或待确认的区域。')
  if (change.action === 'render' && !area && change.remaining !== true) reject('生成时请指定 areaId 或 remaining。')
  if (change.remaining && area) reject('一次请选择一个区域或补齐其余区域。')
  if (change.action === 'render' && (!Array.isArray(views) || !views.length)) reject('请为本次区域提供组件。')
  if (change.action !== 'render' && change.action !== 'plan' && views !== undefined) reject('当前操作不生成图表。')
  return { design, area, remaining: change.remaining === true }
}

const blockGap = 8

function fitArea(area: DesignArea, blocks: Block[], width: number) {
  const sizes = blocks.map(b => componentSizeLimits(b.componentId, b.props))
  const minWidth = Math.max(0, ...sizes.map(size => size.minWidth))
  const areaWidth = Math.max(130, minWidth)
  if (width < areaWidth) reject(`「${area.title}」至少需要 ${areaWidth} 像素宽，当前为 ${width}。请调整该区宽度或组件。`)
  const columns = Math.max(1, Math.min(blocks.length, Math.floor((width + blockGap) / (minWidth + blockGap))))
  const rows = Math.ceil(blocks.length / columns)
  const minHeight = Math.max(90, rows * (Math.max(0, ...sizes.map(size => size.minHeight)) + blockGap) - blockGap)
  return { minHeight, columns, rows, sizes }
}

export function assembleDesign(design: DesignFlow, previous: readonly Block[], changes: Map<string, Block[]>, remaining: boolean) {
  const existing = new Map(previous.map(block => [block.id, block]))
  const original = designRects(design).rects
  const areas = design.areas.map((area, i) => {
    const next = changes.get(area.id)
    if (remaining && !area.blockIds.length && !area.question && !area.deferred && !next) reject('请补齐「' + area.title + '」，或单独指定要生成的区域。')
    if (next) {
      if (area.deferred || area.question || remaining && area.blockIds.length) reject('请先确认或恢复该区，补齐时不得重绘已有内容。')
      area.blockIds = next.map(b => b.id)
    }
    const blocks = next ?? area.blockIds.map(id => existing.get(id) ?? reject('区域引用的组件已变更，请刷新重试。'))
    return { blocks, ...fitArea(area, blocks, original[i]!.width) }
  })
  if (areas.some((area, i) => area.minHeight > original[i]!.height)) {
    const { rows, height, gap } = designGrid(design)
    let offset = 0
    const minimum = rows.map(row => {
      const min = Math.max(...areas.slice(offset, offset + row.length).map(area => area.minHeight))
      offset += row.length
      return min
    })
    offset = 0
    const preferred = rows.map(row => {
      const current = original[offset]!.height
      offset += row.length
      return current
    })
    const available = height - gap * (rows.length - 1)
    const reserve = minimum.reduce((sum, value) => sum + value, 0)
    if (reserve > available) {
      const deficient = design.areas.filter((_, i) => areas[i]!.minHeight > original[i]!.height)
        .map(area => `「${area.title}」[${area.id}]`).join('、')
      reject(`${deficient}当前组合需要更多空间，整页至少需要 ${reserve + gap * (rows.length - 1)} 像素高。请调整这些区域或明确扩大画幅。`)
    }
    const slack = preferred.map((value, i) => Math.max(0, value - minimum[i]!))
    const totalSlack = slack.reduce((sum, value) => sum + value, 0)
    let cumulative = 0
    let allocated = 0
    design.rowHeights = minimum.map((value, i) => {
      cumulative += totalSlack ? slack[i]! : 1
      const share = i === minimum.length - 1 ? available - reserve
        : Math.floor((available - reserve) * cumulative / (totalSlack || minimum.length))
      const result = value + share - allocated
      allocated = share
      return result
    })
  }
  const { rects } = designRects(design)
  return areas.flatMap(({ blocks, columns, rows, sizes }, i) => {
    if (!rows) return []
    const box = rects[i]!
    const width = Math.floor((box.width + blockGap) / columns) - blockGap
    const height = Math.floor((box.height + blockGap) / rows) - blockGap
    return blocks.map((block, j) => ({ ...block, x: box.x + j % columns * (width + blockGap),
      y: box.y + Math.floor(j / columns) * (height + blockGap),
      width: Math.min(width, sizes[j]!.maxWidth), height: Math.min(height, sizes[j]!.maxHeight) }))
  })
}
