import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'

interface KeyValue {
  key: string
  value: string
}

interface PopupData {
  label: string
  pairs: KeyValue[]
  detail: string
}

export interface PopupAnchor {
  left: number
  top: number
  width: number
  height: number
}

export interface PopupPosition {
  left: number
  top: number
  width: number
  maxHeight: number
}

function asText(value: unknown): string {
  return value === undefined || value === null ? '' : String(value)
}

/** Parses `k:v|k:v` detail cells into key-value rows; a missing value stays empty. */
function parsePairs(cell: string): KeyValue[] {
  const out: KeyValue[] = []
  for (const chunk of cell.split(/[|\n]/)) {
    const text = chunk.trim()
    if (text === '') continue
    const ascii = text.indexOf(':')
    const full = text.indexOf('：')
    const cut = ascii >= 0 && (full < 0 || ascii < full) ? ascii : full
    if (cut <= 0) {
      out.push({ key: text, value: '' })
    } else {
      out.push({ key: text.slice(0, cut).trim(), value: text.slice(cut + 1).trim() })
    }
  }
  return out
}

/**
 * Pure popup placement inside a root box: prefers the configured placement and
 * flips or clamps so the overlay stays within the root bounds.
 *
 * @param root Size of the containing element.
 * @param trigger Trigger position relative to the root box.
 * @param overlay Natural overlay height before clamping.
 * @param placement Preferred side of the trigger.
 * @param desiredWidth Configured overlay width in px.
 * @returns Overlay left/top relative to the root, clamped width and max height.
 */
export function computePopupPosition(
  root: { width: number; height: number },
  trigger: PopupAnchor,
  overlay: { height: number },
  placement: 'bottom' | 'right',
  desiredWidth: number,
): PopupPosition {
  const margin = 4
  const gap = 6
  // The overlay never claims more than the root box offers, even in tiny blocks.
  const width = Math.min(Math.max(80, desiredWidth), Math.max(40, root.width - margin * 2))
  const maxHeight = Math.max(40, root.height - margin * 2)
  const height = Math.min(Math.max(overlay.height, 0), maxHeight)
  let left = trigger.left
  let top = trigger.top + trigger.height + gap
  if (placement === 'right' && root.width - (trigger.left + trigger.width) >= width + gap + margin) {
    left = trigger.left + trigger.width + gap
    top = trigger.top
  }
  if (top + height > root.height - margin) {
    const above = trigger.top - height - gap
    top = above >= margin ? above : Math.max(margin, root.height - height - margin)
  }
  left = Math.min(Math.max(margin, left), Math.max(margin, root.width - width - margin))
  return { left, top, width, maxHeight }
}

function preparePopup(bound: BoundData, _config: Record<string, unknown>): PopupData {
  const labelField = bound.mapping.label
  const seriesField = bound.mapping.series
  const detailField = bound.mapping.detail
  const first = bound.rows[0] ?? {}
  const pairs: KeyValue[] = []
  for (const row of bound.rows) {
    const cell = seriesField === undefined ? '' : asText(row[seriesField])
    pairs.push(...parsePairs(cell))
  }
  return {
    label: labelField === undefined ? '' : asText(first[labelField]),
    pairs,
    detail: detailField === undefined ? '' : asText(first[detailField]),
  }
}

