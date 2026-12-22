/**
 * Compare panel (`ui.compare-panel`).
 *
 * Two-value (A/B) comparison per row with the delta and a paired comparison
 * bar. Horizontal orientation keeps one line per item with the bar between the
 * two values; vertical orientation stacks the A and B bars per item. The larger
 * value can be highlighted as the winner.
 */

import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'
import { cellText, numberText } from './table'

interface CompareItem {
  key: string
  label: string
  /** Mapped `value` field (A side); NaN when non-numeric. */
  a: number
  /** Mapped `detail` field (B side); NaN when non-numeric. */
  b: number
  delta: number
  /** Scale for the comparison bars; at least 1. */
  max: number
}

export interface ComparePanelData {
  items: CompareItem[]
}

function prepareComparePanel(bound: BoundData, _config: Record<string, unknown>): ComparePanelData {
  const keys = Object.keys(bound.rows[0] ?? {})
  const labelField = bound.mapping.label ?? keys[0]
  const aField = bound.mapping.value ?? keys[1]
  const bField = bound.mapping.detail ?? keys[2]
  return {
    items: bound.rows.map((row, index) => {
      const label = cellText(labelField === undefined ? '' : row[labelField])
      const a = Number(aField === undefined ? NaN : row[aField])
      const b = Number(bField === undefined ? NaN : row[bField])
      const max = Math.max(Math.abs(Number.isFinite(a) ? a : 0), Math.abs(Number.isFinite(b) ? b : 0)) || 1
      return { key: `${index}:${label}`, label, a, b, delta: a - b, max }
    }),
  }
}

function barWidth(value: number, max: number): string {
  if (!Number.isFinite(value) || max <= 0) return '0%'
  return `${Math.max(0, Math.min(1, Math.abs(value) / max)) * 100}%`
}

function emptyState() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', minHeight: 60, color: THEME.textDim, fontSize: 12 }}>
      暂无数据
    </div>
  )
}

