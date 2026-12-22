/**
 * Pictorial bar chart (`chart.pictorial-bars`).
 *
 * Repeats a simple built-in icon shape to represent quantity: each icon stands
 * for `unitValue` units, full icons stack up (or right), and the remainder icon
 * is drawn semi-transparent. Supports vertical/horizontal orientation, a
 * five-level dashed value grid, and a color-dot legend linked to category
 * hover (everything else dims to 0.35).
 */

import type { ReactElement } from 'react'
import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt, formatNumber, textWidth, truncateToWidth } from '../../../registry/toolkit'

type IconKind = 'person' | 'book' | 'star' | 'box'

interface IconShape {
  /** Filled silhouette in a 20x20 icon box. */
  fill: string
  /** Optional crease lines drawn in the card background over the fill. */
  crease?: string
}

const ICONS: Record<IconKind, IconShape> = {
  person: {
    fill: 'M10 1.8a3 3 0 1 1 0 6 3 3 0 0 1 0-6z M4.6 8.8 L15.4 8.8 L15.4 12.4 L12.8 12.4 L12.8 18.8 L10.4 18.8 L10.4 12.4 L9.6 12.4 L9.6 18.8 L7.2 18.8 L7.2 12.4 L4.6 12.4 Z',
  },
  book: {
    fill: 'M2 4 L8 4 C9.2 4 10 4.9 10 6.2 L10 17.6 C10 16.4 9.2 15.6 8 15.6 L2 15.6 Z M18 4 L12 4 C10.8 4 10 4.9 10 6.2 L10 17.6 C10 16.4 10.8 15.6 12 15.6 L18 15.6 Z',
    crease: 'M10 6.2 L10 17.6',
  },
  star: {
    fill: 'M10 1.6 L12.06 7.37 L18.18 7.54 L13.33 11.28 L15.05 17.16 L10 13.7 L4.95 17.16 L6.67 11.28 L1.82 7.54 L7.94 7.37 Z',
  },
  box: {
    fill: 'M10 1.8 L18 5.8 L18 14.2 L10 18.2 L2 14.2 L2 5.8 Z',
    crease: 'M2 5.8 L10 9.8 L18 5.8 M10 9.8 L10 18.2',
  },
}

export function pictorialSymbol(icon: unknown): string {
  return `path://${ICONS[typeof icon === 'string' && Object.hasOwn(ICONS, icon) ? icon as IconKind : 'person'].fill}`
}

interface PictorialItem {
  category: string
  value: number
  full: number
  /** Fractional remainder 0..1 rendered as a semi-transparent icon. */
  frac: number
}

interface PictorialData {
  items: PictorialItem[]
  maxStack: number
  unitValue: number
}

function preparePictorial(bound: BoundData, config: Record<string, unknown>): PictorialData {
  const categoryField = bound.mapping.category
  const valueField = bound.mapping.value
  const rawUnit = typeof config['unitValue'] === 'number' ? (config['unitValue'] as number) : 10
  const unitValue = Number.isFinite(rawUnit) && rawUnit > 0 ? rawUnit : 10
  const items: PictorialItem[] = []
  if (categoryField !== undefined && valueField !== undefined) {
    for (const row of bound.rows) {
      const category = String(row[categoryField] ?? '').trim()
      const value = Number(row[valueField])
      if (category === '' || !Number.isFinite(value)) continue
      const icons = Math.max(0, value) / unitValue
      const full = Math.floor(icons)
      items.push({ category, value, full, frac: icons - full })
    }
  }
  const maxStack = Math.max(1, ...items.map(item => item.full + (item.frac > 0 ? 1 : 0)))
  return { items, maxStack, unitValue }
}

/** Font size that keeps `text` inside `avail` px without truncating it. */
function fitFontSize(text: string, avail: number, font: number): number {
  const need = textWidth(text, font)
  return need <= avail ? font : Math.max(7, Math.floor((font * avail) / Math.max(1, need)))
}

function IconGlyph({ color, kind, opacity }: { color: string; kind: IconKind; opacity: number }): ReactElement {
  const shape = ICONS[kind]
  return (
    <g opacity={opacity}>
      <path d={shape.fill} fill={color} />
      {shape.crease !== undefined && <path d={shape.crease} fill="none" stroke={THEME.bg} strokeWidth={1.2} />}
    </g>
  )
}