export const popupPanel = defineComponent<PopupData>({
  id: 'ui.popup-panel',
  kind: 'ui',
  source: 'self',
  name: { zh: '弹出详情面板', en: 'Popup detail panel' },
  description: {
    zh: '弹出详情面板：点击或悬停触发区弹出浮层，浮层渲染明细键值对与说明，绝对定位且不溢出容器。',
    en: 'Popup detail panel: a click- or hover-triggered overlay with key-value details and a note, absolutely positioned inside the container.',
  },
  keywords: ['popup', 'detail', '弹出', '浮层', '明细'],
  version: '1.0.0',
  variants: [{ zh: '点击弹出', en: 'Click popup' }, { zh: '悬停弹出', en: 'Hover popup' }],
  fields: [
    { key: 'label', label: { zh: '触发区标题字段', en: 'Trigger title field' }, role: 'label', required: true },
    { key: 'series', label: { zh: '明细键值字段', en: 'Detail pairs field' }, role: 'series', required: false, multiple: true },
    { key: 'detail', label: { zh: '说明字段', en: 'Note field' }, role: 'detail', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      trigger: {
        type: 'enum',
        title: { zh: '触发方式', en: 'Trigger' },
        default: 'click',
        options: [
          { value: 'click', label: { zh: '点击', en: 'Click' } },
          { value: 'hover', label: { zh: '悬停', en: 'Hover' } },
        ],
      },
      placement: {
        type: 'enum',
        title: { zh: '弹出位置', en: 'Placement' },
        default: 'bottom',
        options: [
          { value: 'bottom', label: { zh: '下方', en: 'Bottom' } },
          { value: 'right', label: { zh: '右侧', en: 'Right' } },
        ],
      },
      width: { type: 'number', title: { zh: '浮层宽度', en: 'Overlay width' }, default: 240, min: 160, max: 480, step: 10, unit: 'px' },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      titleSize: { type: 'number', title: { zh: '标题字号', en: 'Title size' }, default: 13, min: 11, max: 22, unit: 'px' },
      radius: { type: 'number', title: { zh: '圆角', en: 'Corner radius' }, default: 8, min: 0, max: 20, unit: 'px' },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击触发区', en: 'Trigger click' }, payload: '{ label }' },
    { type: 'expand', label: { zh: '打开浮层', en: 'Overlay open' }, payload: '{ label }' },
    { type: 'collapse', label: { zh: '关闭浮层', en: 'Overlay close' }, payload: '{ label }' },
  ],
  sample: () => ({
    rows: [
      {
        service: '订单查询服务',
        kv: 'p99 延迟:86ms|成功率:99.97%|实例数:12|负责人:平台二组',
        note: '最近一次发布 2026-12-03 21:40',
      },
    ],
    mapping: { label: 'service', series: 'kv', detail: 'note' },
  }),
  prepare: preparePopup,
  render: ({ data, config, style, emit, filter }) => {
    const hover = config['trigger'] === 'hover'
    const placement = config['placement'] === 'right' ? 'right' : 'bottom'
    const desiredWidth = typeof config['width'] === 'number' ? config['width'] : 240
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const titleSize = typeof style['titleSize'] === 'number' ? style['titleSize'] : 13
    const radius = typeof style['radius'] === 'number' ? style['radius'] : 8
    const activeLabel = asText(filter['label'])
    const openOverlay = (trigger: HTMLElement): void => {
      const root = trigger.parentElement
      if (!(root instanceof HTMLElement)) return
      const overlay = root.querySelector('[data-popup-overlay]')
      if (!(overlay instanceof HTMLElement)) return
      const rootRect = root.getBoundingClientRect()
      const triggerRect = trigger.getBoundingClientRect()
      overlay.style.visibility = 'hidden'
      overlay.style.width = `${Math.min(Math.max(80, desiredWidth), Math.max(40, rootRect.width - 8))}px`
      const overlayRect = overlay.getBoundingClientRect()
      const position = computePopupPosition(
        { width: rootRect.width, height: rootRect.height },
        {
          left: triggerRect.left - rootRect.left,
          top: triggerRect.top - rootRect.top,
          width: triggerRect.width,
          height: triggerRect.height,
        },
        { height: overlayRect.height },
        placement,
        desiredWidth,
      )
      overlay.style.width = `${position.width}px`
      overlay.style.maxHeight = `${position.maxHeight}px`
      overlay.style.left = `${position.left}px`
      overlay.style.top = `${position.top}px`
      overlay.style.visibility = 'visible'
    }
    const overlayOf = (node: HTMLElement): HTMLElement | null => {
      const overlay = (node.closest('[data-popup-overlay]') ?? node.parentElement?.querySelector('[data-popup-overlay]')) ?? null
      return overlay instanceof HTMLElement ? overlay : null
    }
    const hideOverlay = (node: HTMLElement): void => {
      const overlay = overlayOf(node)
      if (overlay !== null) overlay.style.visibility = 'hidden'
      emit('collapse', { label: data.label })
    }
    if (data.label === '' && data.pairs.length === 0 && data.detail === '') {
      return <div style={{ color: THEME.textDim, fontSize: 12, padding: 24, textAlign: 'center' }}>暂无数据</div>
    }
    const highlighted = activeLabel !== '' && activeLabel === data.label
    return (
      <div
        style={{
          position: 'relative', overflow: 'hidden', width: '100%', height: '100%', boxSizing: 'border-box',
          padding: 8,
        }}
        onMouseLeave={event => {
          if (!hover) return
          const overlay = (event.currentTarget as HTMLElement).querySelector('[data-popup-overlay]')
          if (overlay instanceof HTMLElement && overlay.style.visibility === 'visible') {
            overlay.style.visibility = 'hidden'
            emit('collapse', { label: data.label })
          }
        }}
      >
        <div
          onClick={event => {
            emit('click', { label: data.label })
            if (hover) return
            const overlay = overlayOf(event.currentTarget as HTMLElement)
            if (overlay === null) return
            if (overlay.style.visibility === 'visible') {
              hideOverlay(event.currentTarget as HTMLElement)
            } else {
              openOverlay(event.currentTarget as HTMLElement)
              emit('expand', { label: data.label })
            }
          }}
          onMouseEnter={event => {
            if (!hover) return
            const overlay = overlayOf(event.currentTarget as HTMLElement)
            if (overlay === null || overlay.style.visibility === 'visible') return
            openOverlay(event.currentTarget as HTMLElement)
            emit('expand', { label: data.label })
          }}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 8, maxWidth: '100%', padding: '8px 12px',
            background: THEME.card, borderRadius: radius, cursor: 'pointer', boxSizing: 'border-box',
            border: `1px solid ${highlighted ? accent : THEME.cardBorder}`,
          }}
        >
          <span
            style={{
              color: THEME.title, fontSize: titleSize, fontWeight: 600, minWidth: 0,
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}
          >
            {data.label !== '' ? data.label : '未命名明细'}
          </span>
          <span style={{ color: accent, fontSize: 11, flex: 'none' }}>{hover ? '悬停查看 ▸' : '详情 ▸'}</span>
        </div>
        {/* Absolute overlay: hidden until opened; position clamped by computePopupPosition. */}
        <div
          data-popup-overlay=""
          style={{
            position: 'absolute', left: 0, top: 0, width: desiredWidth, visibility: 'hidden',
            background: THEME.card, border: `1px solid ${THEME.cardBorder}`, borderRadius: radius,
            boxShadow: '0 14px 36px rgba(0, 0, 0, 0.55)', zIndex: 30, boxSizing: 'border-box',
            display: 'flex', flexDirection: 'column', overflow: 'hidden',
          }}
        >
          <div
            style={{
              display: 'flex', alignItems: 'center', gap: 8, flex: 'none', padding: '8px 10px',
              borderBottom: `1px solid ${THEME.cardBorder}`,
            }}
          >
            <span
              style={{
                color: THEME.title, fontSize: titleSize, fontWeight: 600, flex: 1, minWidth: 0,
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}
            >
              {data.label !== '' ? data.label : '未命名明细'}
            </span>
            <button
              onClick={event => hideOverlay(event.currentTarget as HTMLElement)}
              style={{
                border: 'none', background: 'transparent', color: THEME.textDim, fontSize: 13,
                cursor: 'pointer', padding: '0 2px', lineHeight: 1, fontFamily: 'inherit', flex: 'none',
              }}
            >
              ✕
            </button>
          </div>
          <div style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
            {data.pairs.length === 0 ? (
              <div style={{ color: THEME.textDim, fontSize: 11.5, padding: '12px 10px', textAlign: 'center' }}>暂无明细数据</div>
            ) : (
              data.pairs.map((pair, index) => (
                <div
                  key={`${pair.key}-${index}`}
                  style={{
                    display: 'flex', justifyContent: 'space-between', gap: 10, padding: '6px 10px',
                    borderTop: index === 0 ? 'none' : `1px solid ${THEME.grid}`,
                  }}
                >
                  <span style={{ color: THEME.textDim, fontSize: 11.5, lineHeight: 1.5, flex: 'none', maxWidth: '45%', wordBreak: 'break-word' }}>
                    {pair.key}
                  </span>
                  <span style={{ color: THEME.text, fontSize: 12, lineHeight: 1.5, textAlign: 'right', minWidth: 0, wordBreak: 'break-word' }}>
                    {pair.value !== '' ? pair.value : '—'}
                  </span>
                </div>
              ))
            )}
          </div>
          {data.detail !== '' && (
            <div
              style={{
                flex: 'none', borderTop: `1px solid ${THEME.cardBorder}`, padding: '6px 10px',
                color: THEME.textDim, fontSize: 11, lineHeight: 1.6, wordBreak: 'break-word',
              }}
            >
              {data.detail}
            </div>
          )}
        </div>
      </div>
    )
  },
})
