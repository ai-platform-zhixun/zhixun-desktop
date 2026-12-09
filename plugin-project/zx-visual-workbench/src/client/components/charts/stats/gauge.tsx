/**
 * Gauge chart (`chart.gauge`): ring and semicircle gauges with a three-band
 * success/warn/danger scale, five dashed tick marks along the dial, and a band
 * legend (dot, band name, right-aligned range) linked to band hover in both
 * directions. The band containing the value colors the value arc and the
 * pointer; the pointer rotates with a CSS transition.
 */

import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { FONT_STACK, THEME, arcPath, polar, truncateToWidth } from '../../../registry/toolkit'
import type { LegendItem } from '../hierarchy/common'
import { SvgLegend, fitLegend, formatFull, setHighlight } from '../hierarchy/common'

type GaugeBand = 'success' | 'warn' | 'danger'

/** Legend band names on the rising scale success → warn → danger. */
const BAND_NAMES: Record<GaugeBand, string> = { success: '正常', warn: '预警', danger: '危险' }

interface GaugeData {
  hasValue: boolean
  value: number
  label: string
  /** Normalized position in [0,1] over [min,max]. */
  t: number
  band: GaugeBand
  min: number
  max: number
}

function numConfig(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

/** Band of a value on the rising scale success → warn → danger. */
function bandOf(value: number, warnAt: number, dangerAt: number): GaugeBand {
  if (value >= dangerAt) return 'danger'
  if (value >= warnAt) return 'warn'
  return 'success'
}

function prepareGauge(bound: BoundData, config: Record<string, unknown>): GaugeData {
  const valueField = bound.mapping.value ?? ''
  const labelField = bound.mapping.label ?? ''
  let value = NaN
  let label = ''
  for (const row of bound.rows) {
    const candidate = valueField === '' ? NaN : Number(row[valueField])
    if (!Number.isFinite(candidate)) continue
    value = candidate
    label = labelField === '' ? '' : String(row[labelField] ?? '')
    break
  }
  if (!Number.isFinite(value)) {
    return { hasValue: false, value: 0, label: '', t: 0, band: 'success', min: 0, max: 100 }
  }
  const configuredMin = numConfig(config['min'], 0)
  const configuredMax = numConfig(config['max'], 100)
  const min = Math.min(configuredMin, configuredMax)
  const max = Math.max(configuredMin, configuredMax, min + 1e-9)
  const warnRaw = numConfig(config['warnAt'], 70)
  const dangerRaw = numConfig(config['dangerAt'], 90)
  const warnAt = Math.min(max, Math.max(min, Math.min(warnRaw, dangerRaw)))
  const dangerAt = Math.min(max, Math.max(min, Math.max(warnRaw, dangerRaw)))
  const t = Math.min(1, Math.max(0, (value - min) / (max - min)))
  return { hasValue: true, value, label, t, band: bandOf(value, warnAt, dangerAt), min, max }
}

/** Angle in degrees for a normalized position: `span` degrees from `start`. */
function angleAt(t: number, start: number, span: number): number {
  return start + span * t
}

export const gaugeChart = defineComponent<GaugeData>({
  id: 'chart.gauge',
  kind: 'chart',
  source: 'self',
  name: { zh: '仪表盘', en: 'Gauge' },
  description: {
    zh: '环形/半圆仪表盘，带 success/warn/danger 三段色带、五级刻度虚线与指针，色带图例与色带悬停双向联动，展示单值指标。',
    en: 'Ring and semicircle gauge with success/warn/danger bands, five dashed ticks, an animated pointer, and two-way band legend ↔ band hover linking.',
  },
  keywords: ['gauge', 'ring', 'meter', '仪表盘', '环形', '半圆', '指标', '阈值'],
  version: '1.0.0',
  variants: [
    { zh: '环形仪表盘', en: 'Ring' },
    { zh: '半圆仪表盘', en: 'Semicircle' },
  ],
  fields: [
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true },
    { key: 'label', label: { zh: '标签字段', en: 'Label field' }, role: 'label', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      mode: {
        type: 'enum',
        title: { zh: '模式', en: 'Mode' },
        default: 'ring',
        options: [
          { value: 'ring', label: { zh: '环形', en: 'Ring' } },
          { value: 'semicircle', label: { zh: '半圆', en: 'Semicircle' } },
        ],
      },
      min: { type: 'number', title: { zh: '最小值', en: 'Min' }, default: 0 },
      max: { type: 'number', title: { zh: '最大值', en: 'Max' }, default: 100 },
      showPointer: { type: 'boolean', title: { zh: '显示指针', en: 'Show pointer' }, default: true },
      showValue: { type: 'boolean', title: { zh: '显示数值', en: 'Show value' }, default: true },
      showLegend: { type: 'boolean', title: { zh: '显示图例', en: 'Show legend' }, default: true },
      warnAt: { type: 'number', title: { zh: 'warn 阈值', en: 'Warn threshold' }, default: 70, description: { zh: '数值达到该阈值进入 warn 区间', en: 'Value reaches the warn band at this threshold' } },
      dangerAt: { type: 'number', title: { zh: 'danger 阈值', en: 'Danger threshold' }, default: 90, description: { zh: '数值达到该阈值进入 danger 区间', en: 'Value reaches the danger band at this threshold' } },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      successColor: { type: 'color', title: { zh: 'success 色', en: 'Success color' }, default: THEME.ok },
      warnColor: { type: 'color', title: { zh: 'warn 色', en: 'Warn color' }, default: THEME.warn },
      dangerColor: { type: 'color', title: { zh: 'danger 色', en: 'Danger color' }, default: THEME.danger },
      valueFormat: {
        type: 'enum',
        title: { zh: '数值格式', en: 'Value format' },
        default: 'auto',
        options: [
          { value: 'auto', label: { zh: '自动', en: 'Auto' } },
          { value: 'plain', label: { zh: '原始值', en: 'Plain' } },
        ],
      },
    },
  },
  events: [
    { type: 'hover', label: { zh: '悬停表盘', en: 'Gauge hover' }, payload: '{ value, band }' },
    { type: 'click', label: { zh: '点击表盘', en: 'Gauge click' }, payload: '{ value, band }' },
    { type: 'selection', label: { zh: '选中指标', en: 'Metric selection' }, payload: '{ value, band }' },
  ],
  sample: () => ({
    rows: [
      { metric: '平台资源占用率', usage: 78.4 },
    ],
    mapping: { value: 'usage', label: 'metric' },
  }),
  prepare: prepareGauge,
  render: ({ data, config, style, width, height, emit }) => {
    const mode = config['mode'] === 'semicircle' ? 'semicircle' : 'ring'
    const showPointer = config['showPointer'] !== false
    const showValue = config['showValue'] !== false
    const showLegend = config['showLegend'] !== false
    const format = (value: number): string => style['valueFormat'] === 'plain' ? String(value) : formatFull(value)
    const bandColors: Record<GaugeBand, string> = {
      success: typeof style['successColor'] === 'string' ? (style['successColor'] as string) : THEME.ok,
      warn: typeof style['warnColor'] === 'string' ? (style['warnColor'] as string) : THEME.warn,
      danger: typeof style['dangerColor'] === 'string' ? (style['dangerColor'] as string) : THEME.danger,
    }

    if (!data.hasValue) {
      return (
        <svg width={width} height={height} role="img" style={{ display: 'block', fontFamily: FONT_STACK }}>
          <text x={width / 2} y={height / 2} fill={THEME.textDim} fontSize={12} textAnchor="middle">暂无数据</text>
        </svg>
      )
    }

    const warnRaw = numConfig(config['warnAt'], 70)
    const dangerRaw = numConfig(config['dangerAt'], 90)
    const warnAt = Math.min(data.max, Math.max(data.min, Math.min(warnRaw, dangerRaw)))
    const dangerAt = Math.min(data.max, Math.max(data.min, Math.max(warnRaw, dangerRaw)))
    const bandRanges: Record<GaugeBand, [number, number]> = {
      success: [data.min, warnAt],
      warn: [warnAt, dangerAt],
      danger: [dangerAt, data.max],
    }
    const legendItems: LegendItem[] = (['success', 'warn', 'danger'] as GaugeBand[]).map(band => ({
      key: `band:${band}`,
      label: BAND_NAMES[band],
      value: `${formatFull(bandRanges[band][0])} ~ ${formatFull(bandRanges[band][1])}`,
      color: bandColors[band],
    }))
    const legendFit = fitLegend(legendItems, width - 8, height)
    const legendH = showLegend ? legendFit.strip : 0
    const plotH = Math.max(30, height - legendH)

    const ring = mode === 'ring'
    const cx = width / 2
    const cy = ring ? plotH / 2 : Math.max(30, plotH - 22)
    const outerR = Math.max(18, ring
      ? Math.min(width, plotH) / 2 - 10
      : Math.min(width / 2 - 10, plotH - 34))
    const innerR = outerR * 0.7
    const valueFont = Math.min(48, Math.max(16, outerR * 0.34))
    const ringLabelY = cy + Math.max(20, valueFont * 0.3 + 14)
    const startAngle = ring ? 0 : -90
    const span = ring ? 360 : 180
    const angleOf = (t: number): number => angleAt(t, startAngle, span)
    const bandColor = bandColors[data.band]
    const tWarn = Math.min(1, Math.max(0, (warnAt - data.min) / (data.max - data.min)))
    const tDanger = Math.min(1, Math.max(0, (dangerAt - data.min) / (data.max - data.min)))
    const segments: Array<{ band: GaugeBand; from: number; to: number }> = [
      { band: 'success', from: 0, to: tWarn },
      { band: 'warn', from: tWarn, to: tDanger },
      { band: 'danger', from: tDanger, to: 1 },
    ]
    const valueEnd = angleOf(data.t)
    // Pointer tail must stay inside the canvas for every rotation angle.
    const tail = ring ? innerR * 0.25 : Math.min(innerR * 0.25, Math.max(2, height - cy - 2))
    const bandTip = (band: GaugeBand): string =>
      `${BAND_NAMES[band]} · ${formatFull(bandRanges[band][0])} ~ ${formatFull(bandRanges[band][1])}`

    return (
      <svg width={width} height={height} role="img" style={{ display: 'block', overflow: 'hidden', fontFamily: FONT_STACK }}>
        {segments.map(segment => {
          const path = arcPath(cx, cy, outerR, innerR, angleOf(segment.from), angleOf(segment.to))
          return path === '' ? null : (
            <g
              key={segment.band}
              data-key={`band:${segment.band}`}
              data-full="1"
              style={{ cursor: 'pointer' }}
              onMouseEnter={event => {
                setHighlight(event.currentTarget.ownerSVGElement, new Set([`band:${segment.band}`]))
                emit('hover', { value: data.value, band: segment.band })
              }}
              onMouseLeave={event => setHighlight(event.currentTarget.ownerSVGElement, null)}
              onClick={() => {
                emit('click', { value: data.value, band: segment.band })
                emit('selection', { value: data.value, band: segment.band })
              }}
            >
              <title>{bandTip(segment.band)}</title>
              <path d={path} fill={bandColors[segment.band]} opacity={0.22} />
            </g>
          )
        })}
        {[0, 0.25, 0.5, 0.75, 1].map(t => {
          const [x1, y1] = polar(cx, cy, innerR - 3, angleOf(t))
          const [x2, y2] = polar(cx, cy, outerR + 3, angleOf(t))
          return <line key={t} x1={x1} y1={y1} x2={x2} y2={y2} stroke={THEME.grid} strokeWidth={1} strokeDasharray="2 3" />
        })}
        {data.t > 0 && (
          <path d={arcPath(cx, cy, outerR, innerR, startAngle, valueEnd)} fill={bandColor} opacity={0.95} pointerEvents="none" />
        )}
        {[tWarn, tDanger].map((t, index) => {
          const [x1, y1] = polar(cx, cy, innerR - 3, angleOf(t))
          const [x2, y2] = polar(cx, cy, outerR + 3, angleOf(t))
          return <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} stroke={THEME.bg} strokeWidth={2} />
        })}
        {showPointer && (
          <g
            pointerEvents="none"
            style={{
              transform: `rotate(${valueEnd}deg)`,
              transformOrigin: `${cx}px ${cy}px`,
              transition: 'transform .6s ease',
            }}
          >
            <line x1={cx} y1={cy + tail} x2={cx} y2={cy - outerR * 0.92} stroke={THEME.title} strokeWidth={2.5} strokeLinecap="round" />
            <circle cx={cx} cy={cy} r={Math.max(5, innerR * 0.12)} fill={THEME.card} stroke={bandColor} strokeWidth={2} />
          </g>
        )}
        {showValue && (
          <g pointerEvents="none">
            <text
              x={cx}
              y={ring ? cy + 2 : cy - outerR * 0.16}
              fill={THEME.title}
              fontSize={valueFont}
              fontWeight={600}
              textAnchor="middle"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {format(data.value)}
            </text>
            {data.label !== '' && (
              <text x={cx} y={ring ? ringLabelY : cy + 12} fill={THEME.text} fontSize={11} textAnchor="middle">
                {truncateToWidth(data.label, Math.max(16, width - 8), 11)}
              </text>
            )}
          </g>
        )}
        {!ring && (
          <g pointerEvents="none">
            <text x={cx - outerR} y={cy + 14} fill={THEME.textDim} fontSize={10} textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>{format(data.min)}</text>
            <text x={cx + outerR} y={cy + 14} fill={THEME.textDim} fontSize={10} textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>{format(data.max)}</text>
          </g>
        )}
        {showLegend && (
          <SvgLegend
            items={legendItems}
            x={4}
            y={legendFit.y}
            width={width - 8}
            rowH={legendFit.rowH}
            fontSize={legendFit.fontSize}
            backdrop={legendFit.overlay}
            onEnter={(key, root) => {
              setHighlight(root, new Set([key]))
              emit('hover', { value: data.value, band: key.slice('band:'.length) })
            }}
            onLeave={root => setHighlight(root, null)}
            onClick={key => {
              const band = key.slice('band:'.length)
              emit('click', { value: data.value, band })
              emit('selection', { value: data.value, band })
            }}
          />
        )}
      </svg>
    )
  },
})
