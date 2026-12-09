import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { ComponentRenderProps } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME, FONT_STACK } from '../../../registry/toolkit'

interface DrillNode {
  name: string
  path: string
  count: number
}

interface DrillData {
  /** Child nodes per parent path; the root level uses `''`. */
  children: Record<string, DrillNode[]>
}

/**
 * Builds the hierarchy from each row's group path (`L1/L2`); the label names the
 * node at that path and missing intermediate levels are synthesized from segments.
 */
function prepareDrillDown(bound: BoundData, _config: Record<string, unknown>): DrillData {
  const labelField = bound.mapping.label ?? bound.fields[0]
  const groupField = bound.mapping.group
  const order: string[] = []
  const nodes = new Map<string, DrillNode>()
  const upsert = (path: string, name: string): DrillNode => {
    let node = nodes.get(path)
    if (node === undefined) {
      node = { name, path, count: 0 }
      nodes.set(path, node)
      order.push(path)
    }
    return node
  }
  for (const row of bound.rows) {
    const label = labelField === undefined ? '' : stringify(row[labelField]).trim()
    const rawPath = groupField === undefined ? '' : stringify(row[groupField]).trim()
    const segments = rawPath.split('/').map(part => part.trim()).filter(part => part !== '')
    if (segments.length === 0) {
      const name = label === '' ? '未命名' : label
      upsert(name, name).count += 1
      continue
    }
    for (let i = 0; i < segments.length; i += 1) {
      const isLeaf = i === segments.length - 1
      upsert(segments.slice(0, i + 1).join('/'), isLeaf && label !== '' ? label : segments[i]).count += 1
    }
  }
  const children: Record<string, DrillNode[]> = {}
  for (const path of order) {
    const node = nodes.get(path)
    if (node === undefined) continue
    const parent = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : ''
    const list = children[parent] ?? []
    list.push(node)
    children[parent] = list
  }
  return { children }
}

