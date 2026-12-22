import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME, PALETTE, FONT_STACK } from '../../../registry/toolkit'

interface TagItem {
  value: string
  group: string
}

interface TagData {
  tags: TagItem[]
}

/** Common group words keep stable semantic colors; other groups fall back to the palette. */
const GROUP_COLORS: Record<string, string> = {
  技术: '#2879ef', 研发: '#2879ef', 产品: '#00b6a5', 设计: '#8a4cf0',
  人力: '#00c653', 财务: '#ff9d00', 运营: '#f86b12', 市场: '#f86b12', 管理: '#8dbdff',
}

function groupColor(group: string): string {
  for (const [word, color] of Object.entries(GROUP_COLORS)) {
    if (group.includes(word)) return color
  }
  let hash = 0
  for (let i = 0; i < group.length; i += 1) hash = (hash * 31 + group.charCodeAt(i)) >>> 0
  return PALETTE[hash % PALETTE.length]
}

function splitValues(raw: string): string[] {
  return raw
    .split(/[|｜、,，]/)
    .map(entry => entry.trim())
    .filter(entry => entry !== '')
}

function prepareTag(bound: BoundData, _config: Record<string, unknown>): TagData {
  const seriesField = bound.mapping.series
  const groupField = bound.mapping.group
  const tags: TagItem[] = []
  const seen = new Set<string>()
  for (const row of bound.rows) {
    const group = groupField === undefined ? '' : stringify(row[groupField])
    if (seriesField === undefined) continue
    for (const value of splitValues(stringify(row[seriesField]))) {
      const key = `${group}::${value}`
      if (seen.has(key)) continue
      seen.add(key)
      tags.push({ value, group })
    }
  }
  return { tags }
}

