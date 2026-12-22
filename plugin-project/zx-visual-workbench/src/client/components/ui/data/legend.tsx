/**
 * Legend (`ui.legend`).
 *
 * Horizontal or vertical legend with dot, line or square markers and optional
 * values. When `toggleable` is on, clicking an entry toggles its hidden set
 * (kept in component state) and emits `selection` with the series name, so
 * charts can link visibility through the interaction table.
 */

import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt } from '../../../registry/toolkit'
import { cellText, numberText } from './table'

interface LegendEntry {
  key: string
  series: string
  value?: number
}

export interface LegendData {
  entries: LegendEntry[]
}

function prepareLegend(bound: BoundData, _config: Record<string, unknown>): LegendData {
  const keys = Object.keys(bound.rows[0] ?? {})
  const seriesField = bound.mapping.series ?? bound.mapping.label ?? keys[0]
  const valueField = bound.mapping.value ?? bound.mapping.detail
  return {
    entries: bound.rows.map((row, index) => {
      const series = cellText(seriesField === undefined ? '' : row[seriesField])
      const rawValue = valueField === undefined ? undefined : row[valueField]
      const numeric = Number(rawValue)
      return {
        key: `${index}:${series}`,
        series,
        value: rawValue === undefined || rawValue === null || rawValue === '' || !Number.isFinite(numeric) ? undefined : numeric,
      }
    }),
  }
}

function emptyState() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', minHeight: 60, color: THEME.textDim, fontSize: 12 }}>
      暂无数据
    </div>
  )
}

export const legend = defineComponent<LegendData>({
  id: 'ui.legend',
  kind: 'ui',
  source: 'self',
  name: { zh: '图例', en: 'Legend' },
  description: {
    zh: '横向或纵向图例：支持圆点、线型、方块三种标记与数值展示，可点击切换系列显隐并发出选中事件。',
    en: 'Horizontal or vertical legend with dot, line and square markers, optional values and click-to-toggle series visibility.',
  },
  keywords: ['legend', 'series', '图例', '系列', '显隐'],
  version: '1.0.0',
  variants: [
    { zh: '横向图例', en: 'Horizontal' },
    { zh: '纵向图例', en: 'Vertical' },
    { zh: '可切换显隐', en: 'Toggleable' },
  ],
  fields: [
    { key: 'series', label: { zh: '系列名称字段', en: 'Series name field' }, role: 'series', required: true },
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      orientation: {
        type: 'enum',
        title: { zh: '排列方向', en: 'Orientation' },
        default: 'horizontal',
        options: [
          { value: 'horizontal', label: { zh: '横向', en: 'Horizontal' } },
          { value: 'vertical', label: { zh: '纵向', en: 'Vertical' } },
        ],
      },
      marker: {
        type: 'enum',
        title: { zh: '标记样式', en: 'Marker' },
        default: 'dot',
        options: [
          { value: 'dot', label: { zh: '圆点', en: 'Dot' } },
          { value: 'line', label: { zh: '线型', en: 'Line' } },
          { value: 'square', label: { zh: '方块', en: 'Square' } },
        ],
      },
      toggleable: { type: 'boolean', title: { zh: '点击切换显隐', en: 'Toggleable' }, default: true },
      showValue: { type: 'boolean', title: { zh: '显示数值', en: 'Show value' }, default: false },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      palette: { type: 'colors', title: { zh: '系列配色', en: 'Series palette' }, default: [] },
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      fontSize: { type: 'number', title: { zh: '字号', en: 'Font size' }, default: 12, min: 10, max: 18 },
    },
  },
  events: [
    { type: 'selection', label: { zh: '选中系列', en: 'Series selection' }, payload: '{ series }' },
    { type: 'click', label: { zh: '点击图例项', en: 'Legend click' }, payload: '{ series, value }' },
  ],
  sample: () => ({
    rows: [
      { 系列: '图表组件', 数量: 32 },
      { 系列: '数据组件', 数量: 18 },
      { 系列: '布局组件', 数量: 12 },
      { 系列: '交互组件', 数量: 15 },
      { 系列: '状态组件', 数量: 9 },
      { 系列: '业务控件', 数量: 14 },
    ],
    mapping: { series: '系列', value: '数量' },
  }),
  prepare: prepareLegend,
  render: ({ data, config, style, emit }) => {
    const [hidden, setHidden] = useState<Set<string>>(() => new Set())
    const orientation = config['orientation'] === 'vertical' ? 'vertical' : 'horizontal'
    const marker = config['marker'] === 'line' ? 'line' : config['marker'] === 'square' ? 'square' : 'dot'
    const toggleable = config['toggleable'] !== false
    const showValue = config['showValue'] === true
    const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 12
    const onEntryClick = (entry: LegendEntry): void => {
      if (toggleable) {
        setHidden(current => {
          const next = new Set(current)
          if (next.has(entry.key)) next.delete(entry.key)
          else next.add(entry.key)
          return next
        })
      }
      emit('selection', { series: entry.series })
      emit('click', { series: entry.series, value: entry.value })
    }
    if (data.entries.length === 0) return emptyState()
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: orientation === 'vertical' ? 'column' : 'row',
          flexWrap: orientation === 'vertical' ? 'nowrap' : 'wrap',
          alignContent: 'flex-start',
          gap: orientation === 'vertical' ? 8 : '8px 16px',
          width: '100%', height: '100%', overflowY: 'auto', boxSizing: 'border-box', padding: '10px 12px',
          alignItems: orientation === 'vertical' ? 'flex-start' : 'center',
        }}
      >
        {data.entries.map((entry, index) => {
          const color = colorAt(index, style)
          const isHidden = hidden.has(entry.key)
          return (
            <div
              key={entry.key}
              title={isHidden ? `显示 ${entry.series}` : `隐藏 ${entry.series}`}
              onClick={() => onEntryClick(entry)}
              style={{
                display: 'flex', alignItems: 'center', gap: 6, flex: '0 1 auto', minWidth: 0,
                cursor: toggleable ? 'pointer' : 'default', opacity: isHidden ? 0.35 : 1,
              }}
            >
              {marker === 'line' ? (
                <span style={{ width: 16, height: 3, borderRadius: 2, background: color, flex: 'none' }} />
              ) : marker === 'square' ? (
                <span style={{ width: 10, height: 10, borderRadius: 2, background: color, flex: 'none' }} />
              ) : (
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: color, flex: 'none' }} />
              )}
              <span
                style={{
                  color: THEME.text, fontSize, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  textDecoration: isHidden ? 'line-through' : 'none',
                }}
              >
                {entry.series}
              </span>
              {showValue && entry.value !== undefined && (
                <span style={{ color: THEME.textDim, fontSize: fontSize - 1, flex: 'none', fontVariantNumeric: 'tabular-nums' }}>
                  {numberText(entry.value)}
                </span>
              )}
            </div>
          )
        })}
      </div>
    )
  },
})
