/**
 * Detail list (`ui.detail-list`).
 *
 * Vertical key-value detail rows with a left label and right value, optional
 * leading icon, group captions, and row-click expansion of sub details (the
 * row's extra fields beyond the mapped label/detail/group). Expansion state
 * lives in component state.
 */

import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt } from '../../../registry/toolkit'
import { cellText } from './table'

interface SubDetail {
  label: string
  value: string
}

interface DetailEntry {
  key: string
  group: string
  label: string
  detail: string
  sub: SubDetail[]
}

export interface DetailListData {
  entries: DetailEntry[]
  /** Group captions in first-seen order; `''` collects ungrouped entries. */
  groups: string[]
}

function prepareDetailList(bound: BoundData, config: Record<string, unknown>): DetailListData {
  const keys = Object.keys(bound.rows[0] ?? {})
  const labelField = bound.mapping.label ?? keys[0]
  const detailField = bound.mapping.detail ?? keys[1]
  const groupField = bound.mapping.group
  const known = new Set([labelField, detailField, groupField].filter((field): field is string => typeof field === 'string'))
  const entries: DetailEntry[] = bound.rows.map((row, index) => {
    const label = cellText(labelField === undefined ? '' : row[labelField])
    return {
      key: `${index}:${label}`,
      group: groupField === undefined ? '' : cellText(row[groupField]),
      label,
      detail: detailField === undefined ? '' : cellText(row[detailField]),
      sub: Object.entries(row)
        .filter(([field]) => !known.has(field))
        .map(([field, value]) => ({ label: field, value: cellText(value) })),
    }
  })
  const maxItems = typeof config['maxItems'] === 'number' && config['maxItems'] > 0 ? Math.trunc(config['maxItems']) : 30
  const limited = entries.slice(0, maxItems)
  const groups: string[] = []
  for (const entry of limited) if (!groups.includes(entry.group)) groups.push(entry.group)
  return { entries: limited, groups }
}

function emptyState() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', minHeight: 60, color: THEME.textDim, fontSize: 12 }}>
      暂无数据
    </div>
  )
}

