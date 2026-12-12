import type { LocalText } from '../../shared/schema'
import type { OfficialExample } from '../../shared/officialExamples'
import indexedUsage from '../../../vendor/echarts-examples/sample-usage.json'
import { galleryComponentCategories } from './galleryComponentCatalog'
import { galleryChartFacets } from './galleryChartLibrary'

interface SampleUsage {
  componentId: string
  variant?: string
  difference: LocalText
}

export const gallerySampleLinks: Readonly<Partial<Record<string, SampleUsage>>> = {
  'line-simple': {
    componentId: 'chart.line',
    difference: { zh: '样例以一周为横轴展示一个系列，直线连接各天的数值。', en: 'One series connects daily values over a week with straight segments.' },
  },
  'line-smooth': {
    componentId: 'chart.line', variant: 'smooth',
    difference: { zh: '样例将线段绘为平滑曲线，曲线拐点之间没有新增观测值。', en: 'The curve smooths the segments between observations without adding data points.' },
  },
  'area-stack': {
    componentId: 'chart.line', variant: 'stacked-area',
    difference: { zh: '各来源在同一周期逐层累加，最上缘表示合计。', en: 'Sources stack within each period, with the top edge showing the total.' },
  },
  'line-step': {
    componentId: 'chart.line', variant: 'step',
    difference: { zh: '数据在相邻时间点之间保持不变。样例对照了三种阶梯转折位置。',
      en: 'Values stay flat between points. The example compares the three step alignments.' },
  },
  'bar-simple': {
    componentId: 'chart.bar', variant: 'vertical',
    difference: { zh: '每个类别对应一根柱，用柱高比较单一指标。', en: 'Each category has one bar whose height shows a single measure.' },
  },
  'bar-stack': {
    componentId: 'chart.bar', variant: 'stacked',
    difference: { zh: '每根柱按来源叠放。悬停某个分类看各来源的原始数值。',
      en: 'Each bar stacks values by source. Hover over a category to inspect the original amounts.' },
  },
  'bar-stack-normalization': {
    componentId: 'chart.bar', variant: 'percent-stacked',
    difference: { zh: '各组独立归一为 100%，柱内高度表示该项在本组中的份额。',
      en: 'Each group is normalized to 100%. Segment height shows the share within that group.' },
  },
  'pie-doughnut': {
    componentId: 'chart.pie', variant: 'donut',
    difference: { zh: '环形样例突出悬停扇区的名称，便于从多类别中定位当前项。',
      en: 'Hover over a slice to highlight its name and identify the active category.' },
  },
  'pie-simple': {
    componentId: 'chart.pie', variant: 'pie',
    difference: { zh: '用访问来源展示同一站点的流量构成，悬停扇区查看对应来源。',
      en: 'Shows one site’s traffic by source. Hover over a slice to inspect that source.' },
  },
  'pie-roseType': {
    componentId: 'chart.pie', variant: 'rose',
    difference: { zh: '样例并排展示半径和面积两种编码。可绑定组件生成一张玫瑰图。', en: 'The sample compares radius and area encodings side by side. The data-bindable variant draws one rose chart.' },
  },
  'scatter-simple': {
    componentId: 'chart.scatter',
    difference: { zh: '每个点代表一组配对数值，使用相同大小的标记查看两轴关系。', en: 'Each point represents a pair of values. Equal-sized markers show how the two measures relate.' },
  },
  'bubble-gradient': {
    componentId: 'chart.scatter', variant: 'bubble',
    difference: { zh: '样例比较两个年份，并用气泡大小编码第三个数值。', en: 'The sample compares two years and uses bubble size for a third measure.' },
  },
  'funnel': {
    componentId: 'chart.funnel',
    difference: { zh: '每个梯形的宽度表示一个阶段的数值，标签标出阶段名称。', en: 'Each segment uses width to show the value of its labeled stage.' },
  },
  'sankey-simple': {
    componentId: 'chart.sankey',
    difference: { zh: '多条流在节点间分流和汇合，连线宽度对应流量。', en: 'Flows branch and merge between nodes. Link width represents the amount.' },
  },
}

const sampleActions: Readonly<Record<string, LocalText>> = {
  tooltip: { zh: '悬停查看提示', en: 'Hover for details' },
  legend: { zh: '点击图例切换系列', en: 'Toggle series from the legend' },
  slider: { zh: '拖动缩放条', en: 'Drag the zoom slider' },
  insideZoom: { zh: '在图内滚动缩放', en: 'Scroll inside the plot to zoom' },
  timeline: { zh: '切换时间轴期次', en: 'Switch timeline periods' },
}

/** Only advertise interactions found in the rendered, offline sample configuration. */
export function getGallerySampleReference(example: OfficialExample) {
  const index: Readonly<Partial<Record<string, readonly string[]>>> = indexedUsage
  return {
    types: example.categories.flatMap(id => {
      const label = galleryChartFacets.get(id)
      return label ? [label] : []
    }),
    actions: Object.hasOwn(index, example.id) ? (index[example.id] ?? []).flatMap(id => {
      const action = sampleActions[id]
      return action ? [action] : []
    }) : [],
  }
}

/** Pair a curated sample with the workbench component that accepts bound data. */
export function findGallerySampleUsage(id: string) {
  const note = Object.hasOwn(gallerySampleLinks, id) ? gallerySampleLinks[id] : undefined
  if (!note) return
  const component = galleryComponentCategories.flatMap(group => group.components)
    .find(entry => entry.id === note.componentId && entry.variant === note.variant)
  return component && { component, difference: note.difference }
}
