export const DESIGN_LAYOUTS = {
  overview: { zh: '概览汇报', en: 'Overview', use: '指标带、主图和辅助分析' },
  focus: { zh: '主图加侧栏', en: 'Main view and sidebar', use: '排期、流程、关系或地图为主，旁边放摘要' },
  comparison: { zh: '并排比较加明细', en: 'Side-by-side comparison', use: '同级对比同排，下方通栏明细' },
  report: { zh: '纵向报告', en: 'Scrolling report', use: '按阅读顺序分段，明细通栏' },
} as const

export type DesignLayoutId = keyof typeof DESIGN_LAYOUTS
export const DESIGN_LAYOUT_IDS = Object.keys(DESIGN_LAYOUTS) as DesignLayoutId[]
export const DESIGN_AREA_ROLES = ['metric', 'main', 'comparison', 'support', 'detail'] as const
export type DesignAreaRole = typeof DESIGN_AREA_ROLES[number]

type Area = { columns: number; weight: number; role?: DesignAreaRole }
const roleWeights: Record<DesignAreaRole, number> = { metric: 4, main: 10, comparison: 7, support: 7, detail: 8 }

export function designContentWidth(frameWidth: number): number {
  // Keep standard-width full rows aligned, including on larger projection frames.
  return Math.min(1600, frameWidth)
}

export function recommendedDesignLayout(areas: readonly Area[], width: number, height: number, scroll: boolean): DesignLayoutId {
  if (scroll || width < height) return 'report'
  if (areas.filter(area => area.role === 'comparison').length >= 2 && !areas.some(area => area.role === 'main')) return 'comparison'
  return areas.some(area => area.role === 'main') && !areas.some(area => area.role === 'metric') ? 'focus' : 'overview'
}

export function composeDesignLayout<T extends Area>(layout: DesignLayoutId, areas: readonly T[], width: number): T[] {
  width = designContentWidth(width)
  const metrics = areas.filter(area => area.role === 'metric')
  const details = areas.filter(area => area.role === 'detail')
  const charts = areas.filter(area => area.role !== 'metric' && area.role !== 'detail')
  const result: T[] = []
  const append = (row: readonly T[], primary = false) => {
    for (const [index, area] of row.entries()) {
      const columns = primary && row.length === 2 ? (index === 0 ? 8 : 4)
        : Math.floor(12 * (index + 1) / row.length) - Math.floor(12 * index / row.length)
      result.push({ ...area, columns, weight: area.role ? roleWeights[area.role] : 7 })
    }
  }
  const bandSize = Math.max(1, Math.min(4, Math.floor((width + 12) / 274)))
  for (let i = 0; i < metrics.length; i += bandSize) append(metrics.slice(i, i + bandSize))
  if ((layout === 'overview' || layout === 'focus') && charts.length) {
    const first = charts.findIndex(area => area.role === 'main')
    const [main] = charts.splice(Math.max(first, 0), 1)
    const sidebar = width >= 1400 && layout === 'focus' ? charts.findIndex(area => area.role === 'support') : -1
    append(sidebar === -1 ? [main!] : [main!, ...charts.splice(sidebar, 1)], true)
  }
  const perRow = width >= 920 && layout !== 'report' ? 2 : 1
  for (let i = 0; i < charts.length; i += perRow) append(charts.slice(i, i + perRow))
  for (const area of details) append([area])
  return result
}

export function layoutRowHeights(rows: readonly Area[][], available: number): number[] {
  const natural = rows.map(row => Math.max(...row.map(area => roleWeights[area.role ?? 'support'] * 35)))
  const reserved = natural.reduce((sum, height) => sum + height, 0)
  const flex = rows.map(row => row.every(area => area.role === 'metric' || area.role === 'detail') ? 0
    : Math.max(...row.map(area => roleWeights[area.role ?? 'support'])))
  const totalFlex = flex.reduce((sum, weight) => sum + weight, 0)
  let allocated = 0
  let cumulative = 0
  return natural.map((height, index) => {
    cumulative += totalFlex && available >= reserved ? flex[index]! : height
    const end = Math.floor(cumulative * (totalFlex && available >= reserved ? available - reserved : available) /
      (totalFlex && available >= reserved ? totalFlex : reserved))
    const size = end - allocated + (totalFlex && available >= reserved ? height : 0)
    allocated = end
    return size
  })
}
