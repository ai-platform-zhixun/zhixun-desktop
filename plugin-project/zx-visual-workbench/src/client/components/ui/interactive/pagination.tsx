import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { ComponentRenderProps } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME, FONT_STACK } from '../../../registry/toolkit'

interface PageData {
  entries: string[]
  total: number
}

/** Collects entry labels from the mapped label column, one entry per row. */
function preparePage(bound: BoundData, _config: Record<string, unknown>): PageData {
  const field = bound.mapping.label ?? bound.fields[0]
  const entries: string[] = []
  if (field !== undefined) {
    for (const row of bound.rows) entries.push(stringify(row[field]))
  }
  return { entries, total: entries.length }
}

/** First, last and neighbouring page numbers with gap markers, stable and bounded. */
function pageWindow(current: number, count: number): Array<number | 'gap'> {
  const wanted = new Set<number>([1, count, current - 1, current, current + 1])
  const pages = [...wanted].filter(page => page >= 1 && page <= count).sort((a, b) => a - b)
  const out: Array<number | 'gap'> = []
  let previous = 0
  for (const page of pages) {
    if (previous !== 0 && page - previous > 1) out.push('gap')
    out.push(page)
    previous = page
  }
  return out
}

function PaginationView({ data, config, style, emit, filter }: ComponentRenderProps<PageData>): ReactElement {
  const showSizer = config['showSizer'] !== false
  const showTotal = config['showTotal'] !== false
  const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
  const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 13
  const configSize = typeof config['pageSize'] === 'number' && config['pageSize'] > 0
    ? Math.trunc(config['pageSize'])
    : 10
  const incomingPage = typeof filter['page'] === 'number' || typeof filter['page'] === 'string'
    ? Math.max(1, Math.trunc(Number(filter['page'])) || 1)
    : 0
  // A routed page filter is honored on first paint; effects only keep later updates in sync.
  const [page, setPage] = useState(incomingPage > 0 ? incomingPage : 1)
  const [pageSize, setPageSize] = useState(configSize)

  // Sync the current page when the interaction table routes a page filter here.
  useEffect(() => {
    if (incomingPage > 0) setPage(incomingPage)
  }, [incomingPage])

  const count = Math.max(1, Math.ceil(data.total / pageSize))
  const current = Math.min(page, count)
  const start = (current - 1) * pageSize
  const visible = data.entries.slice(start, start + pageSize)

  const goto = (next: number): void => {
    const clamped = Math.min(Math.max(1, next), count)
    setPage(clamped)
    emit('update', { page: clamped })
  }

  const navButton = (label: string, onClick: () => void, disabled: boolean): ReactElement => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: '3px 9px', borderRadius: 6, border: `1px solid ${THEME.cardBorder}`,
        background: 'transparent', color: disabled ? THEME.textDim : THEME.text,
        fontSize: fontSize - 1, cursor: disabled ? 'default' : 'pointer', fontFamily: 'inherit', flex: 'none',
      }}
    >
      {label}
    </button>
  )

  return (
    <div
      style={{
        display: 'flex', flexDirection: 'column', gap: 8, width: '100%', height: '100%',
        boxSizing: 'border-box', padding: 10, overflow: 'hidden', fontFamily: FONT_STACK,
      }}
    >
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
        {data.entries.length === 0 && (
          <div style={{ color: THEME.textDim, fontSize: 12, padding: '12px 4px', textAlign: 'center' }}>暂无数据</div>
        )}
        {visible.map((entry, index) => (
          <div
            key={`${start + index}-${entry}`}
            style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 6,
              background: THEME.card, border: `1px solid ${THEME.cardBorder}`,
            }}
          >
            <span style={{ color: THEME.textDim, fontSize: 10, width: 20, flex: 'none', textAlign: 'right' }}>
              {start + index + 1}
            </span>
            <span
              style={{
                flex: 1, minWidth: 0, color: THEME.text, fontSize: fontSize - 1,
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}
            >
              {entry}
            </span>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', flex: 'none' }}>
        {navButton('上一页', () => goto(current - 1), current <= 1)}
        {pageWindow(current, count).map((item, index) =>
          item === 'gap' ? (
            <span key={`gap-${index}`} style={{ color: THEME.textDim, fontSize: fontSize - 1, flex: 'none' }}>…</span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => goto(item)}
              style={{
                minWidth: 26, padding: '3px 7px', borderRadius: 6, flex: 'none', fontFamily: 'inherit',
                border: `1px solid ${item === current ? accent : THEME.cardBorder}`,
                background: item === current ? accent : 'transparent',
                color: item === current ? '#ffffff' : THEME.text, fontSize: fontSize - 1, cursor: 'pointer',
              }}
            >
              {item}
            </button>
          ),
        )}
        {navButton('下一页', () => goto(current + 1), current >= count)}
        {showSizer && (
          <select
            value={pageSize}
            onChange={event => {
              const next = Math.max(1, Math.trunc(Number(event.target.value)) || configSize)
              setPageSize(next)
              setPage(1)
              emit('update', { page: 1, pageSize: next })
            }}
            style={{
              padding: '3px 6px', borderRadius: 6, border: `1px solid ${THEME.cardBorder}`,
              background: THEME.bg, color: THEME.text, fontSize: fontSize - 1,
              fontFamily: 'inherit', colorScheme: 'dark', flex: 'none',
            }}
          >
            {[10, 20, 50, 100].map(size => (
              <option key={size} value={size}>{size} 条/页</option>
            ))}
          </select>
        )}
        {showTotal && (
          <span style={{ color: THEME.textDim, fontSize: fontSize - 1, flex: 'none' }}>共 {data.total} 条</span>
        )}
      </div>
    </div>
  )
}

