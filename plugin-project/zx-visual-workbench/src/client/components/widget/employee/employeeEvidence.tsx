import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'
import { tag } from '../../ui/info/tag'
import { statusIndicator } from '../../ui/info/statusIndicator'

type EvidenceStatus = ReturnType<typeof statusIndicator.prepare>['items'][number]['status']

interface EvidenceItem {
  source: string
  excerpt: string
  confidence: string
  status: EvidenceStatus
  time: string
}

interface EmployeeEvidenceData {
  items: EvidenceItem[]
}

/** Confidence text maps to a status color: verified strong, pending weak, conflicting risky. */
function confidenceStatus(text: string): EvidenceStatus {
  if (/风险|冲突|矛盾|失效|造假|不可信/.test(text)) return 'danger'
  if (/低|待|存疑|观察|弱|疑似/.test(text)) return 'warn'
  if (/高|强|已验证|确认|可靠/.test(text)) return 'ok'
  if (/离职|停用|关闭|中止|冻结/.test(text)) return 'idle'
  return 'info'
}

function prepareEmployeeEvidence(bound: BoundData, _config: Record<string, unknown>): EmployeeEvidenceData {
  const sourceField = bound.mapping.label
  const excerptField = bound.mapping.detail
  const confidenceField = bound.mapping.group
  const timeField = bound.mapping.time
  const items: EvidenceItem[] = []
  for (const row of bound.rows) {
    const source = sourceField === undefined ? '' : stringify(row[sourceField])
    const excerpt = excerptField === undefined ? '' : stringify(row[excerptField])
    const confidence = confidenceField === undefined ? '' : stringify(row[confidenceField])
    const time = timeField === undefined ? '' : stringify(row[timeField])
    if (source === '' && excerpt === '') continue
    items.push({ source, excerpt, confidence, status: confidenceStatus(confidence), time })
  }
  return { items }
}

