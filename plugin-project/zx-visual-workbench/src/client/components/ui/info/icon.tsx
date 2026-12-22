import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, polar } from '../../../registry/toolkit'

interface IconData {
  badge?: number
}

/** Icon name set; every glyph is drawn from paths/circles on a 24x24 grid. */
const ICON_NAMES = ['user', 'team', 'chart', 'gear', 'search', 'bell', 'file', 'star', 'flag', 'check', 'warn', 'clock'] as const
type IconName = typeof ICON_NAMES[number]

/** Radial gear teeth built from the shared polar helper; deterministic output. */
function gearTeeth(): string {
  const parts: string[] = []
  for (let i = 0; i < 8; i += 1) {
    const [x1, y1] = polar(12, 12, 5.8, i * 45)
    const [x2, y2] = polar(12, 12, 8.6, i * 45)
    parts.push(`M ${x1.toFixed(2)} ${y1.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)}`)
  }
  return parts.join(' ')
}

function iconGlyph(name: IconName): ReactElement {
  switch (name) {
    case 'user':
      return (
        <>
          <circle cx="12" cy="8" r="3.2" />
          <path d="M5.5 19.5c0-3.4 2.9-5.5 6.5-5.5s6.5 2.1 6.5 5.5" />
        </>
      )
    case 'team':
      return (
        <>
          <circle cx="9" cy="9" r="2.8" />
          <circle cx="16.2" cy="10.4" r="2.2" />
          <path d="M3.5 18.5c0-2.9 2.5-4.6 5.5-4.6s5.5 1.7 5.5 4.6" />
          <path d="M15.8 14.2c2.6 0 4.7 1.3 4.7 3.8" />
        </>
      )
    case 'chart':
      return (
        <>
          <path d="M4 20h16" />
          <rect x="5.5" y="11" width="3" height="6" rx="1" />
          <rect x="10.5" y="7" width="3" height="10" rx="1" />
          <rect x="15.5" y="13" width="3" height="4" rx="1" />
        </>
      )
    case 'gear':
      return (
        <>
          <circle cx="12" cy="12" r="3.2" />
          <circle cx="12" cy="12" r="5.8" />
          <path d={gearTeeth()} />
        </>
      )
    case 'search':
      return (
        <>
          <circle cx="11" cy="11" r="5.5" />
          <path d="M15.3 15.3 L20 20" />
        </>
      )
    case 'bell':
      return (
        <>
          <path d="M12 4.5c-2.8 0-4.8 2-4.8 4.8v3.2L5.8 15h12.4l-1.4-2.5V9.3c0-2.8-2-4.8-4.8-4.8z" />
          <path d="M10.2 17.5a1.9 1.9 0 0 0 3.6 0" />
        </>
      )
    case 'file':
      return (
        <>
          <path d="M7 3.5h6l5 5v12H7z" />
          <path d="M13 3.5V8.5h5" />
          <path d="M9.5 12.5h6M9.5 15.5h6" />
        </>
      )
    case 'star':
      return <path d="M12 4l2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8z" />
    case 'flag':
      return (
        <>
          <path d="M6.5 3.5v17" />
          <path d="M6.5 4.5h11l-2.4 3.6 2.4 3.6h-11" />
        </>
      )
    case 'check':
      return <path d="M5 12.5l4.5 4.5L19 7.5" />
    case 'warn':
      return (
        <>
          <path d="M12 4.5 L21 19.5H3z" />
          <path d="M12 10v4" />
          <circle cx="12" cy="16.9" r="0.6" />
        </>
      )
    case 'clock':
      return (
        <>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 7.5V12l3 2" />
        </>
      )
  }
}

function prepareIcon(bound: BoundData, config: Record<string, unknown>): IconData {
  const valueField = bound.mapping.value
  const first = bound.rows[0] ?? {}
  const raw = valueField === undefined ? config['badge'] : first[valueField]
  const num = Number(raw)
  return { badge: Number.isFinite(num) ? Math.max(0, Math.round(num)) : undefined }
}