export const pagination = defineComponent<PageData>({
  id: 'ui.pagination',
  kind: 'ui',
  source: 'self',
  name: { zh: '分页', en: 'Pagination' },
  description: {
    zh: '分页组件：页码窗口、上下翻页、每页条数与总数展示，翻页时切片显示自身条目并输出页码更新事件。',
    en: 'Pagination with a page-number window, prev/next, page-size selector and total count, slicing its own entries on page change.',
  },
  keywords: ['pagination', 'paging', '分页', '翻页', '页码'],
  version: '1.0.0',
  variants: [{ zh: '带每页条数', en: 'With sizer' }, { zh: '仅页码', en: 'Pages only' }],
  fields: [
    { key: 'label', label: { zh: '条目字段', en: 'Entry field' }, role: 'label', required: true, multiple: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      pageSize: { type: 'number', title: { zh: '每页条数', en: 'Page size' }, default: 10, min: 1, max: 200 },
      showSizer: { type: 'boolean', title: { zh: '显示每页条数选择', en: 'Show page-size selector' }, default: true },
      showTotal: { type: 'boolean', title: { zh: '显示总条数', en: 'Show total count' }, default: true },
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
    { type: 'update', label: { zh: '翻页更新', en: 'Page update' }, payload: '{ page, pageSize? }' },
  ],
  sample: () => ({
    rows: [
      { title: '数据治理规范评审' }, { title: '指标平台需求对齐' }, { title: '实时数仓容量规划' },
      { title: '数据质量规则梳理' }, { title: '权限模型方案评审' }, { title: '标签体系一期上线' },
      { title: '报表性能压测' }, { title: '元数据采集接入' }, { title: '血缘分析试点' },
      { title: '数据地图改版' }, { title: '指标口径统一' }, { title: '画像标签迁移' },
      { title: '调度平台升级' }, { title: '数据安全审计' }, { title: '湖仓分层设计' },
      { title: '实时指标对账' }, { title: '宽表重构评估' }, { title: '自助分析培训' },
      { title: '埋点规范宣贯' }, { title: '成本分摊核算' }, { title: '备份恢复演练' },
      { title: '接口限流调整' }, { title: '年度数据规划' },
    ],
    mapping: { label: 'title' },
  }),
  prepare: preparePage,
  render: props => <PaginationView {...props} />,
})