export const comparePanel = defineComponent<ComparePanelData>({
  id: 'ui.compare-panel',
  kind: 'ui',
  source: 'self',
  name: { zh: '数据对比', en: 'Compare panel' },
  description: {
    zh: 'A/B 两列数据对比：显示双方数值、差值与对比条，支持横向行式与纵向堆叠两种布局，可高亮更优一方。',
    en: 'A/B comparison panel with both values, delta and comparison bars, in horizontal or vertical layout, with winner highlighting.',
  },
  keywords: ['compare', 'delta', 'a/b', '对比', '差值', '环比'],
  version: '1.0.0',
  variants: [
    { zh: '横向对比行', en: 'Horizontal rows' },
    { zh: '纵向对比卡', en: 'Vertical cards' },
    { zh: '高亮优方', en: 'Winner highlight' },
  ],
  fields: [
    { key: 'label', label: { zh: '对比项字段', en: 'Item field' }, role: 'label', required: true },
    { key: 'value', label: { zh: 'A 值字段', en: 'A value field' }, role: 'value', required: true },
    { key: 'detail', label: { zh: 'B 值字段', en: 'B value field' }, role: 'detail', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showDelta: { type: 'boolean', title: { zh: '显示差值', en: 'Show delta' }, default: true },
      orientation: {
        type: 'enum',
        title: { zh: '布局方向', en: 'Orientation' },
        default: 'horizontal',
        options: [
          { value: 'horizontal', label: { zh: '横向', en: 'Horizontal' } },
          { value: 'vertical', label: { zh: '纵向', en: 'Vertical' } },
        ],
      },
      winnerHighlight: { type: 'boolean', title: { zh: '高亮更优值', en: 'Highlight winner' }, default: true },
      titleA: { type: 'string', title: { zh: 'A 列标题', en: 'A column title' }, default: 'A' },
      titleB: { type: 'string', title: { zh: 'B 列标题', en: 'B column title' }, default: 'B' },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: 'A 值颜色', en: 'A value color' }, default: THEME.accent },
      compareColor: { type: 'color', title: { zh: 'B 值颜色', en: 'B value color' }, default: '#8dbdff' },
      fontSize: { type: 'number', title: { zh: '字号', en: 'Font size' }, default: 12, min: 10, max: 18 },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击对比项', en: 'Item click' }, payload: '{ label, value, detail }' },
    { type: 'selection', label: { zh: '选中对比项', en: 'Item selection' }, payload: '{ label, value, detail, delta }' },
  ],
  sample: () => ({
    rows: [
      { 部门: '研发一部', 当期: 86, 上期: 74 },
      { 部门: '研发二部', 当期: 78, 上期: 81 },
      { 部门: '数据平台部', 当期: 92, 上期: 85 },
      { 部门: '质量保障部', 当期: 64, 上期: 61 },
      { 部门: '产品设计部', 当期: 71, 上期: 69 },
    ],
    mapping: { label: '部门', value: '当期', detail: '上期' },
  }),
  prepare: prepareComparePanel,
  render: ({ data, config, style, emit }) => {
    const showDelta = config['showDelta'] !== false
    const orientation = config['orientation'] === 'vertical' ? 'vertical' : 'horizontal'
    const winnerHighlight = config['winnerHighlight'] !== false
    const titleA = typeof config['titleA'] === 'string' && config['titleA'] !== '' ? (config['titleA'] as string) : 'A'
    const titleB = typeof config['titleB'] === 'string' && config['titleB'] !== '' ? (config['titleB'] as string) : 'B'
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const compareColor = typeof style['compareColor'] === 'string' ? (style['compareColor'] as string) : '#8dbdff'
    const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 12
    if (data.items.length === 0) return emptyState()
    const valueStyle = (winner: 'a' | 'b' | 'tie', side: 'a' | 'b') => {
      const isWinner = winnerHighlight && winner === side
      return {
        color: isWinner ? THEME.ok : winner === 'tie' || !winnerHighlight ? THEME.text : THEME.textDim,
        fontWeight: isWinner ? 600 : 400,
      }
    }
    const winnerOf = (item: CompareItem): 'a' | 'b' | 'tie' => {
      if (!Number.isFinite(item.a) || !Number.isFinite(item.b) || item.a === item.b) return 'tie'
      return item.a > item.b ? 'a' : 'b'
    }
    const deltaNode = (item: CompareItem) => {
      if (!showDelta || !Number.isFinite(item.delta)) return null
      const up = item.delta > 0
      return (
        <span style={{ flex: 'none', minWidth: 52, textAlign: 'right', fontSize: fontSize - 1, color: item.delta === 0 ? THEME.textDim : up ? THEME.ok : THEME.danger }}>
          {item.delta === 0 ? '－' : `${up ? '▲' : '▼'} ${numberText(Math.abs(item.delta))}`}
        </span>
      )
    }
    return (
      <div style={{ width: '100%', height: '100%', overflowY: 'auto', boxSizing: 'border-box', padding: '10px 12px' }}>
        {orientation === 'horizontal' && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', padding: '0 0 4px', borderBottom: `1px solid ${THEME.grid}`, marginBottom: 6 }}>
            <span style={{ flex: 1, minWidth: 0, color: THEME.textDim, fontSize: fontSize - 1 }}>对比项</span>
            <span style={{ flex: 'none', width: 64, textAlign: 'right', color: accent, fontSize: fontSize - 1, fontWeight: 600 }}>{titleA}</span>
            <span style={{ flex: '0 1 80px', minWidth: 24 }} />
            <span style={{ flex: 'none', width: 64, textAlign: 'right', color: compareColor, fontSize: fontSize - 1, fontWeight: 600 }}>{titleB}</span>
            {showDelta && <span style={{ flex: 'none', width: 52, textAlign: 'right', color: THEME.textDim, fontSize: fontSize - 1 }}>Δ</span>}
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: orientation === 'vertical' ? 8 : 6 }}>
          {data.items.map(item => {
            const winner = winnerOf(item)
            return orientation === 'horizontal' ? (
              <div
                key={item.key}
                style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}
                onClick={() => {
                  emit('click', { label: item.label, value: item.a, detail: item.b })
                  emit('selection', { label: item.label, value: item.a, detail: item.b, delta: item.delta })
                }}
              >
                <span title={item.label} style={{ flex: 1, minWidth: 0, color: THEME.title, fontSize, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {item.label}
                </span>
                <span style={{ flex: 'none', width: 64, textAlign: 'right', fontSize: fontSize + 1, fontVariantNumeric: 'tabular-nums', ...valueStyle(winner, 'a') }}>
                  {numberText(item.a)}
                </span>
                <span style={{ flex: '0 1 80px', minWidth: 24, display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <span style={{ height: 4, borderRadius: 2, background: THEME.grid, overflow: 'hidden' }}>
                    <span style={{ display: 'block', width: barWidth(item.a, item.max), height: '100%', borderRadius: 2, background: accent, opacity: winnerHighlight && winner === 'b' ? 0.45 : 0.9 }} />
                  </span>
                  <span style={{ height: 4, borderRadius: 2, background: THEME.grid, overflow: 'hidden' }}>
                    <span style={{ display: 'block', width: barWidth(item.b, item.max), height: '100%', borderRadius: 2, background: compareColor, opacity: winnerHighlight && winner === 'a' ? 0.45 : 0.9 }} />
                  </span>
                </span>
                <span style={{ flex: 'none', width: 64, textAlign: 'right', fontSize: fontSize + 1, fontVariantNumeric: 'tabular-nums', ...valueStyle(winner, 'b') }}>
                  {numberText(item.b)}
                </span>
                {deltaNode(item)}
              </div>
            ) : (
              <div
                key={item.key}
                style={{ border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 5, cursor: 'pointer' }}
                onClick={() => {
                  emit('click', { label: item.label, value: item.a, detail: item.b })
                  emit('selection', { label: item.label, value: item.a, detail: item.b, delta: item.delta })
                }}
              >
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                  <span title={item.label} style={{ flex: 1, minWidth: 0, color: THEME.title, fontSize, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.label}
                  </span>
                  {deltaNode(item)}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ flex: 'none', width: 20, color: accent, fontSize: fontSize - 1, fontWeight: 600 }}>{titleA}</span>
                  <span style={{ flex: 1, height: 5, borderRadius: 3, background: THEME.grid, overflow: 'hidden' }}>
                    <span style={{ display: 'block', width: barWidth(item.a, item.max), height: '100%', borderRadius: 3, background: accent, opacity: winnerHighlight && winner === 'b' ? 0.45 : 0.9 }} />
                  </span>
                  <span style={{ flex: 'none', width: 48, textAlign: 'right', fontSize, fontVariantNumeric: 'tabular-nums', ...valueStyle(winner, 'a') }}>{numberText(item.a)}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ flex: 'none', width: 20, color: compareColor, fontSize: fontSize - 1, fontWeight: 600 }}>{titleB}</span>
                  <span style={{ flex: 1, height: 5, borderRadius: 3, background: THEME.grid, overflow: 'hidden' }}>
                    <span style={{ display: 'block', width: barWidth(item.b, item.max), height: '100%', borderRadius: 3, background: compareColor, opacity: winnerHighlight && winner === 'a' ? 0.45 : 0.9 }} />
                  </span>
                  <span style={{ flex: 'none', width: 48, textAlign: 'right', fontSize, fontVariantNumeric: 'tabular-nums', ...valueStyle(winner, 'b') }}>{numberText(item.b)}</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    )
  },
})
