import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { ComponentRenderProps } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME, FONT_STACK } from '../../../registry/toolkit'

interface HintData {
  label: string
  tip: string
}

function prepareHint(bound: BoundData, _config: Record<string, unknown>): HintData {
  const row = bound.rows[0] ?? {}
  const labelField = bound.mapping.label ?? bound.fields[0]
  const detailField = bound.mapping.detail ?? bound.fields[1]
  return {
    label: labelField === undefined ? '' : stringify(row[labelField]),
    tip: detailField === undefined ? '' : stringify(row[detailField]),
  }
}

type Side = 'top' | 'bottom' | 'left' | 'right'

interface OverlayBox {
  width: number
  /** Final absolute offsets inside the block, always clamped in range. */
  css: { top?: number; bottom?: number; left?: number; right?: number }
}

function TooltipHintView({ data, config, style, width, height, emit, filter }: ComponentRenderProps<HintData>): ReactElement {
  const preferred: Side = config['placement'] === 'left' || config['placement'] === 'right' || config['placement'] === 'bottom'
    ? (config['placement'] as Side)
    : 'top'
  const infoIcon = config['icon'] === 'info'
  const configMax = typeof config['maxWidth'] === 'number' ? Math.max(120, config['maxWidth']) : 240
  const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
  const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 13
  const tipBg = typeof style['tipBackground'] === 'string' ? (style['tipBackground'] as string) : '#232a34'
  const [visible, setVisible] = useState(false)
  const [box, setBox] = useState<OverlayBox | null>(null)
  const anchorRef = useRef<HTMLSpanElement | null>(null)

  const activeFilters = Object.entries(filter).filter(([, value]) => value !== undefined && value !== null && value !== '')

  // Measure the icon anchor inside the block, then place the overlay clamped to the block.
  const open = (): void => {
    const anchor = anchorRef.current
    if (anchor === null) {
      setVisible(true)
      return
    }
    const anchorLeft = anchor.offsetLeft
    const anchorTop = anchor.offsetTop
    const anchorW = anchor.offsetWidth
    const anchorH = anchor.offsetHeight
    // The overlay never claims more than the block offers, even in tiny blocks.
    const overlayW = Math.min(configMax, Math.max(40, width - 16))
    const clampX = (candidate: number): number => Math.min(Math.max(8, candidate), Math.max(8, width - overlayW - 8))
    let side: Side = preferred
    if (preferred === 'top') side = anchorTop >= 96 ? 'top' : 'bottom'
    else if (preferred === 'bottom') side = height - anchorTop >= 96 ? 'bottom' : 'top'
    else if (preferred === 'left') side = anchorLeft >= overlayW + 24 ? 'left' : 'right'
    else side = width - anchorLeft - anchorW >= overlayW + 24 ? 'right' : 'left'
    const centered = clampX(anchorLeft + anchorW / 2 - overlayW / 2)
    const topAlign = Math.max(8, anchorTop - 12)
    const css: OverlayBox['css'] =
      side === 'top' ? { bottom: Math.max(8, height - anchorTop + 8), left: centered }
        : side === 'bottom' ? { top: anchorTop + anchorH + 8, left: centered }
          : side === 'left' ? { left: clampX(anchorLeft - 8 - overlayW), top: topAlign }
            : { left: clampX(anchorLeft + anchorW + 8), top: topAlign }
    setBox({ width: overlayW, css })
    setVisible(true)
    emit('hover', { label: data.label, visible: true })
  }

  // Drop the measured box once hidden so the next open re-measures.
  useEffect(() => {
    if (!visible) setBox(null)
  }, [visible])

  const overlayStyle: CSSProperties = {
    position: 'absolute',
    zIndex: 60,
    width: box?.width ?? configMax,
    padding: '8px 10px',
    borderRadius: 8,
    border: `1px solid ${THEME.cardBorder}`,
    background: tipBg,
    color: THEME.text,
    fontSize: fontSize - 1,
    lineHeight: 1.6,
    boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
    boxSizing: 'border-box',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    ...(box?.css ?? { display: 'none' }),
  }

  return (
    <div
      style={{
        position: 'relative', display: 'flex', flexDirection: 'column', gap: 6, width: '100%', height: '100%',
        boxSizing: 'border-box', padding: 10, overflow: 'visible', fontFamily: FONT_STACK,
      }}
      onMouseLeave={() => setVisible(false)}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none', minWidth: 0 }}>
        <span
          style={{
            flex: 1, minWidth: 0, color: THEME.title, fontSize,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}
        >
          {data.label === '' ? '提示' : data.label}
        </span>
        {activeFilters.length > 0 && (
          <span
            style={{
              flex: 'none', color: accent, fontSize: 10, padding: '1px 6px',
              borderRadius: 8, border: `1px solid ${accent}`, whiteSpace: 'nowrap',
            }}
          >
            已联动 {activeFilters.length}
          </span>
        )}
        <span
          ref={anchorRef}
          role="button"
          aria-label="提示"
          tabIndex={0}
          onMouseEnter={open}
          onFocus={open}
          onBlur={() => setVisible(false)}
          onClick={() => {
            if (visible) setVisible(false)
            else open()
            emit('click', { label: data.label })
          }}
          style={{
            flex: 'none', width: 18, height: 18, borderRadius: '50%', cursor: 'help',
            border: `1px solid ${accent}`, color: accent, fontSize: 11, lineHeight: '16px',
            textAlign: 'center', boxSizing: 'border-box',
          }}
        >
          {infoIcon ? 'i' : '?'}
        </span>
      </div>
      {data.label === '' && data.tip === '' && (
        <div style={{ color: THEME.textDim, fontSize: 11, flex: 'none' }}>暂无提示内容</div>
      )}
      {visible && box !== null && (
        <div style={overlayStyle} onMouseEnter={() => setVisible(true)}>
          {data.tip === '' ? '暂无提示内容' : data.tip}
        </div>
      )}
    </div>
  )
}

export const tooltipHint = defineComponent<HintData>({
  id: 'ui.tooltip-hint',
  kind: 'ui',
  source: 'self',
  name: { zh: '提示气泡', en: 'Tooltip hint' },
  description: {
    zh: 'Tooltip 提示组件：问号/信息图标触发悬浮提示层，按可用空间翻转方向并限制宽度，绝不溢出容器。',
    en: 'Tooltip hint with a question/info icon triggering a hover overlay that flips by available space and never overflows.',
  },
  keywords: ['tooltip', 'hint', '提示', '气泡', '帮助'],
  version: '1.0.0',
  variants: [{ zh: '问号图标', en: 'Question icon' }, { zh: '信息图标', en: 'Info icon' }],
  fields: [
    { key: 'label', label: { zh: '触发文本', en: 'Trigger text' }, role: 'label', required: true },
    { key: 'detail', label: { zh: '提示内容', en: 'Hint content' }, role: 'detail', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      placement: {
        type: 'enum',
        title: { zh: '默认方位', en: 'Placement' },
        default: 'top',
        options: [
          { value: 'top', label: { zh: '上方', en: 'Top' } },
          { value: 'bottom', label: { zh: '下方', en: 'Bottom' } },
          { value: 'left', label: { zh: '左侧', en: 'Left' } },
          { value: 'right', label: { zh: '右侧', en: 'Right' } },
        ],
      },
      icon: {
        type: 'enum',
        title: { zh: '图标', en: 'Icon' },
        default: 'question',
        options: [
          { value: 'question', label: { zh: '问号', en: 'Question' } },
          { value: 'info', label: { zh: '信息', en: 'Info' } },
        ],
      },
      maxWidth: { type: 'number', title: { zh: '浮层最大宽度', en: 'Overlay max width' }, default: 240, min: 120, max: 640, unit: 'px' },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      tipBackground: { type: 'color', title: { zh: '浮层背景', en: 'Overlay background' }, default: '#232a34' },
      fontSize: { type: 'number', title: { zh: '字号', en: 'Font size' }, default: 13, min: 10, max: 20 },
    },
  },
  events: [
    { type: 'hover', label: { zh: '悬停提示', en: 'Hint hover' }, payload: '{ label, visible }' },
    { type: 'click', label: { zh: '点击图标', en: 'Icon click' }, payload: '{ label }' },
  ],
  sample: () => ({
    rows: [
      {
        term: '净推荐值 NPS',
        tip: '净推荐值（NPS）= 推荐者占比 − 贬损者占比，取值范围 -100 ~ 100，用于衡量用户整体满意度与口碑倾向。',
      },
    ],
    mapping: { label: 'term', detail: 'tip' },
  }),
  prepare: prepareHint,
  render: props => <TooltipHintView {...props} />,
})
