/**
 * Category list (`ui.category-list`).
 *
 * Grouped, collapsible list driven by the mapped `group` field: each group has a
 * caption with a count badge, and items show their label and value. Group
 * collapse state lives in component state; group headers and items emit
 * expand/collapse/selection events.
 */

import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt } from '../../../registry/toolkit'
import { cellText, numberText } from './table'

interface CategoryItem {
  key: string
  label: string
  value: number
  numeric: boolean
  text: string
}

interface CategoryGroup {
  name: string
  items: CategoryItem[]
  /** Sum of numeric item values; 0 when the group has no numeric values. */
  total: number
}

export interface CategoryListData {
  groups: CategoryGroup[]
}

function prepareCategoryList(bound: BoundData, config: Record<string, unknown>): CategoryListData {
  const keys = Object.keys(bound.rows[0] ?? {})
  const labelField = bound.mapping.label ?? keys[0]
  const groupField = bound.mapping.group ?? bound.mapping.category
  const valueField = bound.mapping.value ?? keys[1]
  const order: string[] = []
  const byGroup = new Map<string, CategoryItem[]>()
  bound.rows.forEach((row, index) => {
    const group = cellText(groupField === undefined ? '' : row[groupField])
    const rawValue = valueField === undefined ? undefined : row[valueField]
    const numeric = typeof rawValue === 'number' ? Number.isFinite(rawValue) : typeof rawValue === 'string' && rawValue.trim() !== '' && Number.isFinite(Number(rawValue))
    const value = Number(rawValue)
    const label = cellText(labelField === undefined ? '' : row[labelField])
    const items = byGroup.get(group) ?? []
    items.push({
      key: `${index}:${label}`,
      label,
      value: numeric ? value : 0,
      numeric,
      text: cellText(rawValue),
    })
    if (!byGroup.has(group)) {
      byGroup.set(group, items)
      order.push(group)
    }
  })
  let groups: CategoryGroup[] = order.map(name => {
    const items = byGroup.get(name) ?? []
    return {
      name,
      items: items.every(item => item.numeric)
        ? [...items].sort((left, right) => (right.value - left.value) || left.key.localeCompare(right.key))
        : items,
      total: items.reduce((acc, item) => acc + (item.numeric ? item.value : 0), 0),
    }
  })
  if (config['sortByCount'] === true) {
    groups = groups
      .map((group, index) => ({ group, index }))
      .sort((left, right) => (right.group.items.length - left.group.items.length) || (left.index - right.index))
      .map(entry => entry.group)
  }
  return { groups }
}

function emptyState() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', minHeight: 60, color: THEME.textDim, fontSize: 12 }}>
      暂无数据
    </div>
  )
}

