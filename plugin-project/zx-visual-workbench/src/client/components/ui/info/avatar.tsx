import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'

interface AvatarItem {
  name: string
  group: string
  initials: string
  gradient: string
}

interface AvatarData {
  items: AvatarItem[]
  overflow: number
}

/** Stable hash used for deterministic per-name gradient hues. */
function hashHue(text: string): number {
  let hash = 0
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) >>> 0
  return hash % 360
}

/** Initials: first CJK character, or up to two Latin word initials. */
function initialsOf(name: string): string {
  const trimmed = name.trim()
  if (trimmed === '') return '?'
  const cjk = /^[\u3400-\u9fff]/.test(trimmed)
  if (cjk) return trimmed.slice(0, 1)
  const words = trimmed.split(/\s+/).filter(word => word !== '')
  return words.slice(0, 2).map(word => word.slice(0, 1).toUpperCase()).join('') || '?'
}

function prepareAvatar(bound: BoundData, config: Record<string, unknown>): AvatarData {
  const labelField = bound.mapping.label
  const groupField = bound.mapping.group
  const maxGroup = Math.max(1, typeof config['maxGroup'] === 'number' ? Math.round(config['maxGroup']) : 5)
  const all: AvatarItem[] = bound.rows.map(row => {
    const name = labelField === undefined ? '' : stringify(row[labelField])
    const group = groupField === undefined ? '' : stringify(row[groupField])
    const hue = hashHue(name || group)
    return {
      name,
      group,
      initials: initialsOf(name),
      gradient: `linear-gradient(135deg, hsl(${hue}, 62%, 46%), hsl(${(hue + 42) % 360}, 66%, 58%))`,
    }
  })
  return {
    items: all.slice(0, bound.rows.length === 1 ? 1 : maxGroup),
    overflow: bound.rows.length === 1 ? 0 : Math.max(0, all.length - maxGroup),
  }
}