export const tag = defineComponent<TagData>({
  id: 'ui.tag',
  kind: 'ui',
  source: 'self',
  name: { zh: '标签', en: 'Tag' },
  description: {
    zh: '标签/徽章组：多值展示、按分组配色，支持点击筛选联动、关闭移除与数量折叠。',
    en: 'Tag/badge group with multi-value parsing, group-based colors, click-to-filter, closable chips and overflow folding.',
  },
  keywords: ['tag', 'badge', 'chip', 'label', '标签', '徽章', '筛选'],
  version: '1.0.0',
  variants: [
    { zh: '实心', en: 'Solid' },
    { zh: '描边', en: 'Outline' },
    { zh: '柔和', en: 'Soft' },
    { zh: '可关闭', en: 'Closable' },
    { zh: '分组配色', en: 'Group colors' },
  ],
  fields: [
    { key: 'series', label: { zh: '标签值字段（| 或 、 分隔多值）', en: 'Tag values field (| or 、 separated)' }, role: 'series', required: true },
    { key: 'group', label: { zh: '分组字段（标签→类型配色）', en: 'Group field (tag to color type)' }, role: 'group', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      variant: {
        type: 'enum',
        title: { zh: '样式', en: 'Variant' },
        default: 'soft',
        options: [
          { value: 'solid', label: { zh: '实心', en: 'Solid' } },
          { value: 'outline', label: { zh: '描边', en: 'Outline' } },
          { value: 'soft', label: { zh: '柔和', en: 'Soft' } },
        ],
      },
      closable: { type: 'boolean', title: { zh: '可关闭', en: 'Closable' }, default: false },
      maxTags: { type: 'number', title: { zh: '最多显示', en: 'Max tags' }, default: 12, min: 1, max: 100, step: 1 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      palette: { type: 'colors', title: { zh: '分组配色', en: 'Group palette' }, default: [] },
      fontSize: { type: 'number', title: { zh: '字号', en: 'Font size' }, default: 12, min: 10, max: 18 },
    },
  },
  events: [
    { type: 'filter', label: { zh: '点击标签筛选', en: 'Tag filter' }, payload: "{ field: 'category', value: tag }" },
    { type: 'selection', label: { zh: '选中标签', en: 'Tag selection' }, payload: '{ value, group }' },
    { type: 'click', label: { zh: '点击标签', en: 'Tag click' }, payload: '{ value, group }' },
    { type: 'update', label: { zh: '关闭标签', en: 'Tag close' }, payload: '{ value, group, removed }' },
    { type: 'hover', label: { zh: '悬停标签', en: 'Tag hover' }, payload: '{ value, group }' },
  ],
  sample: () => ({
    rows: [
      { skills: 'Java|微服务、性能优化', track: '技术' },
      { skills: '数据分析|SQL、Python', track: '技术' },
      { skills: '招聘管理|员工关系', track: '人力' },
      { skills: '产品规划|需求分析', track: '产品' },
    ],
    mapping: { series: 'skills', group: 'track' },
  }),
  prepare: prepareTag,
  render: ({ data, config, style, filter, clearFilter, emit }) => {
    const variant = config['variant'] === 'solid' ? 'solid' : config['variant'] === 'outline' ? 'outline' : 'soft'
    const closable = config['closable'] === true
    const maxTags = Math.max(1, typeof config['maxTags'] === 'number' ? Math.round(config['maxTags']) : 12)
    const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 12
    const activeFilter = typeof filter['category'] === 'string' ? (filter['category'] as string) : undefined
    const visible = data.tags.slice(0, maxTags)
    const hidden = data.tags.length - visible.length
    const palette = Array.isArray(style['palette']) ? (style['palette'] as string[]) : []
    const colorOf = (group: string): string => {
      let hash = 0
      for (let i = 0; i < group.length; i += 1) hash = (hash * 31 + group.charCodeAt(i)) >>> 0
      return palette.length > 0 ? palette[hash % palette.length] : groupColor(group)
    }
    const chipStyle = (color: string, dimmed: boolean): Record<string, string | number> => {
      const opacity = dimmed ? 0.45 : 1
      if (variant === 'solid') return { background: color, color: '#0d1117', border: `1px solid ${color}`, opacity }
      if (variant === 'outline') return { background: 'transparent', color, border: `1px solid ${color}`, opacity }
      return { background: `${color}26`, color, border: `1px solid ${color}4d`, opacity }
    }
    return (
      <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', overflow: 'auto', display: 'flex', flexWrap: 'wrap', alignContent: 'flex-start', gap: 6, padding: 2 }}>
        {data.tags.length === 0 && <span style={{ color: THEME.textDim, fontSize: 12, padding: '6px 2px' }}>暂无数据</span>}
        {visible.map((item, index) => {
          const color = colorOf(item.group)
          const dimmed = activeFilter !== undefined && activeFilter !== item.value
          return (
            <span
              key={`${item.group}-${item.value}-${index}`}
              title={item.group === '' ? item.value : `${item.group} · ${item.value}`}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px',
                borderRadius: 999, fontSize, fontFamily: FONT_STACK, whiteSpace: 'nowrap',
                maxWidth: '100%', boxSizing: 'border-box',
                cursor: 'pointer', transition: 'opacity 0.15s ease', ...chipStyle(color, dimmed),
              }}
              onClick={() => {
                emit('click', { value: item.value, group: item.group })
                emit('filter', { field: 'category', value: item.value })
                emit('selection', { value: item.value, group: item.group })
              }}
              onMouseEnter={() => emit('hover', { value: item.value, group: item.group })}
            >
              <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.value}</span>
              {closable && (
                <svg
                  width={10} height={10} viewBox="0 0 10 10" style={{ cursor: 'pointer', flex: 'none' }}
                  onClick={event => {
                    event.stopPropagation()
                    emit('update', { value: item.value, group: item.group, removed: true })
                  }}
                >
                  <path d="M2 2 L8 8 M8 2 L2 8" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
                </svg>
              )}
            </span>
          )
        })}
        {hidden > 0 && (
          <span
            style={{
              display: 'inline-flex', alignItems: 'center', padding: '3px 10px', borderRadius: 999,
              fontSize, color: THEME.textDim, background: THEME.grid, border: `1px solid ${THEME.cardBorder}`,
            }}
          >
            +{hidden}
          </span>
        )}
        {activeFilter !== undefined && (
          <span
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 999,
              fontSize, color: THEME.accent, background: `${THEME.accent}1f`, border: `1px solid ${THEME.accent}66`,
              maxWidth: '100%', boxSizing: 'border-box', whiteSpace: 'nowrap',
              cursor: 'pointer',
            }}
            onClick={() => clearFilter()}
          >
            <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{`筛选：${activeFilter} ×`}</span>
          </span>
        )}
      </div>
    )
  },
})
