/**
 * Rank list (`ui.rank-list`).
 *
 * Ranked rows with numbered badges (gold/silver/bronze for the top three), a
 * proportional bar, the ranked value, and an up/down change arrow derived from
 * the mapped change field. Ranking is computed in `prepare` and deterministic.
 */

import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt } from '../../../registry/toolkit'
import { cellText, numberText } from './table'

interface RankEntry {
  rank: number
  key: string
  label: string
  value: number
  /** Signed change versus the previous period; undefined when the field is absent or non-numeric. */
  change?: number
  /** Share of the top value, clamped to [0, 1]; used as the bar width. */
  share: number
}

export interface RankListData {
  entries: RankEntry[]
  /** Row count before the `topN` limit is applied. */
  total: number
}

const MEDAL_COLORS = ['#ff9d00', '#cecfd3', '#d08a4e']

function prepareRankList(bound: BoundData, config: Record<string, unknown>): RankListData {
  const keys = Object.keys(bound.rows[0] ?? {})
  const labelField = bound.mapping.label ?? keys[0]
  const valueField = bound.mapping.value ?? keys[1]
  const changeField = bound.mapping.detail
  const topN = typeof config['topN'] === 'number' && config['topN'] > 0 ? Math.trunc(config['topN']) : 10
  const ranked = bound.rows.map((row, index) => {
    const rawChange = changeField === undefined ? undefined : row[changeField]
    const change = Number(rawChange)
    return {
      index,
      key: `${index}:${cellText(labelField === undefined ? '' : row[labelField])}`,
      label: cellText(labelField === undefined ? '' : row[labelField]),
      value: Number(valueField === undefined ? 0 : row[valueField]) || 0,
      change: rawChange === undefined || rawChange === null || rawChange === '' || !Number.isFinite(change) ? undefined : change,
    }
  })
  ranked.sort((left, right) => (right.value - left.value) || (left.index - right.index))
  const max = ranked.reduce((acc, entry) => Math.max(acc, entry.value), 0) || 1
  return {
    total: ranked.length,
    entries: ranked.slice(0, topN).map((entry, index) => ({
      rank: index + 1,
      key: entry.key,
      label: entry.label,
      value: entry.value,
      change: entry.change,
      share: Math.max(0, Math.min(1, entry.value / max)),
    })),
  }
}

function emptyState() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', minHeight: 60, color: THEME.textDim, fontSize: 12 }}>
      暂无数据
    </div>
  )
}

export const rankList = defineComponent<RankListData>({
  id: 'ui.rank-list',
  kind: 'ui',
  source: 'self',
  name: { zh: '排名列表', en: 'Rank list' },
  description: {
    zh: '排名列表：名次徽章（前三名金银铜配色）、条形占比、数值与升降箭头，支持条形与变化量显隐配置，点击选中。',
    en: 'Rank list with medal badges for the top three, proportional bars, values and change arrows, clickable selection.',
  },
  keywords: ['rank', 'leaderboard', 'top', '排名', '排行榜'],
  version: '1.0.0',
  variants: [
    { zh: '带占比条', en: 'With share bar' },
    { zh: '带升降变化', en: 'With change arrows' },
  ],
  fields: [
    { key: 'label', label: { zh: '名称字段', en: 'Name field' }, role: 'label', required: true },
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true },
    { key: 'detail', label: { zh: '变化量字段', en: 'Change field' }, role: 'detail', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      topN: { type: 'number', title: { zh: '显示条数', en: 'Top N' }, default: 10, min: 1, max: 100 },
      showBar: { type: 'boolean', title: { zh: '显示占比条', en: 'Show bar' }, default: true },
      showChange: { type: 'boolean', title: { zh: '显示升降箭头', en: 'Show change' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '条形配色', en: 'Bar palette' }, default: [] },
      fontSize: { type: 'number', title: { zh: '字号', en: 'Font size' }, default: 12, min: 10, max: 18 },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击条目', en: 'Item click' }, payload: '{ label, value, rank }' },
    { type: 'selection', label: { zh: '选中条目', en: 'Item selection' }, payload: '{ label, value, rank }' },
  ],
  sample: () => ({
    rows: [
      { 成员: '周子航', 数值: 96.4, 变化: 3.2 },
      { 成员: '李娜', 数值: 94.1, 变化: 1.8 },
      { 成员: '赵敏', 数值: 92.7, 变化: -0.6 },
      { 成员: '陈皓', 数值: 90.3, 变化: 2.4 },
      { 成员: '王思远', 数值: 88.5, 变化: -1.2 },
      { 成员: '孙悦', 数值: 86.9, 变化: 0 },
      { 成员: '吴桐', 数值: 85.2, 变化: 4.1 },
      { 成员: '郑洋', 数值: 83.6, 变化: -2.3 },
    ],
    mapping: { label: '成员', value: '数值', detail: '变化' },
  }),
  prepare: prepareRankList,
  render: ({ data, config, style, emit }) => {
    const showBar = config['showBar'] !== false
    const showChange = config['showChange'] !== false
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 12
    if (data.entries.length === 0) return emptyState()
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%', height: '100%', overflowY: 'auto', boxSizing: 'border-box', padding: '10px 12px' }}>
        {data.entries.map(entry => {
          const medal = entry.rank <= 3 ? MEDAL_COLORS[entry.rank - 1] : undefined
          const barColor = medal ?? accent
          return (
            <div
              key={entry.key}
              style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
              onClick={() => {
                emit('click', { label: entry.label, value: entry.value, rank: entry.rank })
                emit('selection', { label: entry.label, value: entry.value, rank: entry.rank })
              }}
            >
              <span
                style={{
                  flex: 'none', width: 20, height: 20, borderRadius: 6, fontSize: 11, fontWeight: 600,
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  color: medal ?? THEME.textDim,
                  background: medal === undefined ? 'transparent' : `${medal}22`,
                  border: `1px solid ${medal ?? THEME.cardBorder}`,
                }}
              >
                {entry.rank}
              </span>
              <span title={entry.label} style={{ flex: '0 0 auto', maxWidth: '34%', color: THEME.title, fontSize, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {entry.label}
              </span>
              {showBar && (
                <span style={{ flex: 1, minWidth: 24, height: 6, borderRadius: 3, background: THEME.grid, overflow: 'hidden' }}>
                  <span style={{ display: 'block', width: `${entry.share * 100}%`, height: '100%', borderRadius: 3, background: barColor, opacity: 0.85 }} />
                </span>
              )}
              <span style={{ flex: 'none', color: THEME.title, fontSize, fontVariantNumeric: 'tabular-nums' }}>
                {numberText(entry.value)}
              </span>
              {showChange && (
                <span
                  style={{
                    flex: 'none', minWidth: 44, textAlign: 'right', fontSize: fontSize - 1,
                    color: entry.change === undefined || entry.change === 0
                      ? THEME.textDim
                      : entry.change > 0 ? THEME.ok : THEME.danger,
                  }}
                >
                  {entry.change === undefined || entry.change === 0
                    ? '－'
                    : `${entry.change > 0 ? '▲' : '▼'} ${numberText(Math.abs(entry.change))}`}
                </span>
              )}
            </div>
          )
        })}
        {data.total > data.entries.length && (
          <div style={{ color: THEME.textDim, fontSize: 11 }}>仅显示前 {data.entries.length} 名，共 {data.total} 条</div>
        )}
      </div>
    )
  },
})
