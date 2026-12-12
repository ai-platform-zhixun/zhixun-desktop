import type { EChartsOption } from 'echarts'
import type { ComponentRenderProps } from '../../../registry/types'
import { THEME, colorAt, formatNumber, resolveCanvasColor } from '../../../registry/toolkit'

export function chartTheme(css: CSSStyleDeclaration, style: Record<string, unknown>) {
  const resolve = (color: string) => resolveCanvasColor(color, css)
  return {
    resolve,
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
  return { top: showLegend ? 34 : 12, bottom: 26, left: horizontal ? 84 : 49, right: 20 };
}

export function chartLegend(show: boolean, theme: ChartTheme) {
  return { show, type: 'scroll' as const, top: 2, textStyle: { color: theme.muted, fontSize: 10 }, itemWidth: 12, itemHeight: 7 };
}
