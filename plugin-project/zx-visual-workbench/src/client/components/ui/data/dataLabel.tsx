/**
 * Data label (`ui.data-label`).
 *
 * Icon-prefixed key-value label pairs in inline or stacked layout, optionally
 * grouped by the mapped `group` field, with an emphasis mode for the value side.
 */

import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'
import { cellText } from './table'

interface LabelPair {
  key: string
  label: string
  value: string
}

interface LabelGroup {
  name: string
  pairs: LabelPair[]
}

export interface DataLabelData {
  groups: LabelGroup[]
}

function prepareDataLabel(bound: BoundData, _config: Record<string, unknown>): DataLabelData {
  const keys = Object.keys(bound.rows[0] ?? {})
  const labelField = bound.mapping.label ?? keys[0]
  const valueField = bound.mapping.value ?? bound.mapping.detail ?? keys[1]
  const groupField = bound.mapping.group
  const order: string[] = []
  const byGroup = new Map<string, LabelPair[]>()
  bound.rows.forEach((row, index) => {
    const name = groupField === undefined ? '' : cellText(row[groupField])
    const label = cellText(labelField === undefined ? '' : row[labelField])
    const pairs = byGroup.get(name) ?? []
    pairs.push({ key: `${index}:${label}`, label, value: cellText(valueField === undefined ? '' : row[valueField]) })
    if (!byGroup.has(name)) {
      byGroup.set(name, pairs)
      order.push(name)
    }
  })
  return { groups: order.map(name => ({ name, pairs: byGroup.get(name) ?? [] })) }
}

/** Small built-in SVG prefix icons; `none` renders no icon. */
function iconSvg(icon: string, color: string) {
  switch (icon) {
    case 'dot':
      return <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden><circle cx={6} cy={6} r={4} fill={color} /></svg>
    case 'square':
      return <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden><rect x={2} y={2} width={8} height={8} rx={2} fill={color} /></svg>
    case 'diamond':
      return <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden><path d="M6 1 L11 6 L6 11 L1 6 Z" fill={color} /></svg>
    case 'info':
      return (
        <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden>
          <circle cx={6} cy={6} r={5} fill="none" stroke={color} strokeWidth={1.4} />
          <circle cx={6} cy={3.6} r={0.9} fill={color} />
          <rect x={5.3} y={5.2} width={1.4} height={3.6} rx={0.7} fill={color} />
        </svg>
      )
    default:
      return null
  }
}

function emptyState() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', minHeight: 60, color: THEME.textDim, fontSize: 12 }}>
      暂无数据
    </div>
  )
}

