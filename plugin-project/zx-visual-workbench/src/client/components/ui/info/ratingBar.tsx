import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'

interface RatingItem {
  label: string
  value: number
}

interface RatingData {
  items: RatingItem[]
}

function prepareRating(bound: BoundData, config: Record<string, unknown>): RatingData {
  const valueField = bound.mapping.value
  const labelField = bound.mapping.label
  const max = Math.max(1, typeof config['max'] === 'number' ? config['max'] : 5)
  const items: RatingItem[] = bound.rows.map(row => {
    const raw = valueField === undefined ? 0 : Number(row[valueField])
    const value = Number.isFinite(raw) ? Math.max(0, Math.min(max, raw)) : 0
    return { label: labelField === undefined ? '' : stringify(row[labelField]), value }
  })
  return { items }
}

const STAR_PATH = 'M12 3.2l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z'

/**
 * Fills every step up to `step` in a track and clears the rest; `step: null`
 * restores the base fractions recorded in `data-frac`. Mutating the track DOM
 * keeps click feedback real without component state (react value imports are
 * disallowed by the component spec).
 */
function applyTrackState(track: HTMLElement | null, step: number | null): void {
  if (track === null) return
  for (const cell of Array.from(track.querySelectorAll<HTMLElement>('.zx-rating-cell'))) {
    const cellStep = Number(cell.dataset['step'] ?? 0)
    const base = Number(cell.dataset['frac'] ?? 0)
    const fill = cell.querySelector<HTMLElement>('.zx-rating-fill')
    if (fill === null) continue
    const width = step === null ? base : (cellStep <= step ? 1 : 0)
    fill.style.width = `${width * 100}%`
    fill.style.opacity = '1'
  }
}

function trackOf(cell: HTMLElement): HTMLElement | null {
  return cell.parentElement
}

