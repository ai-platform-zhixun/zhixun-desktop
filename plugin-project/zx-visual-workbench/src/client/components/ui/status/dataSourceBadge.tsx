import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'

type SourceType = 'mock' | 'http' | 'mcp' | 'other'

interface SourceItem {
  label: string
  type: SourceType
  typeText: string
}

interface SourceData {
  items: SourceItem[]
}

const TYPE_COLORS: Record<SourceType, string> = {
  mock: THEME.warn,
  http: THEME.accent,
  mcp: '#00b6a5',
  other: THEME.textDim,
}

const TYPE_HINTS: Record<SourceType, string> = {
  mock: '模拟数据，仅供演示，不代表真实业务',
  http: '接口数据，来自实时请求，可信度随接口稳定性',
  mcp: 'MCP 工具数据，来自外部工具返回，请核对口径',
  other: '自定义来源，请自行核对数据口径',
}

/** Normalizes group text to one of the badge kinds; unknown text keeps its raw label. */
function mapSourceType(text: string): SourceType {
  const lower = text.trim().toLowerCase()
  if (/^(mock|demo|sample|sim)/u.test(lower) || /模拟|演示|样例/u.test(text)) return 'mock'
  if (/^(http|https|api|rest)/u.test(lower) || /接口|服务|网关/u.test(text)) return 'http'
  if (/^mcp/u.test(lower) || /工具|tool/u.test(lower)) return 'mcp'
  return 'other'
}

function prepareSources(bound: BoundData, _config: Record<string, unknown>): SourceData {
  const labelField = bound.mapping.label ?? bound.fields[0]
  const groupField = bound.mapping.group ?? bound.fields[1]
  const items: SourceItem[] = bound.rows.map(row => {
    const label = labelField === undefined ? '' : stringify(row[labelField])
    const typeText = groupField === undefined ? '' : stringify(row[groupField])
    return { label, type: mapSourceType(typeText), typeText }
  })
  return { items }
}

