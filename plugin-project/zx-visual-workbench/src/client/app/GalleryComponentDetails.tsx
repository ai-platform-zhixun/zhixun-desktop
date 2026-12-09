import { useState } from 'react'
import type { ReactElement } from 'react'
import type { LocalText } from '../../shared/schema'
import type { Lang } from '../i18n'
import type { ComponentDefinition } from '../registry/types'
import { GalleryChartKey } from './GalleryChartKey'
import { GalleryComponentPreview } from './GalleryComponentDirectory'
import { galleryVariantPreview, type GalleryVariantValues } from './galleryComponentCatalog'

type VariantValue = GalleryVariantValues[string]
interface VariantGroup {
  key: string
  label: LocalText
  initial: VariantValue
  options: { value: VariantValue; label: LocalText }[]
}

const variantKeys = new Set(['orientation', 'mode', 'direction', 'layout', 'level', 'nodeStyle', 'nodeShape', 'chartType', 'sort', 'icon'])
const booleanVariants: Record<string, readonly string[]> = {
  'chart.line': ['smooth'],
  'chart.scatter': ['showTrend'],
  'chart.boxplot': ['showMean', 'showOutliers'],
  'chart.radar': ['showArea', 'showDots'],
  'chart.parallel': ['normalize'],
  'chart.sankey': ['showValues'],
  'chart.lines': ['animated'],
  'chart.candlestick': ['showMA'],
  'chart.theme-river': ['smooth'],
  'chart.map': ['showMarkers', 'showRoutes'],
  'process.swimlane': ['compact'],
  'process.gantt': ['showDependencies', 'showToday'],
  'process.dependency-graph': ['showCriticalPath'],
  'dsh-context.donut': ['showLegend'],
  'dsh-context.stacked-bar': ['showLegend'],
  'dsh-context.agent-graph': ['showLegend'],
}

const displayForm = { zh: '展示形式', en: 'Display mode' }
const booleanOptions: VariantGroup['options'] = [
  { value: false, label: { zh: '关闭', en: 'Off' } },
  { value: true, label: { zh: '开启', en: 'On' } },
]
const booleanForms: Record<string, { label: LocalText; names: [LocalText, LocalText] }> = {
  normalize: { label: { zh: '刻度', en: 'Scale' }, names: [{ zh: '统一刻度', en: 'Shared scale' }, { zh: '归一化', en: 'Normalized' }] },
  smooth: { label: displayForm, names: [{ zh: '折线流带', en: 'Linear bands' }, { zh: '平滑流带', en: 'Smooth bands' }] },
  showMA: { label: displayForm, names: [{ zh: '纯 K 线', en: 'Candlesticks' }, { zh: 'K 线 + 均线', en: 'Candlesticks + MA' }] },
  compact: { label: displayForm, names: [{ zh: '网格泳道', en: 'Grid swimlanes' }, { zh: '紧凑泳道', en: 'Compact swimlanes' }] },
}

function variantGroups(definition: ComponentDefinition<unknown>): VariantGroup[] {
  if (definition.kind !== 'chart' && definition.kind !== 'process') return []
  const fields = definition.propsSchema.type === 'object' ? definition.propsSchema.properties : {}
  const controls: VariantGroup[] = []
  for (const [key, field] of Object.entries(fields)) {
    if (field.type === 'enum' && field.options.length > 1 && variantKeys.has(key)) {
      controls.push({ key, label: field.title, initial: field.default ?? field.options[0].value, options: field.options })
    }
    if (field.type === 'boolean' && booleanVariants[definition.id]?.includes(key)) {
      const form = booleanForms[key]
      controls.push({ key, label: form?.label ?? field.title, initial: field.default ?? false,
        options: form ? form.names.map((label, index) => ({ value: index === 1, label })) : booleanOptions })
    }
  }
  if (definition.id === 'chart.treemap' || definition.id === 'dsh-context.timeline') {
    const timeline = definition.id === 'dsh-context.timeline'
    controls.push({ key: 'sampleGrouping', label: displayForm, initial: true, options: [
      { value: false, label: timeline ? { zh: '纯事件时间线', en: 'Events only' } : { zh: '单层矩形树图', en: 'Flat treemap' } },
      { value: true, label: timeline ? { zh: '区间与里程碑', en: 'Bands and milestones' } : { zh: '分组矩形树图', en: 'Grouped treemap' } },
    ] })
  }
  const radius = fields['innerRadius']
  if (definition.id === 'chart.line') {
    controls.push({ key: 'lineShape', label: { zh: '图形', en: 'Shape' }, initial: 'line', options: [
      { value: 'line', label: { zh: '折线', en: 'Line' } },
      { value: 'area', label: { zh: '面积', en: 'Area' } },
      { value: 'gradient', label: { zh: '渐变面积', en: 'Gradient area' } },
    ] })
  }
  if (definition.id === 'chart.bar') {
    controls.push({ key: 'sampleSigned', label: { zh: '示例数据', en: 'Sample data' }, initial: false, options: [
      { value: false, label: { zh: '正值数据', en: 'Positive values' } },
      { value: true, label: { zh: '正负条形图', en: 'Diverging bars' } },
    ] })
  }
  if (definition.id === 'chart.sunburst' && radius?.type === 'number' && radius.default !== undefined) {
    controls.push({ key: 'innerRadius', label: displayForm, initial: radius.default, options: [
      { value: 0, label: { zh: '多层旭日图', en: 'Full sunburst' } },
      { value: radius.default, label: { zh: '留白中心', en: 'Open center' } },
    ] })
  }
  return controls
}

export function GalleryComponentDetails({ definition, theme, lang, initialValues }: {
  definition: ComponentDefinition<unknown>
  theme: 'light' | 'dark'
  lang: Lang
  initialValues?: GalleryVariantValues
}): ReactElement {
  const [values, setValues] = useState<GalleryVariantValues>(initialValues ?? {})
  const groups = variantGroups(definition)
  return (
    <>
      {groups.length > 0 && <div className="vw-gallery-variants">
        {groups.map(group => (
          <div className="vw-gallery-variant-row" key={group.key} role="group" aria-label={group.label[lang]}>
            <span className="vw-gallery-variant-label">{group.label[lang]}</span>
            <div className="vw-gallery-variant-options">
              {group.options.map(option => (
                <button type="button" className="vw-gallery-button" key={String(option.value)}
                  aria-pressed={(values[group.key] ?? group.initial) === option.value}
                  onClick={() => setValues(previous => group.key === 'sampleSigned' && option.value === true
                    ? { ...previous, sampleSigned: true, orientation: 'horizontal', mode: 'stacked' }
                    : { ...previous, [group.key]: option.value })}>
                  {option.label[lang]}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>}
      <GalleryChartKey id={definition.id} values={values} lang={lang} theme={theme} />
      <GalleryComponentPreview definition={definition} theme={theme} {...galleryVariantPreview(definition, values)} />
    </>
  )
}
