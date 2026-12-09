import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME, formatNumber } from '../../../registry/toolkit'
import { radarChart } from '../../charts/basic/radar'
import { ratingBar } from '../../ui/info/ratingBar'

type RadarView = ReturnType<typeof radarChart.prepare>
type RatingView = ReturnType<typeof ratingBar.prepare>

interface AbilityRow {
  name: string
  score: number
  target: number
}

interface EmployeeAbilityData {
  radar: RadarView
  ratings: RatingView
  rows: AbilityRow[]
  average: number
  scale: number
}

function prepareEmployeeAbility(bound: BoundData, _config: Record<string, unknown>): EmployeeAbilityData {
  const nameField = bound.mapping.category
  const scoreField = bound.mapping.value
  const targetField = bound.mapping.detail
  const rows: AbilityRow[] = []
  for (const row of bound.rows) {
    const name = nameField === undefined ? '' : stringify(row[nameField])
    if (name === '') continue
    const score = scoreField === undefined ? 0 : Number(row[scoreField]) || 0
    const target = targetField === undefined ? 0 : Number(row[targetField]) || 0
    rows.push({ name, score, target })
  }
  const scale = Math.max(1, ...rows.map(row => Math.max(row.score, row.target)))
  return {
    radar: {
      axes: rows.map(row => row.name),
      groups: [
        { name: '当前得分', values: rows.map(row => row.score) },
        { name: '目标值', values: rows.map(row => row.target) },
      ],
      max: scale,
    },
    // 0-100 scores map onto the rating bar's 5-point scale, rounded to half steps.
    ratings: { items: rows.map(row => ({ label: row.name, value: Math.round((row.score / 20) * 2) / 2 })) },
    rows,
    average: rows.length === 0 ? 0 : rows.reduce((sum, row) => sum + row.score, 0) / rows.length,
    scale,
  }
}