export const detailList = defineComponent<DetailListData>({
  id: 'ui.detail-list',
  kind: 'ui',
  source: 'self',
  name: { zh: '明细列表', en: 'Detail list' },
  description: {
    zh: '垂直明细列表：左侧标签右侧取值，支持前导图标与分组小标题，行内有多余字段时点击行可展开子明细。',
    en: 'Vertical detail list with left label and right value, leading icon, group captions and expandable sub details.',
  },
  keywords: ['detail', 'list', 'profile', '明细', '列表', '档案'],
  version: '1.0.0',
  variants: [
    { zh: '分组明细', en: 'Grouped details' },
    { zh: '可展开子明细', en: 'Expandable sub details' },
  ],
  fields: [
    { key: 'label', label: { zh: '标签字段', en: 'Label field' }, role: 'label', required: true },
    { key: 'detail', label: { zh: '取值字段', en: 'Value field' }, role: 'detail', required: true },
    { key: 'group', label: { zh: '分组字段', en: 'Group field' }, role: 'group', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showIcon: { type: 'boolean', title: { zh: '显示图标', en: 'Show icon' }, default: true },
      defaultExpanded: { type: 'boolean', title: { zh: '默认展开子明细', en: 'Expand by default' }, default: false },
      maxItems: { type: 'number', title: { zh: '最大条目', en: 'Max items' }, default: 30, min: 1, max: 200 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '图标强调色', en: 'Icon accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '分组配色', en: 'Group palette' }, default: [] },
      fontSize: { type: 'number', title: { zh: '字号', en: 'Font size' }, default: 12, min: 10, max: 18 },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击明细行', en: 'Row click' }, payload: '{ label, detail, group }' },
    { type: 'expand', label: { zh: '展开子明细', en: 'Expand' }, payload: '{ label }' },
    { type: 'collapse', label: { zh: '收起子明细', en: 'Collapse' }, payload: '{ label }' },
  ],
  sample: () => ({
    rows: [
      { 分组: '基本信息', 项目: '员工工号', 值: 'ZX-2019-0417' },
      { 分组: '基本信息', 项目: '所属组织', 值: '数据平台部 · 平台架构组' },
      { 分组: '基本信息', 项目: '当前职级', 值: 'P7 · 技术专家' },
      { 分组: '教育经历', 项目: '硕士研究生', 值: '2017-09 ~ 2020-06', 院校: '浙江大学', 专业: '计算机科学与技术', 绩点: '3.8 / 4.0' },
      { 分组: '项目经历', 项目: '数据治理专项', 值: '2023-03 ~ 2024-01', 角色: '技术负责人', 团队规模: '12 人', 成果: '覆盖 40+ 业务域' },
      { 分组: '项目经历', 项目: '实时数仓升级', 值: '2024-02 ~ 至今', 角色: '核心开发', 团队规模: '6 人', 成果: '端到端延迟降低 63%' },
      { 分组: '技能标签', 项目: '技术栈', 值: 'TypeScript、Spark、Flink' },
    ],
    mapping: { label: '项目', detail: '值', group: '分组' },
  }),
  prepare: prepareDetailList,
  render: ({ data, config, style, emit, filter }) => {
    const [expanded, setExpanded] = useState<Set<string>>(
      () => new Set(config['defaultExpanded'] === true ? data.entries.map(entry => entry.key) : []),
    )
    const showIcon = config['showIcon'] !== false
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 12
    const linkedSelection = filter['__hoverSelection'] ?? filter['__selection']
    const toggle = (entry: DetailEntry): void => {
      emit('click', { label: entry.label, detail: entry.detail, group: entry.group })
      if (entry.sub.length === 0) return
      const isOpen = expanded.has(entry.key)
      setExpanded(current => {
        const next = new Set(current)
        if (isOpen) next.delete(entry.key)
        else next.add(entry.key)
        return next
      })
      emit(isOpen ? 'collapse' : 'expand', { label: entry.label })
    }
    if (data.entries.length === 0) return emptyState()
    return (
      <div style={{ width: '100%', height: '100%', overflowY: 'auto', boxSizing: 'border-box', padding: '8px 12px' }}>
        {data.groups.map(group => (
          <div key={group === '' ? '__ungrouped' : group}>
            {group !== '' && (
              <div style={{ color: THEME.textDim, fontSize: 11, fontWeight: 600, letterSpacing: 0.5, margin: '10px 0 2px' }}>{group}</div>
            )}
            {data.entries.filter(entry => entry.group === group).map(entry => {
              const isOpen = expanded.has(entry.key)
              const color = colorAt(Math.max(0, data.groups.indexOf(entry.group)), style)
              const highlighted = linkedSelection === (entry.group || entry.label)
              return (
                <div key={entry.key}>
                  <div
                    data-linked-highlight={highlighted || undefined}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 8, padding: '6px 2px', cursor: 'pointer',
                      borderBottom: `1px solid ${THEME.cardBorder}`,
                      background: highlighted ? 'var(--zx-row-hover, var(--zx-tile, #2b333e))' : undefined,
                    }}
                    onClick={() => toggle(entry)}
                  >
                    {showIcon && (
                      <svg width={16} height={16} viewBox="0 0 16 16" style={{ flex: 'none' }} aria-hidden>
                        <rect x={1} y={1} width={14} height={14} rx={4} fill={entry.group === '' ? accent : color} fillOpacity={0.13} />
                        <circle cx={8} cy={8} r={2.5} fill={entry.group === '' ? accent : color} />
                      </svg>
                    )}
                    <span
                      title={entry.label}
                      style={{ color: THEME.title, fontSize, maxWidth: '45%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                    >
                      {entry.label}
                    </span>
                    <span style={{ flex: 1 }} />
                    <span
                      title={entry.detail}
                      style={{ color: THEME.text, fontSize, maxWidth: '50%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'right' }}
                    >
                      {entry.detail}
                    </span>
                    {entry.sub.length > 0 && (
                      <span style={{ color: THEME.textDim, fontSize: 10, flex: 'none' }}>{isOpen ? '▾' : '▸'}</span>
                    )}
                  </div>
                  {isOpen && entry.sub.length > 0 && (
                    <div style={{ padding: '2px 0 6px 26px', display: 'flex', flexDirection: 'column', gap: 3 }}>
                      {entry.sub.map(item => (
                        <div key={item.label} style={{ display: 'flex', gap: 10, alignItems: 'baseline' }}>
                          <span style={{ color: THEME.textDim, fontSize: fontSize - 1, flex: '0 0 auto', minWidth: 60, maxWidth: '40%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</span>
                          <span title={item.value} style={{ color: THEME.text, fontSize: fontSize - 1, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.value}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    )
  },
})
