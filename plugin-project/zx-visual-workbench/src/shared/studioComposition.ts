import { canvasBounds, sceneRects } from './canvasGeometry.ts'
import { datasetVersion } from './datasetSnapshot.ts'
import type { Block, DataSource, StudioKind, StudioPlan, StudioSlot, WorkbenchDoc } from './types'

type Orientation = StudioPlan['orientation']
export const GROUP_LAYOUTS = [
  ['左右双图', 'Side by side', 'aaabbb'],
  ['上下双图', 'Stacked', 'aaaaaa bbbbbb'],
  ['左宽右窄', 'Wide left', 'aaaabb'],
  ['左窄右宽', 'Wide right', 'aabbbb'],
  ['三图并排', 'Three across', 'aabbcc'],
  ['左主图 · 右双图', 'Main left, two right', 'aaaabb aaaacc'],
  ['左双图 · 右主图', 'Two left, main right', 'aabbbb ccbbbb'],
  ['上主图 · 下双图', 'Main above two', 'aaaaaa bbbccc'],
  ['上双图 · 下主图', 'Two above main', 'aaabbb cccccc'],
  ['四图矩阵', 'Four charts', 'aaabbb cccddd'],
  ['上主图 · 下三图', 'Main above three', 'aaaaaa bbccdd'],
  ['左主图 · 右三图', 'Main beside three', 'aaaabb aaaacc aaaadd'],
  ['上双图 · 下三图', 'Two over three', 'aaabbb ccddee'],
  ['三列六图', 'Three columns', 'aabbcc ddeeff'],
  ['两列六图', 'Two columns', 'aaabbb cccddd eeefff'],
] as const

// Dashboard patterns concatenate section layouts so groups can be composed independently.
export const BOARD_LAYOUTS = [
  ['业务总览', 'Business overview', 'landscape', [4, 2, -1]], ['四图概览', 'Four-chart overview', 'landscape', [9]],
  ['六图监测', 'Six-chart monitoring', 'landscape', [13]], ['双区对照', 'Two-section comparison', 'landscape', [0, 0]],
  ['多部门对比', 'Department comparison', 'landscape', [-1, 13]], ['趋势与细分', 'Trends and breakdowns', 'landscape', [5, 4]],
  ['趋势矩阵', 'Trend matrix', 'landscape', [3, 13]], ['重点分析', 'Focused analysis', 'landscape', [5, -1]],
  ['项目进度汇报', 'Project progress', 'landscape', [2, 11]],
  ['指标快报', 'Metric briefing', 'portrait', [0, -1]], ['总览加专题', 'Overview and topics', 'portrait', [7, 1]],
  ['两组数据对照', 'Two ways to compare', 'portrait', [1, 0]], ['结果与目标', 'Results and targets', 'portrait', [0, 1]],
  ['单项趋势', 'Trend report', 'portrait', [-1, 1]], ['前后期变化', 'Before and after', 'portrait', [1, -1]],
  ['月报', 'Monthly report', 'portrait', [0, 7, -1]], ['多主题周报', 'Weekly report', 'portrait', [9, -1, 1]],
  ['专题与明细', 'Topics and details', 'portrait', [-1, 9, -1]],
] as const

const GAP = 16
const key = (prefix: string) => prefix + '-' + crypto.randomUUID()

export function workKind(doc: WorkbenchDoc): StudioKind {
  if (doc.studio) return doc.studio.kind
  if (doc.pages.length !== 1) return 'board'
  const blocks = doc.pages[0].blocks
  if (blocks.length === 1) return 'chart'
  const group = blocks[0]?.groupId
  return group && blocks.every(block => block.groupId === group) ? 'group' : 'board'
}

export function layoutPlan(kind: StudioKind, orientation: Orientation, patterns: readonly string[]): StudioPlan {
  const width = kind === 'chart' ? 900 : kind === 'group' ? 1120 : orientation === 'portrait' ? 1080 : 1920
  const rows = patterns.reduce((count, pattern) => count + pattern.split(' ').length, 0)
  const minimumHeight = kind === 'chart' ? 410 : orientation === 'portrait' ? 1920 : kind === 'board' ? 1080 : 340
  const height = Math.max(minimumHeight, rows * 232 + GAP)
  const rowHeight = (height - GAP) / Math.max(1, rows)
  const columnWidth = (width - GAP) / 6
  let offset = 0
  const slots = patterns.flatMap(pattern => {
    const lines = pattern.split(' ')
    const ids = [...new Set(lines.join(''))]
    const result = ids.map(id => {
      const cells = lines.flatMap((line, y) => [...line].flatMap((value, x) => value === id ? [{ x, y }] : []))
      const xs = cells.map(cell => cell.x)
      const ys = cells.map(cell => cell.y)
      return { id: key('slot'), x: Math.round(GAP + Math.min(...xs) * columnWidth), y: Math.round(GAP + (offset + Math.min(...ys)) * rowHeight),
        width: Math.round((Math.max(...xs) - Math.min(...xs) + 1) * columnWidth - GAP),
        height: Math.round((Math.max(...ys) - Math.min(...ys) + 1) * rowHeight - GAP) }
    }).sort((a, b) => a.y - b.y || a.x - b.x)
    offset += lines.length
    return result
  })
  return { kind, orientation, width, height, slots }
}