export const employeeAbility = defineComponent<EmployeeAbilityData>({
  id: 'widget.employee-ability',
  kind: 'widget',
  source: 'self',
  name: { zh: '能力评价控件', en: 'Employee ability widget' },
  description: {
    zh: '员工能力评价：能力雷达（得分 vs 目标）、分项星级评分与得分/目标数值对比行，点击能力项可筛选联动。',
    en: 'Employee ability review: capability radar (score vs target), per-item star ratings and score/target comparison rows with filter linking.',
  },
  keywords: ['employee', 'ability', 'radar', '能力', '评价', '雷达', '评分'],
  version: '1.0.0',
  variants: [{ zh: '雷达+星级', en: 'Radar + stars' }, { zh: '雷达+分段', en: 'Radar + blocks' }],
  fields: [
    { key: 'category', label: { zh: '能力项字段', en: 'Ability item field' }, role: 'category', required: true },
    { key: 'value', label: { zh: '得分字段（0-100）', en: 'Score field (0-100)' }, role: 'value', required: true },
    { key: 'detail', label: { zh: '目标值字段（0-100）', en: 'Target field (0-100)' }, role: 'detail', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showRadar: { type: 'boolean', title: { zh: '显示能力雷达', en: 'Show radar' }, default: true },
      showRatings: { type: 'boolean', title: { zh: '显示分项评分', en: 'Show ratings' }, default: true },
      ratingMode: {
        type: 'enum',
        title: { zh: '评分样式', en: 'Rating style' },
        default: 'stars',
        options: [
          { value: 'stars', label: { zh: '星级', en: 'Stars' } },
          { value: 'blocks', label: { zh: '分段块', en: 'Blocks' } },
        ],
      },
      showAverage: { type: 'boolean', title: { zh: '显示均分', en: 'Show average' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色（当前得分）', en: 'Accent (current score)' }, default: THEME.accent },
      targetColor: { type: 'color', title: { zh: '目标色', en: 'Target color' }, default: '#ff9d00' },
      palette: { type: 'colors', title: { zh: '雷达配色', en: 'Radar palette' }, default: [] },
    },
  },
  events: [
    { type: 'selection', label: { zh: '选中能力项', en: 'Ability selection' }, payload: '{ category, value, target }' },
    { type: 'filter', label: { zh: '能力项筛选', en: 'Ability filter' }, payload: '{ field: "category", value: ability }' },
  ],
  sample: () => ({
    rows: [
      { ability: '专业能力', score: 92, target: 95 },
      { ability: '架构设计', score: 95, target: 92 },
      { ability: '团队管理', score: 88, target: 90 },
      { ability: '沟通协作', score: 85, target: 88 },
      { ability: '创新突破', score: 82, target: 85 },
      { ability: '风险管控', score: 90, target: 88 },
    ],
    mapping: { category: 'ability', value: 'score', detail: 'target' },
  }),
  prepare: prepareEmployeeAbility,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const targetColor = typeof style['targetColor'] === 'string' ? (style['targetColor'] as string) : '#ff9d00'
    const palette = Array.isArray(style['palette']) ? (style['palette'] as string[]) : []
    const showRadar = config['showRadar'] !== false
    const showRatings = config['showRatings'] !== false
    const showAverage = config['showAverage'] !== false
    const active = typeof filter['category'] === 'string' && filter['category'] !== '' ? (filter['category'] as string) : undefined
    if (data.rows.length === 0) {
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
          暂无数据
        </div>
      )
    }
    const radarW = showRadar ? Math.max(180, Math.round(width * 0.46)) : 0
    const radarH = Math.max(180, height - 72)
    return (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', boxSizing: 'border-box', padding: '10px 12px', background: THEME.bg, gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 'none' }}>
          <span style={{ color: THEME.title, fontSize: 14, fontWeight: 600 }}>能力评价</span>
          {showAverage && (
            <span style={{ color: THEME.text, fontSize: 12 }}>
              均分 <b style={{ color: accent, fontSize: 15 }}>{formatNumber(Math.round(data.average * 10) / 10)}</b>
            </span>
          )}
          {active !== undefined && (
            <button
              onClick={() => clearFilter()}
              style={{ marginLeft: 'auto', border: `1px solid ${accent}66`, background: `${accent}1f`, color: accent, borderRadius: 10, fontSize: 11, padding: '2px 10px', cursor: 'pointer' }}
            >
              筛选：{active} ×
            </button>
          )}
        </div>
        <div style={{ display: 'flex', gap: 10, flex: 1, minHeight: 0 }}>
          {showRadar && (
            <div style={{ width: radarW, flex: 'none', border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
              {radarChart.render({
                data: data.radar,
                config: { mode: 'compare', showArea: true, showDots: true, levels: 4 },
                style: { accent, palette },
                width: radarW,
                height: radarH,
                emit,
                filter,
                clearFilter,
              })}
            </div>
          )}
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto' }}>
            {showRatings && (
              <div style={{ border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, flex: 'none' }}>
                <div style={{ padding: '8px 12px 0', color: THEME.textDim, fontSize: 11 }}>分项评分（5 分制）</div>
                {ratingBar.render({
                  data: data.ratings,
                  config: { mode: config['ratingMode'] === 'blocks' ? 'blocks' : 'stars', max: 5, half: true, readonly: true, showValue: true },
                  style: { accent: targetColor, emptyColor: THEME.grid, valueColor: THEME.text },
                  width,
                  height: Math.max(80, data.rows.length * 34),
                  emit,
                  filter,
                  clearFilter,
                })}
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {data.rows.map(row => {
                const diff = row.score - row.target
                const lit = active === undefined || active === row.name
                const scorePct = Math.max(0, Math.min(100, (row.score / data.scale) * 100))
                const targetPct = Math.max(0, Math.min(100, (row.target / data.scale) * 100))
                return (
                  <div
                    key={row.name}
                    onClick={() => {
                      emit('selection', { category: row.name, value: row.score, target: row.target })
                      emit('filter', { field: 'category', value: row.name })
                    }}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', opacity: lit ? 1 : 0.38,
                      border: `1px solid ${active === row.name ? accent : THEME.cardBorder}`, borderRadius: 8,
                      background: active === row.name ? `${accent}14` : THEME.card, padding: '7px 10px',
                    }}
                  >
                    <span style={{ color: THEME.text, fontSize: 12, width: 68, flex: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {row.name}
                    </span>
                    <div style={{ position: 'relative', flex: 1, minWidth: 0, height: 8, background: THEME.grid, borderRadius: 4 }}>
                      <div style={{ position: 'absolute', top: 0, left: 0, height: '100%', width: `${scorePct}%`, background: accent, borderRadius: 4 }} />
                      <div style={{ position: 'absolute', top: -3, left: `calc(${targetPct}% - 1px)`, width: 2, height: 14, background: targetColor, borderRadius: 1 }} />
                    </div>
                    <span style={{ color: THEME.text, fontSize: 11, flex: 'none', fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(row.score)} <span style={{ color: THEME.textDim }}>/ {formatNumber(row.target)}</span>
                    </span>
                    <span
                      style={{
                        color: diff >= 0 ? THEME.ok : THEME.danger, fontSize: 11, flex: 'none', width: 44, textAlign: 'right',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {diff >= 0 ? '+' : ''}{formatNumber(Math.round(diff * 10) / 10)}
                    </span>
                  </div>
                )
              })}
            </div>
            <div style={{ display: 'flex', gap: 14, color: THEME.textDim, fontSize: 11, flex: 'none' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 10, height: 6, borderRadius: 3, background: accent }} />当前得分
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 2, height: 10, background: targetColor }} />目标值
              </span>
            </div>
          </div>
        </div>
      </div>
    )
  },
})