function ChevronIcon(): ReactElement {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" style={{ flex: 'none', display: 'block' }}>
      <path d="M3.5 1.5 L7 5 L3.5 8.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function DrillDownView({ data, config, style, emit, filter }: ComponentRenderProps<DrillData>): ReactElement {
  const maxDepth = typeof config['maxDepth'] === 'number' && config['maxDepth'] > 0 ? Math.trunc(config['maxDepth']) : 3
  const showBreadcrumb = config['showBreadcrumb'] !== false
  const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
  const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 13
  const incomingPath = typeof filter['path'] === 'string' && filter['path'] !== ''
    ? (filter['path'] as string)
    : typeof filter['group'] === 'string' ? (filter['group'] as string) : ''
  // A routed drill path is honored on first paint; effects only keep later updates in sync.
  const [currentPath, setCurrentPath] = useState(
    incomingPath !== '' && data.children[incomingPath] !== undefined ? incomingPath : '',
  )

  // A routed drill path re-syncs this block to that level.
  useEffect(() => {
    if (incomingPath !== '' && data.children[incomingPath] !== undefined) setCurrentPath(incomingPath)
  }, [incomingPath, data.children])

  const segments = currentPath === '' ? [] : currentPath.split('/')
  const items = data.children[currentPath] ?? []
  const navigateTo = (path: string): void => {
    const depth = path === '' ? 0 : path.split('/').length
    setCurrentPath(path)
    emit('navigate', { depth, path })
  }

  return (
    <div
      style={{
        display: 'flex', flexDirection: 'column', gap: 8, width: '100%', height: '100%',
        boxSizing: 'border-box', padding: 10, overflow: 'hidden', fontFamily: FONT_STACK,
      }}
    >
      {showBreadcrumb && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap', flex: 'none', minWidth: 0 }}>
          <button
            type="button"
            onClick={() => navigateTo('')}
            style={{
              border: 'none', background: 'transparent', padding: 0, cursor: 'pointer',
              color: currentPath === '' ? THEME.title : accent, fontSize: fontSize - 1, fontFamily: 'inherit',
            }}
          >
            全部
          </button>
          {segments.map((segment, index) => {
            const path = segments.slice(0, index + 1).join('/')
            const active = index === segments.length - 1
            return (
              <span key={path} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
                <span style={{ color: THEME.textDim, fontSize: fontSize - 1 }}>/</span>
                <button
                  type="button"
                  onClick={() => navigateTo(path)}
                  style={{
                    border: 'none', background: 'transparent', padding: 0, cursor: 'pointer',
                    color: active ? THEME.title : accent, fontSize: fontSize - 1, fontFamily: 'inherit',
                    maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}
                >
                  {segment}
                </button>
              </span>
            )
          })}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}>
        <button
          type="button"
          disabled={currentPath === ''}
          onClick={() => navigateTo(segments.slice(0, -1).join('/'))}
          style={{
            padding: '3px 10px', borderRadius: 6, flex: 'none', fontFamily: 'inherit',
            border: `1px solid ${THEME.cardBorder}`, background: 'transparent',
            color: currentPath === '' ? THEME.textDim : THEME.text, fontSize: fontSize - 1,
            cursor: currentPath === '' ? 'default' : 'pointer',
          }}
        >
          ← 返回上层
        </button>
        <span style={{ color: THEME.textDim, fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          当前层级 {items.length} 项
        </span>
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
        {items.length === 0 && (
          <div style={{ color: THEME.textDim, fontSize: 12, padding: '12px 4px', textAlign: 'center' }}>暂无数据</div>
        )}
        {items.map(item => {
          const hasChildren = (data.children[item.path] ?? []).length > 0
          const canDescend = hasChildren && segments.length < maxDepth
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                emit('drilldown', { path: item.path })
                emit('navigate', { depth: item.path.split('/').length, path: item.path })
                if (canDescend) setCurrentPath(item.path)
              }}
              style={{
                display: 'flex', alignItems: 'center', gap: 8, padding: '7px 10px', borderRadius: 6,
                border: `1px solid ${THEME.cardBorder}`, background: THEME.card,
                color: THEME.title, fontSize: fontSize - 1, cursor: 'pointer',
                textAlign: 'left', fontFamily: 'inherit',
              }}
            >
              <span
                style={{
                  flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  color: canDescend ? THEME.title : THEME.text,
                }}
              >
                {item.name}
              </span>
              <span
                style={{
                  flex: 'none', color: THEME.textDim, fontSize: 10, padding: '1px 7px',
                  borderRadius: 8, border: `1px solid ${THEME.cardBorder}`, whiteSpace: 'nowrap',
                }}
              >
                {item.count} 条
              </span>
              {hasChildren && (
                <span style={{ flex: 'none', color: accent, display: 'flex' }}>
                  <ChevronIcon />
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export const drillDown = defineComponent<DrillData>({
  id: 'ui.drill-down',
  kind: 'ui',
  source: 'self',
  name: { zh: '点击下钻', en: 'Drill down' },
  description: {
    zh: '下钻组件：按 group 路径（L1/L2）组织面包屑与层级条目，点击下钻或逐层返回，输出下钻与导航事件。',
    en: 'Drill-down navigator building breadcrumbs and level items from the group path (L1/L2), with click-through and back navigation.',
  },
  keywords: ['drill', 'breadcrumb', '下钻', '面包屑', '层级', '导航'],
  version: '1.0.0',
  variants: [{ zh: '带面包屑', en: 'With breadcrumb' }, { zh: '仅返回', en: 'Back only' }],
  fields: [
    { key: 'label', label: { zh: '条目字段', en: 'Entry field' }, role: 'label', required: true },
    { key: 'group', label: { zh: '层级路径', en: 'Level path' }, role: 'group', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      maxDepth: { type: 'number', title: { zh: '最大下钻深度', en: 'Max depth' }, default: 3, min: 1, max: 8 },
      showBreadcrumb: { type: 'boolean', title: { zh: '显示面包屑', en: 'Show breadcrumb' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      fontSize: { type: 'number', title: { zh: '字号', en: 'Font size' }, default: 13, min: 10, max: 20 },
    },
  },
  events: [
    { type: 'drilldown', label: { zh: '下钻层级', en: 'Level drilldown' }, payload: '{ path }' },
    { type: 'navigate', label: { zh: '层级导航', en: 'Level navigation' }, payload: '{ depth, path }' },
  ],
  sample: () => ({
    rows: [
      { region: '华东', path: '华东' },
      { region: '江苏', path: '华东/江苏' },
      { region: '浙江', path: '华东/浙江' },
      { region: '华北', path: '华北' },
      { region: '北京', path: '华北/北京' },
      { region: '天津', path: '华北/天津' },
      { region: '华南', path: '华南' },
      { region: '广东', path: '华南/广东' },
    ],
    mapping: { label: 'region', group: 'path' },
  }),
  prepare: prepareDrillDown,
  render: props => <DrillDownView {...props} />,
})