export function composeStudioPlans(kind: StudioKind, orientation: Orientation, plans: StudioPlan[]): StudioPlan {
  const base = layoutPlan(kind,orientation,[AREA_PATTERN])
  let y = 0
  const slots = plans.flatMap(plan => {
    const proportion = base.width / plan.width
    const placed = plan.slots.map(slot => ({
      id:key('slot'),x:Math.round(slot.x*proportion),y:Math.round(y+slot.y*proportion),
      width:Math.round(slot.width*proportion),height:Math.round(slot.height*proportion),
    }))
    y += Math.round(plan.height*proportion)
    return placed
  })
  return {...base,slots,height:Math.max(base.height,y)}
}

const AREA_PATTERN = 'aaaaaa'

export function studioPage(doc: WorkbenchDoc) {
  return doc.pages[0]
}

export function setStudioBlocks(doc: WorkbenchDoc, blocks: Block[]): WorkbenchDoc {
  return { ...doc, pages: [{ ...studioPage(doc), positioning: 'freeform', blocks }, ...doc.pages.slice(1)] }
}

export function emptyStudioSlot(doc: WorkbenchDoc, slotId: string): WorkbenchDoc {
  const remove = new Set(studioPage(doc).blocks.filter(block => block.studioSlot === slotId).map(block => block.id))
  const next = setStudioBlocks(doc, studioPage(doc).blocks.filter(block => !remove.has(block.id)))
  return { ...next, interactions: doc.interactions.filter(link => !remove.has(link.source) && !remove.has(link.target)) }
}

export function mergeStudioSource(sources: readonly DataSource[], source: DataSource): DataSource {
  const version = source.dataset
  const existing = version && sources.find(item => item.dataset?.datasetId === version.datasetId && item.dataset.version === version.version)
  if (!existing) return source
  if (datasetVersion(existing) !== datasetVersion(source)) throw new Error('同一版本包含不同的数据，无法合并。')
  return existing
}

/** Copy exact snapshots and scope wildcard interactions to the inserted blocks. */
export function placeStudioWork(doc: WorkbenchDoc, slot: StudioSlot, work: WorkbenchDoc): WorkbenchDoc {
  const page = studioPage(work)
  if (!page?.blocks.length) return doc
  const next = emptyStudioSlot(doc, slot.id)
  const rects = sceneRects(page)
  const bounds = canvasBounds(rects)
  const scaleX = slot.width / bounds.width
  const scaleY = slot.height / bounds.height
  const sourceIds = new Map<string,string>()
  const blockIds = new Map(page.blocks.map(block => [block.id,key('block')]))
  const singleViews = page.blocks.length === 1 ? work.studio?.views ?? [] : []
  const used = new Set([...page.blocks.flatMap(block => [block.binding.sourceId,...(block.studioViews ?? []).map(view=>view.binding.sourceId)]),
    ...singleViews.map(view=>view.block.binding.sourceId)])
  const sources: DataSource[] = [...next.dataSources]
  for (const source of work.dataSources.filter(item => used.has(item.id))) {
    const merged = mergeStudioSource(sources,{...structuredClone(source),id:key('data'),
      provenance:{kind:'project',projectId:work.id,sourceId:source.id}})
    sourceIds.set(source.id,merged.id)
    if (!sources.some(item=>item.id === merged.id)) sources.push(merged)
  }
  const blocks = page.blocks.map((original,index) => {
    const rect = rects[index]
    const alternatives = [...(original.studioViews ?? []),...singleViews.map(({title,block})=>({
      title,componentId:block.componentId,props:block.props,style:block.style,binding:block.binding,
    }))].map(view => ({...structuredClone(view),binding:{...structuredClone(view.binding),
      sourceId:sourceIds.get(view.binding.sourceId) ?? ''}}))
    return {
      ...structuredClone(original), id:blockIds.get(original.id)!, studioSlot:slot.id,
      x:Math.round(slot.x + (rect.x - bounds.x) * scaleX), y:Math.round(slot.y + (rect.y - bounds.y) * scaleY),
      width:Math.max(84,Math.round(rect.width * scaleX)), height:Math.max(70,Math.round(rect.height * scaleY)),
      groupId:page.blocks.length > 1 ? slot.id : undefined,
      studioViews:alternatives.length ? alternatives : undefined,
      binding:{ ...original.binding, sourceId:sourceIds.get(original.binding.sourceId) ?? '' },
    }
  })
  const interactions = work.interactions.flatMap(link => {
    const source = blockIds.get(link.source)
    if (!source) return []
    const targets = link.target === '*' ? [...blockIds.values()].filter(id => id !== source)
      : [blockIds.get(link.target)].filter((id): id is string => Boolean(id))
    return targets.map(target => ({ ...structuredClone(link), id:key('link'), source,target }))
  })
  return { ...setStudioBlocks(next,[...studioPage(next).blocks,...blocks]), dataSources:sources,
    interactions:[...next.interactions,...interactions], dependencies:{ ...next.dependencies,...work.dependencies } }
}

export function compactStudioData(doc: WorkbenchDoc): WorkbenchDoc {
  const used = new Set([...doc.pages.flatMap(page => page.blocks.flatMap(block=>[block.binding.sourceId,
    ...(block.studioViews ?? []).map(view=>view.binding.sourceId)])),
    ...(doc.studio?.views ?? []).map(view => view.block.binding.sourceId)])
  return {...doc,dataSources:doc.dataSources.filter(source => used.has(source.id))}
}