export const categoryList = defineComponent<CategoryListData>({
  id: 'ui.category-list',
  kind: 'ui',
  source: 'self',
  name: { zh: '分类列表', en: 'Category list' },
  description: {
    zh: '按分组字段聚合的可折叠列表：分组标题带计数徽章，组内条目按数值降序，支持默认折叠与按数量排序，点击展开、收起与选中。',
    en: 'Collapsible grouped list with count badges, items sorted by value, default-collapse and sort-by-count options.',
  },
  keywords: ['category', 'group', 'collapse', '分类', '分组', '折叠'],
  version: '1.0.0',
  variants: [
    { zh: '可折叠分组', en: 'Collapsible groups' },
    { zh: '计数徽章', en: 'Count badges' },
  ],
  fields: [
    { key: 'label', label: { zh: '条目字段', en: 'Item field' }, role: 'label', required: true },
    { key: 'group', label: { zh: '分组字段', en: 'Group field' }, role: 'group', required: true },
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      defaultCollapsed: { type: 'boolean', title: { zh: '默认折叠', en: 'Collapse by default' }, default: false },
      showCount: { type: 'boolean', title: { zh: '显示计数徽章', en: 'Show count badge' }, default: true },
      sortByCount: { type: 'boolean', title: { zh: '按数量排序分组', en: 'Sort groups by count' }, default: false },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '分组配色', en: 'Group palette' }, default: [] },
      fontSize: { type: 'number', title: { zh: '字号', en: 'Font size' }, default: 12, min: 10, max: 18 },
    },
  },
  events: [
    { type: 'expand', label: { zh: '展开分组', en: 'Expand group' }, payload: '{ group }' },
    { type: 'collapse', label: { zh: '折叠分组', en: 'Collapse group' }, payload: '{ group }' },
    { type: 'click', label: { zh: '点击条目', en: 'Item click' }, payload: '{ label, group, value }' },
    { type: 'selection', label: { zh: '选中条目', en: 'Item selection' }, payload: '{ label, group, value }' },
  ],
  sample: () => ({
    rows: [
      { 技能: 'TypeScript', 类别: '前端技术', 人数: 46 },
      { 技能: 'React', 类别: '前端技术', 人数: 42 },
      { 技能: 'Vue', 类别: '前端技术', 人数: 25 },
      { 技能: 'Java', 类别: '后端技术', 人数: 58 },
      { 技能: 'Spring Boot', 类别: '后端技术', 人数: 44 },
      { 技能: 'Go', 类别: '后端技术', 人数: 31 },
      { 技能: 'Flink', 类别: '数据技术', 人数: 22 },
      { 技能: 'Spark', 类别: '数据技术', 人数: 27 },
      { 技能: 'ClickHouse', 类别: '数据技术', 人数: 18 },
      { 技能: 'Kubernetes', 类别: '基础设施', 人数: 20 },
      { 技能: 'Terraform', 类别: '基础设施', 人数: 11 },
    ],
    mapping: { label: '技能', group: '类别', value: '人数' },
  }),
  prepare: prepareCategoryList,
  render: ({ data, config, style, emit }) => {
    const [collapsed, setCollapsed] = useState<Set<string>>(
      () => new Set(config['defaultCollapsed'] === true ? data.groups.map(group => group.name) : []),
    )
    const showCount = config['showCount'] !== false
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 12
    const toggle = (group: CategoryGroup): void => {
      const isCollapsed = collapsed.has(group.name)
      setCollapsed(current => {
        const next = new Set(current)
        if (isCollapsed) next.delete(group.name)
        else next.add(group.name)
        return next
      })
      emit(isCollapsed ? 'expand' : 'collapse', { group: group.name })
    }
    if (data.groups.length === 0) return emptyState()
    return (
      <div style={{ width: '100%', height: '100%', overflowY: 'auto', boxSizing: 'border-box', padding: '8px 12px' }}>
        {data.groups.map((group, index) => {
          const isCollapsed = collapsed.has(group.name)
          const color = colorAt(index, style)
          return (
            <div key={group.name === '' ? '__ungrouped' : group.name} style={{ marginBottom: 6 }}>
              <div
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 2px', cursor: 'pointer' }}
                onClick={() => toggle(group)}
              >
                <span style={{ color: THEME.textDim, fontSize: 10, flex: 'none' }}>{isCollapsed ? '▸' : '▾'}</span>
                <span style={{ width: 8, height: 8, borderRadius: 2, background: color, flex: 'none' }} />
                <span title={group.name === '' ? '未分组' : group.name} style={{ color: THEME.title, fontSize: fontSize + 1, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {group.name === '' ? '未分组' : group.name}
                </span>
                {showCount && (
                  <span style={{ flex: 'none', color, background: `color-mix(in srgb, ${color} 13%, transparent)`, border: `1px solid color-mix(in srgb, ${color} 33%, transparent)`, borderRadius: 10, fontSize: 10, padding: '0 8px' }}>
                    {group.items.length}
                  </span>
                )}
                <span style={{ flex: 1 }} />
                {group.total > 0 && (
                  <span style={{ flex: 'none', color: THEME.textDim, fontSize: fontSize - 1 }}>{numberText(group.total)}</span>
                )}
              </div>
              {!isCollapsed && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2, paddingLeft: 18 }}>
                  {group.items.map(item => (
                    <div
                      key={item.key}
                      style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '3px 2px', cursor: 'pointer' }}
                      onClick={() => {
                        emit('click', { label: item.label, group: group.name, value: item.numeric ? item.value : item.text })
                        emit('selection', { label: item.label, group: group.name, value: item.numeric ? item.value : item.text })
                      }}
                    >
                      <span title={item.label} style={{ color: THEME.text, fontSize, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.label}
                      </span>
                      <span style={{ color: THEME.title, fontSize, flex: 'none', fontVariantNumeric: 'tabular-nums' }}>{item.text}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    )
  },
})