export const icon = defineComponent<IconData>({
  id: 'ui.icon',
  kind: 'ui',
  source: 'self',
  name: { zh: '图标', en: 'Icon' },
  description: {
    zh: '内置 SVG 图标集（12 种形状），按名称显示，支持大小、颜色、圆形底框与数字角标。',
    en: 'Built-in SVG icon set (12 shapes) with name selection, size, color, boxed background and numeric badge.',
  },
  keywords: ['icon', 'svg', 'glyph', 'badge', '图标', '角标'],
  version: '1.0.0',
  variants: [
    { zh: '线性图标', en: 'Line icon' },
    { zh: '圆形底框', en: 'Boxed' },
    { zh: '数字角标', en: 'Numeric badge' },
  ],
  fields: [
    { key: 'value', label: { zh: '角标数字字段', en: 'Badge field' }, role: 'value', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      name: {
        type: 'enum',
        title: { zh: '图标名称', en: 'Icon name' },
        default: 'user',
        options: ICON_NAMES.map(name => ({ value: name, label: { zh: name, en: name } })),
      },
      size: { type: 'number', title: { zh: '大小', en: 'Size' }, default: 24, min: 12, max: 96, step: 2 },
      boxed: { type: 'boolean', title: { zh: '圆形底框', en: 'Boxed' }, default: false },
      badge: { type: 'number', title: { zh: '角标数字（无数据时）', en: 'Badge (without data)' }, default: 0, min: 0, max: 999, step: 1 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      color: { type: 'color', title: { zh: '图标颜色', en: 'Icon color' }, default: THEME.text },
      boxedFill: { type: 'color', title: { zh: '底框颜色', en: 'Boxed fill' }, default: `${THEME.accent}1f` },
      badgeColor: { type: 'color', title: { zh: '角标颜色', en: 'Badge color' }, default: THEME.danger },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击图标', en: 'Icon click' }, payload: '{ name, badge }' },
    { type: 'selection', label: { zh: '选中图标', en: 'Icon selection' }, payload: '{ name }' },
  ],
  sample: () => ({
    rows: [{ pending: 3 }],
    mapping: { value: 'pending' },
  }),
  prepare: prepareIcon,
  render: ({ data, config, style, emit }) => {
    const name = (ICON_NAMES as readonly string[]).includes(String(config['name']))
      ? (config['name'] as IconName)
      : 'user'
    const size = Math.max(12, Math.min(96, typeof config['size'] === 'number' ? config['size'] : 24))
    const boxed = config['boxed'] === true
    const badge = typeof data.badge === 'number' && data.badge > 0 ? data.badge : 0
    const color = typeof style['color'] === 'string' ? (style['color'] as string) : THEME.text
    const boxedFill = typeof style['boxedFill'] === 'string' ? (style['boxedFill'] as string) : `${THEME.accent}1f`
    const badgeColor = typeof style['badgeColor'] === 'string' ? (style['badgeColor'] as string) : THEME.danger
    const boxSize = boxed ? Math.round(size * 1.8) : size
    return (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
          position: 'relative', boxSizing: 'border-box', cursor: 'pointer', overflow: 'hidden',
        }}
        onClick={() => emit('click', { name, badge })}
      >
        <div
          style={{
            position: 'relative', width: boxSize, height: boxSize, display: 'flex',
            alignItems: 'center', justifyContent: 'center',
            borderRadius: boxed ? '50%' : 0, background: boxed ? boxedFill : 'transparent',
          }}
        >
          <svg
            width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={name}
            fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"
            style={{ display: 'block' }}
            onClick={event => {
              event.stopPropagation()
              emit('selection', { name })
            }}
          >
            {iconGlyph(name)}
          </svg>
          {badge > 0 && (
            <span
              style={{
                position: 'absolute', top: -2, right: -2, minWidth: Math.max(15, size * 0.5), height: Math.max(15, size * 0.5),
                padding: '0 4px', boxSizing: 'border-box', borderRadius: 999, background: badgeColor,
                color: '#fff', fontSize: Math.max(9, Math.min(12, size * 0.42)), lineHeight: `${Math.max(15, size * 0.5)}px`,
                textAlign: 'center', fontWeight: 600,
              }}
            >
              {badge > 99 ? '99+' : badge}
            </span>
          )}
        </div>
      </div>
    )
  },
})
