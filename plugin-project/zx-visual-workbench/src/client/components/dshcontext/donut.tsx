/**
 * dsh-context donut chart, ported from the zx-context implementation
 * (dsh-context/src/client/components/donut.tsx + sliceList.tsx): SVG ring in a
 * 42 viewBox with 0.5% segment gaps, center total with unit, and a two-line
 * legend (color dot + name + right-aligned percent, absolute value on the
 * second line) linked to arc hover.
 */

import { useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../registry/types'
import type { BoundData } from '../../../shared/transforms'
import { FONT_STACK, THEME, colorAt, formatNumber } from '../../registry/toolkit'
import { hasActiveFilter, matchesFilter } from '../charts/hierarchy/common'

const SEG_GAP = 0.5
const RING_R = 15.9155
const RING_W = 4

interface DonutSlice {
  key: string
  label: string
  value: number
  pct: number
}

interface DonutData {
  slices: DonutSlice[]
  total: number
}

interface DonutArc {
  key: string
  index: number
  len: number
  offset: number
}

function prepareDonut(bound: BoundData, _config: Record<string, unknown>): DonutData {
  const categoryField = bound.mapping.category
  const valueField = bound.mapping.value
  const totals = new Map<string, number>()
  const order: string[] = []
  for (const entry of bound.rows) {
    const label = categoryField === undefined ? '' : String(entry[categoryField] ?? '')
    const measured = valueField === undefined ? 0 : Number(entry[valueField])
    const value = Number.isFinite(measured) ? measured : 0
    if (!totals.has(label)) order.push(label)
    totals.set(label, (totals.get(label) ?? 0) + value)
  }
  const total = order.reduce((acc, label) => acc + (totals.get(label) ?? 0), 0)
  const slices = order.map(label => {
    const value = totals.get(label) ?? 0
    return { key: label, label, value, pct: total > 0 ? (value / total) * 100 : 0 }
  })
  return { slices, total }
}

/** Dash geometry of the zx-context donut: share lengths, start at 12 o'clock, 0.5% gaps. */
function arcGeometry(slices: DonutSlice[]): DonutArc[] {
  const total = slices.reduce((acc, slice) => acc + (slice.value > 0 ? slice.value : 0), 0)
  const arcs: DonutArc[] = []
  let acc = 0
  if (total > 0) {
    slices.forEach((slice, index) => {
      if (!(slice.value > 0)) return
      const pct = (slice.value / total) * 100
      arcs.push({ key: slice.key, index, len: pct, offset: 100 - acc + 25 })
      acc += pct
    })
  }
  if (arcs.length > 1) {
    for (const arc of arcs) {
      const cut = Math.min(SEG_GAP / 2, arc.len / 4)
      arc.len -= cut * 2
      arc.offset -= cut
    }
  }
  return arcs
}

function percentText(pct: number): string {
  if (pct > 0 && pct < 1) return '<1%'
  return `${Math.round(pct)}%`
}

export const dshContextDonut = defineComponent<DonutData>({
  id: 'dsh-context.donut',
  kind: 'chart',
  source: 'dsh-context',
  name: { zh: '环形图', en: 'Donut chart' },
  description: {
    zh: '环形分段图：42 视窗径向环、段间 0.5% 间隙、圆心显示合计与单位，右侧两行图例（色点、名称、右对齐百分比与绝对量），弧段与图例图例与弧段交互高亮。移植自 dsh-context/zx-context。',
    en: 'Donut with 42-viewBox ring, 0.5% segment gaps, center total with unit, and a two-line legend (dot, name, right-aligned percent, absolute value) linked to arc hover. Ported from dsh-context/zx-context.',
  },
  keywords: ['dsh-context', 'donut', 'ring', 'pie', 'proportion', '环形', '占比', '图例'],
  version: '1.0.0',
  variants: [
    { zh: '环形图 + 两行图例', en: 'Ring with two-line legend' },
    { zh: '纯环形（隐藏图例）', en: 'Ring only' },
  ],
  fields: [
    { key: 'category', label: { zh: '分类字段', en: 'Category field' }, role: 'category', required: true },
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showLegend: { type: 'boolean', title: { zh: '显示图例', en: 'Show legend' }, default: true },
      showLabels: { type: 'boolean', title: { zh: '显示图例数值', en: 'Show legend values' }, default: true },
      interactive: { type: 'boolean', title: { zh: '图例与弧段交互', en: 'Legend and arc interaction' }, default: true },
      unit: {
        type: 'string',
        title: { zh: '单位', en: 'Unit' },
        default: '人',
        placeholder: { zh: '圆心合计的单位', en: 'Unit shown under the center total' },
      },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '分段配色', en: 'Segment palette' }, default: [] },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击弧段或图例', en: 'Arc or legend click' }, payload: '{ category, value, percent }' },
    { type: 'selection', label: { zh: '选中分类', en: 'Category selection' }, payload: '{ category }' },
    { type: 'hover', label: { zh: '悬停弧段或图例', en: 'Arc or legend hover' }, payload: '{ category, value, percent }' },
  ],
  sample: () => ({
    rows: [
      { kind: '正式员工', count: 486 },
      { kind: '劳务派遣', count: 92 },
      { kind: '实习/管培', count: 54 },
      { kind: '项目外包', count: 38 },
      { kind: '返聘顾问', count: 12 },
    ],
    mapping: { category: 'kind', value: 'count' },
  }),
  prepare: prepareDonut,
  render: ({ data, config, style, width, height, thumbnail, emit, filter, selection, clearFilter }) => {
    const [hoverKey, setHoverKey] = useState<string | null>(null)
    const [focusKey, setFocusKey] = useState<string | null>(null)
    const [localSelection, setLocalSelection] = useState<string | null>(null)
    const interactive = config['interactive'] !== false
    const showLegend = config['showLegend'] !== false
    const showLabels = config['showLabels'] !== false
    const unit = typeof config['unit'] === 'string' ? config['unit'] : '人'
    const selected = selection === undefined ? localSelection : selection
    const routed = hasActiveFilter(filter)
    const highlight = hoverKey ?? focusKey ?? selected
    const slicePayload = (slice: DonutSlice): Record<string, unknown> => ({
      category: slice.label, value: slice.value, percent: slice.pct,
    })
    const notifyHover = (key: string | null): void => {
      const slice = data.slices.find(item => item.key === key)
      emit('hover', slice === undefined ? { category: null } : slicePayload(slice))
    }
    const pick = (slice: DonutSlice | null): void => {
      const next = slice !== null && selected !== slice.key ? slice : null
      setLocalSelection(next?.key ?? null)
      emit('click', next !== null ? slicePayload(next) : { ...(slice === null ? { category: null } : slicePayload(slice)), selected: false })
      emit('selection', { category: next?.label ?? null })
    }
    const clear = (): void => {
      if (selected !== null) pick(null)
      if (routed) clearFilter()
    }
    const move = (key: string | null): void => {
      setHoverKey(key)
      notifyHover(key ?? focusKey)
    }
    const focus = (key: string | null): void => {
      setFocusKey(key)
      notifyHover(hoverKey ?? key)
    }
    const handlers = (slice: DonutSlice) => interactive ? {
      onMouseEnter: () => move(slice.key), onMouseLeave: () => move(null),
      onFocus: () => focus(slice.key), onBlur: () => focus(null),
      onClick: () => pick(slice),
    } : {}

    if (data.slices.length === 0 || data.total <= 0) {
      return (
        <div style={{ width, height, display: 'grid', placeItems: 'center', color: THEME.textDim, fontSize: 12, fontFamily: FONT_STACK }}>
          暂无数据
        </div>
      )
    }

    const stacked = showLegend && width < 205
    const size = Math.max(1, Math.min(thumbnail ? 140 : 96, width, height))
    const opacity = (slice: DonutSlice): number => {
      if (highlight !== null) return highlight === slice.key ? 1 : 0.35
      return !routed || matchesFilter(filter, [slice.label]) ? 1 : 0.35
    }

    return (
      <div
        style={{ width, height, display: 'flex', flexDirection: stacked ? 'column' : 'row', alignItems: stacked || thumbnail ? 'center' : 'start', gap: 8, overflow: stacked ? 'auto' : 'hidden', fontFamily: FONT_STACK }}
        onKeyDown={event => {
          if (interactive && event.key === 'Escape' && (selected !== null || routed)) {
            event.stopPropagation()
            clear()
          }
        }}
      >
        <div style={{ width: size, flex: 'none', marginInline: showLegend ? undefined : 'auto' }}>
          <div style={{ position: 'relative', width: size, height: size }}>
            <svg viewBox="0 0 42 42" width={size} height={size} style={{ display: 'block' }} aria-hidden={showLegend || !interactive ? true : undefined}>
              {arcGeometry(data.slices).map(arc => {
                const slice = data.slices[arc.index]
                if (slice === undefined) return null
                const operableArc = interactive && !showLegend
                return (
                  <circle
                    key={arc.key}
                    className="zx-donut-mark"
                    data-category={slice.label}
                    cx="21" cy="21" r={RING_R} fill="none"
                    stroke={colorAt(arc.index, style)} strokeWidth={RING_W}
                    strokeDasharray={`${arc.len} ${100 - arc.len}`} strokeDashoffset={arc.offset}
                    opacity={opacity(slice)} pointerEvents="stroke"
                    role={operableArc ? 'button' : undefined}
                    tabIndex={operableArc ? 0 : undefined}
                    aria-label={operableArc ? `${slice.label} ${percentText(slice.pct)}` : undefined}
                    aria-pressed={operableArc ? selected === slice.key : undefined}
                    style={{ cursor: interactive ? 'pointer' : undefined }}
                    {...handlers(slice)}
                    onKeyDown={operableArc ? event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        pick(slice)
                      }
                    } : undefined}
                  >
                    <title>{`${slice.label} · ${formatNumber(slice.value)}${unit} · ${percentText(slice.pct)}`}</title>
                  </circle>
                )
              })}
            </svg>
            {!thumbnail && <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', textAlign: 'center', paddingInline: size * 0.19 }}>
              <span title={`${data.total}${unit}`} style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', color: THEME.title, fontSize: 13, fontWeight: 500, lineHeight: 1.15 }}>
                {formatNumber(data.total)}
              </span>
              {unit !== '' && <span style={{ color: THEME.textDim, fontSize: 10, maxWidth: '100%', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{unit}</span>}
            </div>}
          </div>
          {interactive && (selected !== null || routed) && (
            <button type="button" className="zx-compact-control" onClick={clear} style={{ display: 'block', marginInline: 'auto' }}>清除筛选</button>
          )}
        </div>
        {showLegend && (
          <div style={{ flex: stacked ? 'none' : 1, width: stacked ? '100%' : undefined, minWidth: 0, maxHeight: stacked ? undefined : height, overflowY: stacked ? undefined : 'auto', display: 'grid', gap: 1 }}>
            {data.slices.map((slice, index) => {
              const rowStyle = {
                width: '100%', boxSizing: 'border-box' as const, display: 'block', padding: '3px 6px',
                border: 0, borderRadius: 4, font: 'inherit', textAlign: 'start' as const, color: THEME.text,
                background: highlight === slice.key ? THEME.tile : 'transparent', opacity: opacity(slice) === 1 ? 1 : 0.7,
              }
              const content = <>
                <span style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                  <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: colorAt(index, style), flex: 'none', alignSelf: 'center' }} />
                  <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', color: THEME.title, fontSize: 12 }}>{slice.label}</span>
                  {showLabels && <span style={{ color: THEME.title, fontSize: 12 }}>{percentText(slice.pct)}</span>}
                </span>
                {showLabels && <span style={{ display: 'block', marginLeft: 14, color: THEME.textDim, fontSize: 11 }}>{formatNumber(slice.value)}{unit}</span>}
              </>
              const title = `${slice.label} ${formatNumber(slice.value)}${unit} ${percentText(slice.pct)}`
              return interactive ? (
                <button key={slice.key} type="button" className="zx-donut-row" aria-pressed={selected === slice.key} title={title} style={{ ...rowStyle, cursor: 'pointer' }} {...handlers(slice)}>
                  {content}
                </button>
              ) : <div key={slice.key} title={title} style={rowStyle}>{content}</div>
            })}
          </div>
        )}
      </div>
    )
  },
})
