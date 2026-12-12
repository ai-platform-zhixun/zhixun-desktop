import { useState } from 'react'
import type { ReactElement } from 'react'
import type { LocalText } from '../../shared/schema'
import { getDraftComponentGuidance } from '../../shared/draftComponentGuidance'
import { comboPreviewKinds, comboPreviewMeasures, defaultComboPreviewSeries, type ComboPreviewSeries } from '../components/charts/basic/combo'
import type { Lang } from '../i18n'
import { registry } from '../registry'
import type { ComponentDefinition } from '../registry/types'
import { GalleryChartKey } from './GalleryChartKey'
import { GalleryComponentPreview } from './GalleryComponentDirectory'
import { activePresetSettings, GalleryComponentReference } from './GalleryComponentReference'
import { GalleryDetails } from './GalleryDetails'
import { ScatterBrushPreview } from './ScatterBrushPreview'
import { galleryVariantPreview, type GalleryVariantValues } from './galleryComponentCatalog'

type VariantValue = GalleryVariantValues[string]
interface VariantGroup {
  key: string
  label: LocalText
  initial: VariantValue
  options: { value: VariantValue; label: LocalText }[]
}

const variantKeys = new Set(['orientation', 'mode', 'direction', 'layout', 'level', 'nodeStyle', 'nodeShape', 'chartType', 'sort', 'icon', 'step'])
const comboKinds: Record<ComboPreviewSeries['kind'] | 'off', LocalText> = {
  bar: { zh: '柱形', en: 'Bar' },
  line: { zh: '折线', en: 'Line' },
  area: { zh: '面积', en: 'Area' },
  scatter: { zh: '散点', en: 'Point' },
  off: { zh: '隐藏', en: 'Hidden' },
}
const comboAxes = {
  left: { zh: '左轴', en: 'Left axis' },
  right: { zh: '右轴', en: 'Right axis' },
}
type ComboSetting = { kind: ComboPreviewSeries['kind'] | 'off'; axis: ComboPreviewSeries['axis'] }
const initialComboSettings: ComboSetting[] = defaultComboPreviewSeries.map(({ kind, axis }) => ({ kind, axis }))
const booleanVariants: Record<string, readonly string[]> = {
  'chart.line': ['smooth', 'rangeZoom'],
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
  'chart.line:smooth': { label: { zh: '线条', en: 'Line' }, names: [{ zh: '直线连接', en: 'Straight' }, { zh: '平滑曲线', en: 'Smooth' }] },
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
    if (field.type === 'boolean' && field.labels !== undefined) {
      controls.push({ key, label: field.title, initial: field.default ?? false, options: [
        { value: false, label: field.labels.false },
        { value: true, label: field.labels.true },
      ] })
    } else if (field.type === 'boolean' && booleanVariants[definition.id]?.includes(key)) {
      const form = booleanForms[`${definition.id}:${key}`] ?? booleanForms[key]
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

export function GalleryComponentDetails({ definition, theme, lang, initialValues, title, description, closeLabel, onClose, onUse, onPick }: {
  definition: ComponentDefinition<unknown>
  theme: 'light' | 'dark'
  lang: Lang
  initialValues?: GalleryVariantValues
  title: string
  description: string
  closeLabel: string
  onClose: () => void
  onPick?: ((values: GalleryVariantValues) => void) | undefined
  onUse: (sample: ReturnType<typeof galleryVariantPreview>) => void
}): ReactElement {
  const [values, setValues] = useState<GalleryVariantValues>(initialValues ?? {})
  const [comboSettings, setComboSettings] = useState(initialComboSettings)
  const combo = definition.id === 'chart.combo'
  const custom = combo && values['composition'] === 'custom'
  const groups = variantGroups(definition).filter(group =>
    !(combo && group.key === 'mode' && (custom || values['composition'] === 'pareto')))
  const preview = galleryVariantPreview(definition, values)
  const guidance = getDraftComponentGuidance(definition.id, values)
  const usage = guidance.usage
  const fields = definition.fields.filter(field => !usage?.hiddenFields?.includes(field.key))
  const isRequired = (field: typeof fields[number]) => field.required || usage?.requiredForVariant?.includes(field.key)
  const separator = lang === 'zh' ? '、' : ', '
  const fieldName = (field: typeof fields[number]) => field.label[lang] + (field.multiple ? (lang === 'zh' ? '（可多选）' : ' (multiple)') : '')
  const required = fields.filter(isRequired).map(fieldName).join(separator)
  const optional = fields.filter(field => !isRequired(field)).map(fieldName).join(separator)
  const alternatives = guidance.alternatives.flatMap(id => {
    const alternative = registry.get(id)
    return alternative ? [alternative.name[lang]] : []
  }).join(separator)
  const presets = activePresetSettings(definition, preview.previewConfig, lang)
  const interactions = definition.events.map(event => event.label[lang]).join(separator)
  const visibleSeries = comboSettings.filter(setting => setting.kind !== 'off').length
  const updateCombo = (index: number, change: Partial<ComboSetting>) =>
    setComboSettings(previous => previous.map((setting, position) => position === index ? { ...setting, ...change } : setting))
  const customPreview = custom ? { ...preview, previewConfig: { ...preview.previewConfig,
    comboPreviewSeries: comboSettings.flatMap((setting, index): ComboPreviewSeries[] =>
      setting.kind === 'off' ? [] : [{ ...setting, kind: setting.kind, name: comboPreviewMeasures[index] }]),
  } } : preview
  return (
    <GalleryDetails title={title} description={description} closeLabel={closeLabel} onClose={onClose}
      actions={
        <button type="button" className="vw-gallery-button vw-gallery-primary-action" onClick={() => onPick ? onPick(values) : onUse(customPreview)}>
          {onPick ? (lang === 'zh' ? '选择此组件' : 'Select component') : (lang === 'zh' ? '添加到画布' : 'Add to canvas')}
        </button>
      }>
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
      {custom && <div className="vw-gallery-variants" role="group" aria-label={lang === 'zh' ? '样例数据系列' : 'Sample data series'}>
        <span className="vw-gallery-variant-label">{lang === 'zh' ? '样例数据' : 'Sample data'}</span>
        {comboPreviewMeasures.map((name, index) => {
          const setting = comboSettings[index]
          const label = lang === 'zh' ? name : ['Actual', 'Target', 'Previous period'][index]
          return <div className="vw-gallery-variant-row" key={name}>
            <span className="vw-gallery-variant-label">{label}</span>
            <div className="vw-gallery-variant-options">
              <select className="vw-gallery-button vw-gallery-select"
                aria-label={lang === 'zh' ? `${label}的图形` : `Shape for ${label}`} value={setting.kind}
                onChange={event => {
                  const value = event.currentTarget.value
                  const kind = value === 'off' ? 'off' : comboPreviewKinds.find(option => option === value)
                  if (kind) updateCombo(index, { kind })
                }}>
                {comboPreviewKinds.map(kind => <option key={kind} value={kind}>{comboKinds[kind][lang]}</option>)}
                <option value="off" disabled={visibleSeries === 1 && setting.kind !== 'off'}>{comboKinds.off[lang]}</option>
              </select>
              <select className="vw-gallery-button vw-gallery-select" disabled={setting.kind === 'off'}
                aria-label={lang === 'zh' ? `${label}的纵轴` : `Axis for ${label}`} value={setting.axis}
                onChange={event => updateCombo(index, { axis: event.currentTarget.value === 'right' ? 'right' : 'left' })}>
                <option value="left">{comboAxes.left[lang]}</option>
                <option value="right">{comboAxes.right[lang]}</option>
              </select>
            </div>
          </div>
        })}
      </div>}
      <GalleryChartKey id={definition.id} values={values} lang={lang} theme={theme} />
      {definition.id === 'chart.scatter' && values['brush'] === true
        ? <ScatterBrushPreview definition={definition} theme={theme} lang={lang} previewConfig={preview.previewConfig} />
        : <GalleryComponentPreview definition={definition} theme={theme} {...customPreview} />}
      <details className="vw-gallery-preview-guide">
        <summary>{lang === 'zh' ? '使用说明' : 'Usage guide'}</summary>
        <dl className="vw-gallery-component-usage">
          <div><dt>{lang === 'zh' ? '回答的问题' : 'Question it answers'}</dt><dd>{guidance.question[lang]}</dd></div>
          <div><dt>{lang === 'zh' ? '适用条件' : 'Use when'}</dt><dd>{guidance.conditions[lang]}</dd></div>
          {(usage || required || optional) && (
            <div><dt>{lang === 'zh' ? '数据绑定' : 'Data binding'}</dt>
              <dd className="vw-gallery-binding-summary">
                {required && <div><strong>{lang === 'zh' ? '必填' : 'Required'}</strong> {required}</div>}
                {optional && <div><strong>{lang === 'zh' ? '可选' : 'Optional'}</strong> {optional}</div>}
                {usage && <div>{usage.bindingNote[lang]}</div>}
              </dd>
            </div>
          )}
          {(usage?.operation || interactions) && <div>
            <dt>{usage?.operation ? (lang === 'zh' ? '怎么操作' : 'How to use') : (lang === 'zh' ? '可用交互' : 'Interactions')}</dt>
            <dd>{usage?.operation?.[lang] ?? interactions}</dd>
          </div>}
          {presets.length > 0 && <div><dt>{lang === 'zh' ? '预设设置' : 'Preset settings'}</dt><dd>{presets.join(separator)}</dd></div>}
          <div><dt>{lang === 'zh' ? '业务示例' : 'Example'}</dt><dd>{guidance.example[lang]}</dd></div>
          <div><dt>{lang === 'zh' ? '使用限制' : 'Limits'}</dt><dd>{guidance.limits[lang]}</dd></div>
          {alternatives && <div><dt>{lang === 'zh' ? '备选组件' : 'Alternatives'}</dt><dd>{alternatives}</dd></div>}
        </dl>
        <GalleryComponentReference definition={definition} props={preview.previewConfig} geometry={guidance.geometry} lang={lang} />
      </details>
    </GalleryDetails>
  )
}