export const ratingBar = defineComponent<RatingData>({
  id: 'ui.rating-bar',
  kind: 'ui',
  source: 'self',
  name: { zh: '评分条', en: 'Rating bar' },
  description: {
    zh: '星级/分段评分：支持半星、悬停预览、点击评分（update 事件并即时点亮）与只读展示，适合绩效评分与满意度打分。',
    en: 'Star/block rating with half steps, hover preview, click-to-rate with instant fill and update events, plus read-only display.',
  },
  keywords: ['rating', 'star', 'score', '评分', '星级', '满意度'],
  version: '1.0.0',
  variants: [
    { zh: '星级', en: 'Stars' },
    { zh: '分段块', en: 'Blocks' },
    { zh: '半星', en: 'Half step' },
    { zh: '悬停预览', en: 'Hover preview' },
  ],
  fields: [
    { key: 'value', label: { zh: '评分字段', en: 'Rating field' }, role: 'value', required: true },
    { key: 'label', label: { zh: '评分项名称字段', en: 'Item label field' }, role: 'label', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      mode: {
        type: 'enum',
        title: { zh: '模式', en: 'Mode' },
        default: 'stars',
        options: [
          { value: 'stars', label: { zh: '星级', en: 'Stars' } },
          { value: 'blocks', label: { zh: '分段块', en: 'Blocks' } },
        ],
      },
      max: { type: 'number', title: { zh: '满分', en: 'Max' }, default: 5, min: 1, max: 10, step: 1 },
      half: { type: 'boolean', title: { zh: '允许半星', en: 'Half step' }, default: true },
      readonly: { type: 'boolean', title: { zh: '只读', en: 'Read only' }, default: false },
      showValue: { type: 'boolean', title: { zh: '显示分值', en: 'Show value' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '填充颜色', en: 'Fill color' }, default: '#ff9d00' },
      emptyColor: { type: 'color', title: { zh: '未填充颜色', en: 'Empty color' }, default: THEME.grid },
      valueColor: { type: 'color', title: { zh: '分值颜色', en: 'Value color' }, default: THEME.text },
    },
  },
  events: [
    { type: 'update', label: { zh: '点击评分', en: 'Rate' }, payload: '{ value, label }' },
    { type: 'click', label: { zh: '点击刻度', en: 'Step click' }, payload: '{ value, label }' },
    { type: 'selection', label: { zh: '选中分值', en: 'Step selection' }, payload: '{ value, label }' },
    { type: 'hover', label: { zh: '悬停预览', en: 'Hover preview' }, payload: '{ value, label }' },
  ],
  sample: () => ({
    rows: [
      { item: '培训满意度', score: 4.2 },
      { item: '导师带教评分', score: 4.8 },
      { item: '工作环境评分', score: 3.9 },
    ],
    mapping: { label: 'item', value: 'score' },
  }),
  prepare: prepareRating,
  render: ({ data, config, style, emit }) => {
    const mode = config['mode'] === 'blocks' ? 'blocks' : 'stars'
    const max = Math.max(1, typeof config['max'] === 'number' ? Math.round(config['max']) : 5)
    const half = config['half'] !== false
    const readonly = config['readonly'] === true
    const showValue = config['showValue'] !== false
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : '#ff9d00'
    const emptyColor = typeof style['emptyColor'] === 'string' ? (style['emptyColor'] as string) : THEME.grid
    const valueColor = typeof style['valueColor'] === 'string' ? (style['valueColor'] as string) : THEME.text
    const cell = mode === 'stars' ? 20 : 22
    const cellH = mode === 'stars' ? 20 : 10
    if (data.items.length === 0) {
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
          暂无数据
        </div>
      )
    }
    const shape = (filled: boolean, color: string): ReactElement => (
      mode === 'stars' ? (
        <svg width={cell} height={cellH} viewBox="0 0 24 24" style={{ display: 'block', flex: 'none' }}>
          <path d={STAR_PATH} fill={color} />
        </svg>
      ) : (
        <div
          style={{
            width: cell * 0.82, height: cellH, borderRadius: 3,
            background: filled ? color : 'transparent',
            border: filled ? 'none' : `1px solid ${color}`, boxSizing: 'border-box', flex: 'none',
          }}
        />
      )
    )
    return (
      <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', overflow: 'auto', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8, padding: '8px 10px' }}>
        {data.items.map((item, row) => {
          const steps = Array.from({ length: max }, (_, index) => max - index)
          return (
            <div key={`${item.label}-${row}`} style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              {item.label !== '' && (
                <span style={{ color: THEME.text, fontSize: 12, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '0 1 96px', maxWidth: 96 }}>
                  {item.label}
                </span>
              )}
              <div
                style={{ display: 'flex', flexDirection: 'row-reverse', width: 'fit-content', gap: mode === 'stars' ? 2 : 3 }}
                onMouseLeave={event => {
                  if (readonly) return
                  const locked = event.currentTarget.dataset['locked']
                  applyTrackState(event.currentTarget, locked === undefined ? null : Number(locked))
                }}
              >
                {steps.map(step => {
                  const rawFraction = Math.max(0, Math.min(1, item.value - (step - 1)))
                  const fraction = half ? Math.round(rawFraction * 2) / 2 : (rawFraction >= 1 ? 1 : 0)
                  return (
                    <div
                      key={step}
                      className="zx-rating-cell"
                      data-step={step}
                      data-frac={fraction}
                      title={readonly ? undefined : `${item.label} ${step}/${max}`}
                      style={{
                        position: 'relative', width: mode === 'stars' ? cell : cell * 0.82, height: cellH,
                        cursor: readonly ? 'default' : 'pointer', flex: 'none',
                      }}
                      onMouseEnter={event => {
                        if (readonly) return
                        emit('hover', { value: step, label: item.label })
                        applyTrackState(trackOf(event.currentTarget), step)
                      }}
                      onClick={event => {
                        if (readonly) return
                        const track = trackOf(event.currentTarget)
                        if (track !== null) track.dataset['locked'] = String(step)
                        applyTrackState(track, step)
                        emit('update', { value: step, label: item.label })
                        emit('click', { value: step, label: item.label })
                        emit('selection', { value: step, label: item.label })
                      }}
                    >
                      {shape(false, emptyColor)}
                      <div
                        className="zx-rating-fill"
                        style={{
                          position: 'absolute', top: 0, left: 0, height: '100%',
                          width: `${fraction * 100}%`, overflow: 'hidden',
                        }}
                      >
                        {shape(true, accent)}
                      </div>
                    </div>
                  )
                })}
              </div>
              {showValue && (
                <span style={{ color: valueColor, fontSize: 12, flex: 'none' }}>
                  {item.value.toFixed(1)}<span style={{ color: THEME.textDim }}> / {max}</span>
                </span>
              )}
            </div>
          )
        })}
      </div>
    )
  },
})
