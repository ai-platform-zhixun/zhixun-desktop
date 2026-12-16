import type { EChartsOption } from 'echarts'
import type { ComponentRenderProps } from '../../../registry/types'
import { DEFAULT_FONT_STACK, THEME, colorAt, formatNumber, resolveCanvasColor, truncateToWidth } from '../../../registry/toolkit'
import { SERIES_LEGEND_FONT_SIZE, SERIES_LEGEND_PLOT_TOP } from '../legendStyle'

export function chartTheme(css: CSSStyleDeclaration, style: Record<string, unknown>, fontFamily = css.fontFamily || DEFAULT_FONT_STACK) {
  const resolve = (color: string) => resolveCanvasColor(color, css)
  return {
    resolve, fontFamily,
    color: (index: number) => resolve(colorAt(index, style)),
    accent: resolve(typeof style['accent'] === 'string' ? style['accent'] : THEME.focus),
    ink: resolve(THEME.title), muted: resolve(THEME.textDim), grid: resolve(THEME.grid),
    surface: resolve(THEME.card), tip: resolve(THEME.tip),
    positive: resolve(THEME.ok), warning: resolve(THEME.warn), negative: resolve(THEME.danger),
  }
}

export type ChartTheme = ReturnType<typeof chartTheme>
export type ChartOptions<D> = (props: ComponentRenderProps<D>, theme: ChartTheme) => EChartsOption | undefined

export function chartOpacity(props: Pick<ComponentRenderProps, 'filter' | 'selection'>, ...labels: string[]): number {
  const filters = Object.values(props.filter).filter(value => typeof value === 'string' || typeof value === 'number').map(String)
  if (filters.length > 0 && !labels.some(label => filters.includes(label))) return 0.28
  return props.selection && !labels.includes(props.selection) ? 0.35 : 1
}

export function measureText(value: unknown): string {
  if (typeof value === 'number') return formatNumber(value)
  return typeof value === 'string' ? value : ''
}

export function categoryAxis(categories: string[], theme: ChartTheme) {
  return {
    type: 'category' as const, data: categories,
    axisTick: { show: false }, axisLine: { lineStyle: { color: theme.grid } },
    axisLabel: { color: theme.muted, fontSize: 10, hideOverlap: true, overflow: 'truncate' as const, width: 85 },
  }
}

export function valueAxis(theme: ChartTheme, showGrid = true, unit = '') {
  return {
    type: 'value' as const,
    axisLabel: { color: theme.muted, fontSize: 10, formatter: (value: number) => formatNumber(value) + unit },
    splitLine: { show: showGrid, lineStyle: { color: theme.grid, type: 'dashed' as const } },
  }
}

export function plotGrid(showLegend: boolean, horizontal = false) {
  return { top: showLegend ? SERIES_LEGEND_PLOT_TOP : 12, bottom: 26, left: horizontal ? 84 : 49, right: 20 }
}

export function chartLegend(show: boolean, theme: Pick<ChartTheme, 'ink' | 'muted' | 'fontFamily'>, width: number) {
  const labelWidth = Math.min(260, Math.max(18, width - 112))
  return {
    show, type: 'scroll' as const, top: 4, left: 'center' as const, width: Math.max(1, width - 24), padding: [4, 0],
    itemGap: 17, itemWidth: 18, itemHeight: 11,
    textStyle: { color: theme.ink, fontFamily: theme.fontFamily, fontSize: SERIES_LEGEND_FONT_SIZE, fontWeight: 500 },
    formatter: (name: string) => truncateToWidth(name, labelWidth, SERIES_LEGEND_FONT_SIZE),
    pageTextStyle: { color: theme.ink, fontFamily: theme.fontFamily, fontSize: 13 },
    pageIconSize: 12, pageIconColor: theme.ink, pageIconInactiveColor: theme.muted,
    tooltip: { show: true, confine: true },
  }
}