export const pictorialBarsChart = defineComponent<PictorialData>({
  id: 'chart.pictorial-bars',
  kind: 'chart',
  source: 'self',
  name: { zh: '象形柱图', en: 'Pictorial bar chart' },
  description: {
    zh: '用重复图标表示数量的象形柱图，每个图标代表固定单位值，余数图标半透明，支持横向/纵向排布、五级刻度虚线网格与色点图例联动。',
    en: 'Pictorial bars built from repeated icons, one icon per unit value with a semi-transparent remainder, vertical or horizontal layout, a five-level dashed grid and a linked color-dot legend.',
  },
  keywords: ['pictorial', 'icon', 'isotype', '象形', '图标柱', '人形'],
  version: '1.0.0',
  variants: [
    { zh: '纵向堆叠', en: 'Vertical stack' },
    { zh: '横向排布', en: 'Horizontal run' },
  ],
  fields: [
    { key: 'category', label: { zh: '分类字段', en: 'Category field' }, role: 'category', required: true },
    { key: 'value', label: { zh: '数量字段', en: 'Value field' }, role: 'value', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      icon: {
        type: 'enum',
        title: { zh: '图标形状', en: 'Icon shape' },
        default: 'person',
        options: [
          { value: 'person', label: { zh: '人形', en: 'Person' } },
          { value: 'book', label: { zh: '书本', en: 'Book' } },
          { value: 'star', label: { zh: '星形', en: 'Star' } },
          { value: 'box', label: { zh: '箱体', en: 'Box' } },
        ],
      },
      unitValue: {
        type: 'number',
        title: { zh: '每图标代表值', en: 'Value per icon' },
        default: 10,
        min: 0.1,
        max: 100000,
      },
      orientation: {
        type: 'enum',
        title: { zh: '排布方向', en: 'Orientation' },
        default: 'vertical',
        options: [
          { value: 'vertical', label: { zh: '纵向', en: 'Vertical' } },
          { value: 'horizontal', label: { zh: '横向', en: 'Horizontal' } },
        ],
      },
      gap: { type: 'number', title: { zh: '图标间距', en: 'Icon gap' }, default: 2, min: 0, max: 20, unit: 'px' },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '图标颜色', en: 'Icon color' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '分类配色', en: 'Category palette' }, default: [] },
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
    { type: 'hover', label: { zh: '悬停分类', en: 'Category hover' }, payload: '{ category, value }' },
    { type: 'click', label: { zh: '点击分类', en: 'Category click' }, payload: '{ category, value }' },
    { type: 'selection', label: { zh: '选中分类', en: 'Category selection' }, payload: '{ category }' },
  ],
  sample: () => ({
    rows: [
      { team: '研发一部', headcount: 86 },
      { team: '研发二部', headcount: 74 },
      { team: '数据平台', headcount: 52 },
      { team: '质量保障', headcount: 41 },
      { team: '产品设计', headcount: 35 },
    ],
    mapping: { category: 'team', value: 'headcount' },
  }),
  prepare: preparePictorial,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [hoverKey, setHoverKey] = useState<string | null>(null)
    if (width <= 0 || height <= 0) return null
    const iconKind = config['icon'] === 'book' || config['icon'] === 'star' || config['icon'] === 'box'
      ? (config['icon'] as IconKind)
      : 'person'
    const orientation = config['orientation'] === 'horizontal' ? 'horizontal' : 'vertical'
    const rawGap = typeof config['gap'] === 'number' ? (config['gap'] as number) : 2
    const gap = Math.max(0, Math.min(20, rawGap))
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const usePalette = Array.isArray(style['palette']) && style['palette'].length > 0
    const colorOf = (index: number): string => (usePalette ? colorAt(index, style) : accent)
    const format = (value: number): string => style['valueFormat'] === 'plain' ? String(value) : formatNumber(value)
    const filterCategory = typeof filter['category'] === 'string' ? String(filter['category']) : ''
    const focusKey = hoverKey ?? (filterCategory !== '' ? filterCategory : null)
    const dim = (category: string): number => (focusKey === null ? 1 : category === focusKey ? 1 : 0.35)
    if (data.items.length === 0) {
      return (
        <svg width={width} height={height} role="img">
          <rect x={0} y={0} width={width} height={height} rx={8} fill={THEME.card} />
          <text x={width / 2} y={height / 2} fill={THEME.textDim} fontSize={12} textAnchor="middle">暂无数据</text>
        </svg>
      )
    }
    const vertical = orientation === 'vertical'
    const legendH = width >= 140 && height >= 70 ? 14 : 0
    const padT = 14 + legendH
    const padB = 21
    const padL = vertical ? 7 : Math.max(24, Math.min(77, Math.round(width * 0.32)))
    const padR = vertical ? 56 : Math.max(21, Math.min(56, Math.round(width * 0.2)))
    const plotW = Math.max(4, width - padL - padR)
    const plotH = Math.max(4, height - padT - padB)
    const band = (vertical ? plotW : plotH) / data.items.length
    const extent = vertical ? plotH : plotW
    const effGap = Math.min(gap, extent / (data.maxStack * 2))
    const size = Math.max(2, Math.min(band * 0.62, 56, (extent - (data.maxStack - 1) * effGap) / data.maxStack))
    const step = size + effGap
    // Icons beyond the plot area would overflow the canvas; draw only what fits.
    const capacity = Math.max(1, Math.floor((extent + effGap) / step))
    const gridValues = [0, 1, 2, 3, 4].map(level => (data.maxStack * data.unitValue * level) / 4)
    return (
      <svg width={width} height={height} role="img" style={{ display: 'block' }}>
        {gridValues.map((value, level) => {
          const pos = (extent * level) / 4
          const label = format(value)
          return vertical ? (
            <g key={level} pointerEvents="none">
              <line
                x1={padL}
                y1={padT + plotH - pos}
                x2={padL + plotW}
                y2={padT + plotH - pos}
                stroke={THEME.grid}
                strokeWidth={1}
                strokeDasharray="2 3"
                opacity={0.7}
              />
              <text
                x={padL + plotW + 6}
                y={Math.max(9, Math.min(padT + plotH - pos + 3, height - 2))}
                fill={THEME.textDim}
                fontSize={fitFontSize(label, Math.max(10, width - padL - plotW - 8), 10)}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {label}
              </text>
            </g>
          ) : (
            <g key={level} pointerEvents="none">
              <line
                x1={padL + pos}
                y1={padT}
                x2={padL + pos}
                y2={padT + plotH}
                stroke={THEME.grid}
                strokeWidth={1}
                strokeDasharray="2 3"
                opacity={0.7}
              />
              <text
                x={Math.max(2, Math.min(padL + pos, width - 2))}
                y={padT + plotH + 15}
                fill={THEME.textDim}
                fontSize={fitFontSize(label, Math.max(10, band), 10)}
                textAnchor="middle"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {label}
              </text>
            </g>
          )
        })}
        {data.items.map((item, index) => {
          const slotStart = vertical ? padL + band * index : padL
          const drawn = Math.min(item.full + (item.frac > 0 ? 1 : 0), capacity)
          const fullDrawn = Math.min(item.full, drawn)
          const fracDrawn = item.frac > 0 && drawn > item.full
          const runLength = Math.max(size, drawn * step - effGap)
          const glyphs: ReactElement[] = []
          for (let k = 0; k < fullDrawn; k += 1) {
            const x = vertical ? slotStart + (band - size) / 2 : padL + k * step
            const y = vertical ? padT + plotH - (k + 1) * step : padT + band * index + (band - size) / 2
            glyphs.push(
              <g key={k} transform={`translate(${x.toFixed(2)}, ${y.toFixed(2)}) scale(${(size / 20).toFixed(4)})`}>
                <IconGlyph color={colorOf(index)} kind={iconKind} opacity={0.95} />
              </g>,
            )
          }
          if (fracDrawn) {
            const x = vertical ? slotStart + (band - size) / 2 : padL + fullDrawn * step
            const y = vertical ? padT + plotH - (fullDrawn + 1) * step : padT + band * index + (band - size) / 2
            glyphs.push(
              <g key="frac" transform={`translate(${x.toFixed(2)}, ${y.toFixed(2)}) scale(${(size / 20).toFixed(4)})`}>
                <IconGlyph color={colorOf(index)} kind={iconKind} opacity={0.35} />
              </g>,
            )
          }
          const label = vertical
            ? truncateToWidth(item.category, Math.max(10, band - 2), 11)
            : truncateToWidth(item.category, padL - 12, 11)
          return (
            <g
              key={item.category}
              data-key={item.category}
              opacity={dim(item.category)}
              onMouseEnter={() => {
                setHoverKey(item.category)
                emit('hover', { category: item.category, value: item.value })
              }}
              onMouseLeave={() => {
                setHoverKey(null)
                emit('hover', { category: null, value: null })
              }}
            >
              {vertical ? (
                <>
                  <rect
                    x={slotStart} y={padT} width={band} height={plotH} fill="transparent"
                    style={{ cursor: 'pointer' }}
                    onClick={() => {
                      emit('click', { category: item.category, value: item.value })
                      emit('selection', { category: item.category })
                    }}
                  >
                    <title>{`${item.category}：${format(item.value)}（${item.full}${item.frac > 0 ? '+' : ''} 个图标）`}</title>
                  </rect>
                  <g pointerEvents="none">{glyphs}</g>
                  {(() => {
                    const valueText = format(item.value)
                    const half = textWidth(valueText, 11) / 2
                    return (
                      <text
                        x={Math.max(half + 2, Math.min(slotStart + band / 2, width - half - 2))}
                        y={Math.max(11, padT + plotH - runLength - 6)}
                        fill={THEME.text}
                        fontSize={11}
                        textAnchor="middle"
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                        pointerEvents="none"
                      >
                        {valueText}
                      </text>
                    )
                  })()}
                  <text
                    x={slotStart + band / 2}
                    y={padT + plotH + 15}
                    fill={focusKey === item.category ? THEME.title : THEME.textDim}
                    fontSize={11}
                    textAnchor="middle"
                    pointerEvents="none"
                  >
                    {label}
                  </text>
                </>
              ) : (
                <>
                  <rect
                    x={0} y={padT + band * index} width={Math.min(width, padL + plotW)} height={band} fill="transparent"
                    style={{ cursor: 'pointer' }}
                    onClick={() => {
                      emit('click', { category: item.category, value: item.value })
                      emit('selection', { category: item.category })
                    }}
                  >
                    <title>{`${item.category}：${format(item.value)}（${item.full}${item.frac > 0 ? '+' : ''} 个图标）`}</title>
                  </rect>
                  <g pointerEvents="none">{glyphs}</g>
                  <text
                    x={padL - 8}
                    y={padT + band * index + band / 2 + 4}
                    fill={focusKey === item.category ? THEME.title : THEME.text}
                    fontSize={11}
                    textAnchor="end"
                    pointerEvents="none"
                  >
                    {label}
                  </text>
                  {(() => {
                    const valueText = format(item.value)
                    const half = textWidth(valueText, 11) / 2
                    return (
                      <text
                        x={Math.min(padL + runLength + 6, Math.max(padL, width - half - 2))}
                        y={padT + band * index + band / 2 + 4}
                        fill={THEME.text}
                        fontSize={11}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                        pointerEvents="none"
                      >
                        {valueText}
                      </text>
                    )
                  })()}
                </>
              )}
            </g>
          )
        })}
        {legendH > 0 && (
          <g>
            {data.items.map((item, index) => {
              const x = padL + index * 84
              if (x + 24 > width) return null
              const on = focusKey === item.category
              return (
                <g
                  key={item.category}
                  data-legend-key={item.category}
                  transform={`translate(${x}, 1)`}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => {
                    setHoverKey(item.category)
                    emit('hover', { category: item.category, value: item.value })
                  }}
                  onMouseLeave={() => {
                    setHoverKey(null)
                    emit('hover', { category: null, value: null })
                  }}
                  onClick={() => {
                    emit('click', { category: item.category, value: item.value })
                    emit('selection', { category: item.category })
                  }}
                >
                  <rect x={0} y={0} width={8} height={8} rx={2} fill={colorOf(index)} />
                  <text
                    x={12}
                    y={8}
                    fill={on ? THEME.title : THEME.textDim}
                    fontSize={10}
                    fontWeight={on ? 700 : 400}
                  >
                    {truncateToWidth(item.category, Math.max(8, Math.min(72, width - x - 16)), 10)}
                  </text>
                </g>
              )
            })}
          </g>
        )}
        {filterCategory !== '' && (() => {
          const chipW = Math.min(122, Math.max(40, width - 4))
          const chipX = Math.max(2, width - chipW - 2)
          return (
            <g
              style={{ cursor: 'pointer' }}
              onClick={() => {
                setHoverKey(null)
                clearFilter()
              }}
            >
              <rect x={chipX} y={4} width={chipW} height={20} rx={10} fill={THEME.card} stroke={THEME.cardBorder} />
              <text x={chipX + chipW / 2} y={18} fill={THEME.text} fontSize={10} textAnchor="middle">
                {truncateToWidth('清除筛选 ×', chipW - 12, 10)}
              </text>
            </g>
          )
        })()}
      </svg>
    )
  },
})