export const avatar = defineComponent<AvatarData>({
  id: 'ui.avatar',
  kind: 'ui',
  source: 'self',
  name: { zh: '头像', en: 'Avatar' },
  description: {
    zh: '单头像或头像组：首字母确定性渐变背景、圆形/圆角形状、堆叠排布与 +N 折叠，点击选中成员。',
    en: 'Single avatar or avatar group with deterministic initial gradients, circle/rounded shapes, stacking and +N folding.',
  },
  keywords: ['avatar', 'initials', 'portrait', '头像', '首字母', '成员'],
  version: '1.0.0',
  variants: [
    { zh: '单头像', en: 'Single' },
    { zh: '头像组', en: 'Group' },
    { zh: '堆叠', en: 'Stacked' },
    { zh: '首字母', en: 'Initials' },
  ],
  fields: [
    { key: 'label', label: { zh: '姓名字段', en: 'Name field' }, role: 'label', required: true },
    { key: 'group', label: { zh: '分组字段', en: 'Group field' }, role: 'group', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      size: { type: 'number', title: { zh: '头像大小', en: 'Avatar size' }, default: 36, min: 16, max: 96, step: 2 },
      maxGroup: { type: 'number', title: { zh: '组内最多显示', en: 'Max group size' }, default: 5, min: 1, max: 20, step: 1 },
      shape: {
        type: 'enum',
        title: { zh: '形状', en: 'Shape' },
        default: 'circle',
        options: [
          { value: 'circle', label: { zh: '圆形', en: 'Circle' } },
          { value: 'rounded', label: { zh: '圆角方形', en: 'Rounded' } },
        ],
      },
      initials: { type: 'boolean', title: { zh: '显示首字母', en: 'Show initials' }, default: true },
      stacked: { type: 'boolean', title: { zh: '堆叠排布', en: 'Stacked' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      textColor: { type: 'color', title: { zh: '首字母颜色', en: 'Initial color' }, default: '#ffffff' },
      borderColor: { type: 'color', title: { zh: '描边颜色', en: 'Border color' }, default: THEME.card },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击头像', en: 'Avatar click' }, payload: '{ name, group }' },
    { type: 'selection', label: { zh: '选中成员', en: 'Member selection' }, payload: '{ name, group }' },
    { type: 'hover', label: { zh: '悬停头像', en: 'Avatar hover' }, payload: '{ name, group }' },
  ],
  sample: () => ({
    rows: [
      { name: '张伟', dept: '研发一部' },
      { name: '李娜', dept: '人力资源' },
      { name: '王强', dept: '数据平台' },
      { name: '陈静', dept: '产品设计' },
      { name: '刘洋', dept: '质量保障' },
      { name: '赵敏', dept: '研发二部' },
      { name: '孙磊', dept: '财务管理' },
    ],
    mapping: { label: 'name', group: 'dept' },
  }),
  prepare: prepareAvatar,
  render: ({ data, config, style, emit }) => {
    const size = Math.max(16, Math.min(96, typeof config['size'] === 'number' ? config['size'] : 36))
    const shape = config['shape'] === 'rounded' ? 'rounded' : 'circle'
    const showInitials = config['initials'] !== false
    const stacked = config['stacked'] !== false && data.items.length > 1
    const textColor = typeof style['textColor'] === 'string' ? (style['textColor'] as string) : '#ffffff'
    const borderColor = typeof style['borderColor'] === 'string' ? (style['borderColor'] as string) : THEME.card
    const borderRadius = shape === 'circle' ? '50%' : `${Math.round(size * 0.28)}px`
    if (data.items.length === 0) {
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
          暂无数据
        </div>
      )
    }
    const face = (item: AvatarItem, index: number): ReactElement => (
      <div
        key={`${item.name}-${index}`}
        title={item.group === '' ? item.name : `${item.name} · ${item.group}`}
        style={{
          position: 'relative', width: size, height: size, boxSizing: 'border-box', flex: 'none',
          borderRadius, background: item.gradient, border: `2px solid ${borderColor}`,
          display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
          marginLeft: stacked && index > 0 ? -Math.round(size * 0.3) : 0,
          color: textColor, fontSize: Math.round(size * 0.4), fontWeight: 600, cursor: 'pointer',
        }}
        onClick={() => {
          emit('click', { name: item.name, group: item.group })
          emit('selection', { name: item.name, group: item.group })
        }}
        onMouseEnter={() => emit('hover', { name: item.name, group: item.group })}
      >
        {showInitials ? (
          item.initials
        ) : (
          <svg width={Math.round(size * 0.56)} height={Math.round(size * 0.56)} viewBox="0 0 24 24" fill="none" stroke={textColor} strokeWidth={1.8} strokeLinecap="round">
            <circle cx="12" cy="8.5" r="3.4" />
            <path d="M5.5 19.5c0-3.4 2.9-5.5 6.5-5.5s6.5 2.1 6.5 5.5" />
          </svg>
        )}
      </div>
    )
    return (
      <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', display: 'flex', alignItems: 'center', padding: 4, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {data.items.map((item, index) => face(item, index))}
          {data.overflow > 0 && (
            <div
              style={{
                width: size, height: size, boxSizing: 'border-box', flex: 'none', borderRadius,
                marginLeft: stacked ? -Math.round(size * 0.3) : 0,
                background: THEME.grid, border: `2px solid ${borderColor}`, color: THEME.text,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: Math.round(size * 0.34), fontWeight: 600,
              }}
            >
              +{data.overflow}
            </div>
          )}
        </div>
        {data.items.length === 1 && (
          <div style={{ marginLeft: 10, minWidth: 0 }}>
            <div style={{ color: THEME.title, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {data.items[0].name}
            </div>
            {data.items[0].group !== '' && (
              <div style={{ color: THEME.textDim, fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {data.items[0].group}
              </div>
            )}
          </div>
        )}
      </div>
    )
  },
})
