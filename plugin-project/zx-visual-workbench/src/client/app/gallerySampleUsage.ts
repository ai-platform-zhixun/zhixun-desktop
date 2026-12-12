import type { LocalText } from '../../shared/schema'
import { galleryComponentCategories } from './galleryComponentCatalog'

interface SampleUsage {
  componentId: string
  variant?: string
  difference: LocalText
}

const sampleUsage: Readonly<Partial<Record<string, SampleUsage>>> = {
  'line-step': {
    componentId: 'chart.line', variant: 'step',
    difference: { zh: '数据在相邻时间点之间保持不变。样例对照了三种阶梯转折位置。',
      en: 'Values stay flat between points. The example compares the three step alignments.' },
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
}

/** Pair a curated sample with the workbench component that accepts bound data. */
export function findGallerySampleUsage(id: string) {
  const note = Object.hasOwn(sampleUsage, id) ? sampleUsage[id] : undefined
  if (!note) return
  const component = galleryComponentCategories.flatMap(group => group.components)
    .find(entry => entry.id === note.componentId && entry.variant === note.variant)
  return component && { component, difference: note.difference }
}