export const dataLabel = defineComponent<DataLabelData>({
  id: 'ui.data-label',
  kind: 'ui',
  source: 'self',
  name: { zh: '数据标签', en: 'Data label' },
  description: {
    zh: '带前缀图标的键值标签对：支持行内与堆叠两种布局、四种图标样式、数值强调与间距配置，可按分组展示。',
    en: 'Icon-prefixed key-value label pairs with inline or stacked layout, four icon styles, value emphasis and grouping.',
  },
  keywords: ['label', 'tag', 'kv', '标签', '键值', '指标'],
  version: '1.0.0',
  variants: [
    { zh: '行内布局', en: 'Inline' },
    { zh: '堆叠布局', en: 'Stacked' },
    { zh: '数值强调', en: 'Emphasized value' },
  ],
  fields: [
    { key: 'label', label: { zh: '标签字段', en: 'Label field' }, role: 'label', required: true },
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true },
    { key: 'group', label: { zh: '分组字段', en: 'Group field' }, role: 'group', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      layout: {
        type: 'enum',
        title: { zh: '布局', en: 'Layout' },
        default: 'inline',
        options: [
          { value: 'inline', label: { zh: '行内', en: 'Inline' } },
          { value: 'stacked', label: { zh: '堆叠', en: 'Stacked' } },
        ],
      },
      icon: {
        type: 'enum',
        title: { zh: '前缀图标', en: 'Prefix icon' },
        default: 'dot',
        options: [
          { value: 'dot', label: { zh: '圆点', en: 'Dot' } },
          { value: 'square', label: { zh: '方块', en: 'Square' } },
          { value: 'diamond', label: { zh: '菱形', en: 'Diamond' } },
          { value: 'info', label: { zh: '信息', en: 'Info' } },
          { value: 'none', label: { zh: '无图标', en: 'None' } },
        ],
      },
      emphasize: { type: 'boolean', title: { zh: '强调数值', en: 'Emphasize value' }, default: false },
      gap: { type: 'number', title: { zh: '间距', en: 'Gap' }, default: 8, min: 0, max: 24 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      iconColor: { type: 'color', title: { zh: '图标颜色', en: 'Icon color' }, default: THEME.accent },
      fontSize: { type: 'number', title: { zh: '字号', en: 'Font size' }, default: 12, min: 10, max: 18 },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击标签', en: 'Label click' }, payload: '{ label, value, group }' },
    { type: 'selection', label: { zh: '选中标签', en: 'Label selection' }, payload: '{ label, value, group }' },
  ],
  sample: () => ({
    rows: [
      { 指标: '在职员工', 数值: 4832, 分组: '组织规模' },
      { 指标: '部门数', 数值: 36, 分组: '组织规模' },
      { 指标: '平均司龄', 数值: 4.6, 分组: '组织规模' },
      { 指标: '本月入职', 数值: 128, 分组: '人员流动' },
      { 指标: '本月离职', 数值: 42, 分组: '人员流动' },
      { 指标: '内部转岗', 数值: 17, 分组: '人员流动' },
    ],
    mapping: { label: '指标', value: '数值', group: '分组' },
  }),
  prepare: prepareDataLabel,
  render: ({ data, config, style, emit }) => {
    const layout = config['layout'] === 'stacked' ? 'stacked' : 'inline'
    const icon = typeof config['icon'] === 'string' ? (config['icon'] as string) : 'dot'
    const emphasize = config['emphasize'] === true
    const gap = typeof config['gap'] === 'number' && config['gap'] >= 0 ? config['gap'] : 8
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const iconColor = typeof style['iconColor'] === 'string' ? (style['iconColor'] as string) : accent
    const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 12
    if (data.groups.length === 0) return emptyState()
    return (
      <div style={{ width: '100%', height: '100%', overflowY: 'auto', boxSizing: 'border-box', padding: '10px 12px' }}>
        {data.groups.map(group => (
          <div key={group.name === '' ? '__ungrouped' : group.name} style={{ marginBottom: gap }}>
            {group.name !== '' && (
              <div style={{ color: THEME.textDim, fontSize: 11, fontWeight: 600, letterSpacing: 0.5, marginBottom: 4 }}>{group.name}</div>
            )}
            <div
              style={{
                display: 'flex', flexDirection: layout === 'stacked' ? 'column' : 'row',
                flexWrap: layout === 'stacked' ? 'nowrap' : 'wrap', alignItems: layout === 'stacked' ? 'flex-start' : 'baseline',
                gap,
              }}
            >
              {group.pairs.map(pair => (
                <div
                  key={pair.key}
                  onClick={() => {
                    emit('click', { label: pair.label, value: pair.value, group: group.name })
                    emit('selection', { label: pair.label, value: pair.value, group: group.name })
                  }}
                  style={{
                    display: 'flex', flexDirection: layout === 'stacked' ? 'column' : 'row',
                    alignItems: layout === 'stacked' ? 'flex-start' : 'baseline', gap: 4,
                    cursor: 'pointer', minWidth: 0, maxWidth: '100%',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
                    {iconSvg(icon, iconColor)}
                    <span style={{ color: THEME.text, fontSize: fontSize - 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {pair.label}
                    </span>
                    {layout === 'inline' && <span style={{ color: THEME.textDim, fontSize: fontSize - 1 }}>:</span>}
                  </span>
                  <span
                    title={pair.value}
                    style={{
                      color: emphasize ? accent : THEME.title,
                      fontSize: emphasize ? fontSize + 3 : fontSize,
                      fontWeight: emphasize ? 600 : 400,
                      lineHeight: 1.3, minWidth: 0, maxWidth: '100%',
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {pair.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    )
  },
})