export const employeeEvidence = defineComponent<EmployeeEvidenceData>({
  id: 'widget.employee-evidence',
  kind: 'widget',
  source: 'self',
  name: { zh: '数据证据控件', en: 'Employee evidence widget' },
  description: {
    zh: '员工画像数据证据列表：来源徽章 + 摘录 + 置信标记 + 时间，条目可展开收起查看完整摘录，支持点击与展开事件。',
    en: 'Evidence list for employee profiles: source badge, excerpt, confidence marker and time per entry, with expandable full excerpts and expand / collapse / click events.',
  },
  keywords: ['employee', 'evidence', '证据', '来源', '置信', '摘录'],
  version: '1.0.0',
  variants: [{ zh: '折叠列表', en: 'Collapsible list' }, { zh: '全部展开', en: 'All expanded' }],
  fields: [
    { key: 'label', label: { zh: '来源字段', en: 'Source field' }, role: 'label', required: true },
    { key: 'detail', label: { zh: '摘录字段', en: 'Excerpt field' }, role: 'detail', required: true },
    { key: 'group', label: { zh: '置信字段', en: 'Confidence field' }, role: 'group', required: false },
    { key: 'time', label: { zh: '时间字段', en: 'Time field' }, role: 'time', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      defaultExpanded: { type: 'boolean', title: { zh: '默认全部展开', en: 'Expand all by default' }, default: false },
      showSourceBadge: { type: 'boolean', title: { zh: '显示来源徽章', en: 'Show source badge' }, default: true },
      showConfidence: { type: 'boolean', title: { zh: '显示置信标记', en: 'Show confidence marker' }, default: true },
      collapsedLines: { type: 'number', title: { zh: '折叠行数', en: 'Collapsed lines' }, default: 2, min: 1, max: 6, step: 1 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      excerptColor: { type: 'color', title: { zh: '摘录颜色', en: 'Excerpt color' }, default: THEME.text },
    },
  },
  events: [
    { type: 'expand', label: { zh: '展开条目', en: 'Expand entry' }, payload: '{ source, time }' },
    { type: 'collapse', label: { zh: '收起条目', en: 'Collapse entry' }, payload: '{ source, time }' },
    { type: 'click', label: { zh: '点击条目', en: 'Entry click' }, payload: '{ source, confidence, time }' },
  ],
  sample: () => ({
    rows: [
      {
        source: 'HR 系统',
        excerpt: '2025-03 晋升技术总监，晋升审批链完整：部门负责人、HRBP、CTO 三级审批通过，职级由 P6+ 调整为 P7。',
        confidence: '高置信',
        time: '2025-03-15',
      },
      {
        source: '绩效系统',
        excerpt: '2024 年度绩效 A（前 10%），近三个季度绩效得分 88.5/91.2/93.6，趋势持续上行。',
        confidence: '高置信',
        time: '2025-01-20',
      },
      {
        source: '项目周报',
        excerpt: '主导指标中台建设项目，四个里程碑全部按期交付，统一指标口径 320+，服务 20 余个分析场景。',
        confidence: '中置信',
        time: '2025-06-30',
      },
      {
        source: '同行评议',
        excerpt: '跨部门协作评价良好，团队反馈其技术判断力强；部分评议提到项目优先级沟通可以更及时。',
        confidence: '中置信',
        time: '2025-05-12',
      },
      {
        source: '外部调研',
        excerpt: '疑似参与某开源数据治理项目并贡献核心模块，尚未与本人核实，待补充维护者确认记录。',
        confidence: '待核实',
        time: '2025-07-08',
      },
    ],
    mapping: { label: 'source', detail: 'excerpt', group: 'confidence', time: 'time' },
  }),
  prepare: prepareEmployeeEvidence,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const defaultExpanded = config['defaultExpanded'] === true
    const [openIds, setOpenIds] = useState<number[]>(() => (defaultExpanded ? data.items.map((_, index) => index) : []))
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const excerptColor = typeof style['excerptColor'] === 'string' ? (style['excerptColor'] as string) : THEME.text
    const showSourceBadge = config['showSourceBadge'] !== false
    const showConfidence = config['showConfidence'] !== false
    const collapsedLines = Math.max(1, Math.min(6, typeof config['collapsedLines'] === 'number' ? Math.round(config['collapsedLines']) : 2))
    const quietEmit = (type: Parameters<typeof emit>[0], payload: Parameters<typeof emit>[1]): void => {
      if (type === 'filter' || type === 'hover' || type === 'update') return
      emit(type, payload)
    }
    // Per-item tag chips render without the widget filter to avoid one clear chip per item.
    const active = typeof filter['category'] === 'string' && filter['category'] !== '' ? (filter['category'] as string) : undefined
    const toggle = (index: number, item: EvidenceItem): void => {
      const opening = !openIds.includes(index)
      setOpenIds(previous => (opening ? [...previous, index] : previous.filter(id => id !== index)))
      emit(opening ? 'expand' : 'collapse', { source: item.source, time: item.time })
    }
    const allOpen = data.items.length > 0 && openIds.length === data.items.length
    if (data.items.length === 0) {
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
          暂无数据
        </div>
      )
    }
    return (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', boxSizing: 'border-box', padding: '10px 12px', background: THEME.bg, gap: 8, overflowY: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 'none' }}>
          <span style={{ color: THEME.title, fontSize: 14, fontWeight: 600 }}>数据证据</span>
          <span style={{ color: THEME.textDim, fontSize: 11 }}>共 {data.items.length} 条</span>
          <button
            onClick={() => {
              setOpenIds(allOpen ? [] : data.items.map((_, index) => index))
              emit(allOpen ? 'collapse' : 'expand', { source: '*', time: '' })
            }}
            style={{ marginLeft: 'auto', border: `1px solid ${THEME.cardBorder}`, background: 'transparent', color: THEME.text, borderRadius: 10, fontSize: 11, padding: '2px 10px', cursor: 'pointer' }}
          >
            {allOpen ? '全部收起' : '全部展开'}
          </button>
          {clearFilter !== undefined && Object.keys(filter).length > 0 && (
            <button
              onClick={() => clearFilter()}
              style={{ border: `1px solid ${accent}66`, background: `${accent}1f`, color: accent, borderRadius: 10, fontSize: 11, padding: '2px 10px', cursor: 'pointer' }}
            >
              清除筛选 ×
            </button>
          )}
        </div>
        {data.items.map((item, index) => {
          const open = openIds.includes(index)
          const lit = active === undefined || active === item.source || active === item.confidence
          return (
            <div
              key={`${item.source}-${item.time}-${index}`}
              style={{
                border: `1px solid ${open ? `${accent}55` : THEME.cardBorder}`, borderRadius: 8,
                background: THEME.card, padding: '10px 12px', flex: 'none', cursor: 'pointer',
                opacity: lit ? 1 : 0.45,
              }}
              onClick={() => emit('click', { source: item.source, confidence: item.confidence, time: item.time })}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                {showSourceBadge && (
                  <div style={{ width: 120, flex: 'none' }}>
                    {tag.render({
                      data: { tags: [{ value: item.source === '' ? '未知来源' : item.source, group: item.confidence }] },
                      config: { variant: 'soft', closable: false, maxTags: 1 },
                      style: { fontSize: 11 },
                      width: 120,
                      height: 24,
                      emit: quietEmit,
                      filter: {},
                      clearFilter,
                    })}
                  </div>
                )}
                {showConfidence && item.confidence !== '' && (
                  <div style={{ width: 92, flex: 'none' }}>
                    {statusIndicator.render({
                      data: { items: [{ label: item.confidence, group: '', status: item.status }] },
                      config: { showLabel: true, pulse: false, size: 8, status: 'info' },
                      style: {},
                      width: 92,
                      height: 24,
                      emit: quietEmit,
                      filter: {},
                      clearFilter,
                    })}
                  </div>
                )}
                <span style={{ color: THEME.textDim, fontSize: 11, marginLeft: 'auto', flex: 'none' }}>{item.time}</span>
                <button
                  onClick={event => {
                    event.stopPropagation()
                    toggle(index, item)
                  }}
                  style={{
                    border: 'none', background: 'transparent', cursor: 'pointer', padding: 2, flex: 'none',
                    transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s ease',
                  }}
                  aria-label={open ? '收起' : '展开'}
                >
                  <svg width={12} height={12} viewBox="0 0 12 12">
                    <path d="M4 2.5 L8.5 6 L4 9.5" fill="none" stroke={accent} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
              <div
                style={{
                  color: excerptColor, fontSize: 12, lineHeight: 1.6, marginTop: 8, wordBreak: 'break-word',
                  ...(open
                    ? {}
                    : {
                        display: '-webkit-box',
                        WebkitLineClamp: collapsedLines,
                        WebkitBoxOrient: 'vertical' as const,
                        overflow: 'hidden',
                      }),
                }}
              >
                {item.excerpt === '' ? '（无摘录）' : item.excerpt}
              </div>
            </div>
          )
        })}
        <span style={{ color: THEME.textDim, fontSize: 11, flex: 'none' }}>
          置信标记由来源可信度映射：高置信/中置信/待核实
        </span>
      </div>
    )
  },
})