function SourceIcon({ type, color }: { type: SourceType; color: string }): ReactElement {
  return (
    <svg width={16} height={16} viewBox="0 0 16 16" style={{ display: 'block', flex: 'none' }}>
      {type === 'mock' && (
        <g fill="none" stroke={color} strokeWidth="1.4">
          <rect x="2" y="3" width="12" height="10" rx="2" />
          <path d="M5 7 L7 9 L5 11" strokeLinecap="round" />
          <path d="M9 11 H11" strokeLinecap="round" />
        </g>
      )}
      {type === 'http' && (
        <g fill="none" stroke={color} strokeWidth="1.4">
          <circle cx="8" cy="8" r="6" />
          <path d="M2 8 H14 M8 2 C5.5 4.5 5.5 11.5 8 14 M8 2 C10.5 4.5 10.5 11.5 8 14" />
        </g>
      )}
      {type === 'mcp' && (
        <g fill="none" stroke={color} strokeWidth="1.4" strokeLinejoin="round">
          <path d="M5 2 L8 5 L11 2 L14 5 L11 8 L14 11 L11 14 L8 11 L5 14 L2 11 L5 8 L2 5 Z" />
          <circle cx="8" cy="8" r="1.6" fill={color} stroke="none" />
        </g>
      )}
      {type === 'other' && (
        <g fill="none" stroke={color} strokeWidth="1.4">
          <circle cx="8" cy="8" r="6" />
          <path d="M8 5 V8.5 M8 11 V11.2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  )
}

export const dataSourceBadge = defineComponent<SourceData>({
  id: 'ui.data-source',
  kind: 'ui',
  source: 'self',
  name: { zh: '数据来源标识', en: 'Data source badge' },
  description: {
    zh: '数据来源组件：来源图标 + 名称 + mock/http/mcp 类型徽章 + 可信度提示，可逐行展示多个来源。',
    en: 'Data source badge with icon, name, mock/http/mcp type badge and trust hint, one row per source.',
  },
  keywords: ['data source', 'badge', 'mock', 'http', 'mcp', '数据来源', '来源', '可信度'],
  version: '1.0.0',
  variants: [{ zh: '带类型徽章', en: 'With type badge' }, { zh: '带可信度提示', en: 'With trust hint' }],
  fields: [
    { key: 'label', label: { zh: '来源名称字段', en: 'Source name field' }, role: 'label', required: true },
    { key: 'group', label: { zh: '来源类型字段（mock/http/mcp）', en: 'Source type field (mock/http/mcp)' }, role: 'group', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showType: { type: 'boolean', title: { zh: '显示类型徽章', en: 'Show type badge' }, default: true },
      showHint: { type: 'boolean', title: { zh: '显示可信度提示', en: 'Show trust hint' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      mockColor: { type: 'color', title: { zh: 'mock 徽章颜色', en: 'Mock badge color' }, default: THEME.warn },
      httpColor: { type: 'color', title: { zh: 'http 徽章颜色', en: 'HTTP badge color' }, default: THEME.accent },
      mcpColor: { type: 'color', title: { zh: 'mcp 徽章颜色', en: 'MCP badge color' }, default: '#00b6a5' },
      textColor: { type: 'color', title: { zh: '来源名颜色', en: 'Name color' }, default: THEME.title },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击来源', en: 'Source click' }, payload: '{ label, group }' },
  ],
  sample: () => ({
    rows: [
      { source: '员工主数据服务', kind: 'http' },
      { source: '人事演示数据集', kind: 'mock' },
      { source: '组织架构 MCP 工具', kind: 'mcp' },
    ],
    mapping: { label: 'source', group: 'kind' },
  }),
  prepare: prepareSources,
  render: ({ data, config, style, emit }) => {
    const showType = config['showType'] !== false
    const showHint = config['showHint'] !== false
    const colorOf = (type: SourceType): string => {
      const custom = style[`${type}Color`]
      return typeof custom === 'string' ? custom : TYPE_COLORS[type]
    }
    const textRaw = style['textColor']
    const textColor = typeof textRaw === 'string' ? textRaw : THEME.title
    if (data.items.length === 0) {
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
          暂无数据来源
        </div>
      )
    }
    return (
      <div
        style={{
          width: '100%', height: '100%', boxSizing: 'border-box', padding: '8px 10px',
          display: 'flex', flexDirection: 'column', gap: 8, overflow: 'auto',
        }}
      >
        {data.items.map((item, index) => {
          const color = colorOf(item.type)
          return (
            <div
              key={`${item.label}-${index}`}
              style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, cursor: 'pointer' }}
              onClick={() => emit('click', { label: item.label, group: item.typeText })}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <SourceIcon type={item.type} color={color} />
                <span
                  style={{
                    flex: 1, minWidth: 0, color: textColor, fontSize: 12,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}
                >
                  {item.label === '' ? '未命名来源' : item.label}
                </span>
                {showType && (
                  <span
                    style={{
                      flex: 'none', fontSize: 10, padding: '1px 8px', borderRadius: 999,
                      border: `1px solid ${color}`, color, whiteSpace: 'nowrap',
                      maxWidth: '40%', boxSizing: 'border-box',
                      overflow: 'hidden', textOverflow: 'ellipsis',
                    }}
                    title={item.type === 'other' ? (item.typeText === '' ? '其他' : item.typeText) : item.type}
                  >
                    {item.type === 'other' ? (item.typeText === '' ? '其他' : item.typeText) : item.type}
                  </span>
                )}
              </div>
              {showHint && (
                <span
                  style={{
                    color: THEME.textDim, fontSize: 11, paddingLeft: 22,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}
                >
                  {TYPE_HINTS[item.type]}
                </span>
              )}
            </div>
          )
        })}
      </div>
    )
  },
})
