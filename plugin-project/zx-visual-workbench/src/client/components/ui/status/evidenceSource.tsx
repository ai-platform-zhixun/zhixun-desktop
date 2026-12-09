import { useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'

type Confidence = 'high' | 'medium' | 'low' | 'unknown'

interface EvidenceItem {
  label: string
  excerpt: string
  confidence: Confidence
  confidenceText: string
}

interface EvidenceData {
  items: EvidenceItem[]
}

const CONFIDENCE_COLORS: Record<Confidence, string> = {
  high: THEME.ok,
  medium: THEME.warn,
  low: THEME.danger,
  unknown: THEME.textDim,
}

const CONFIDENCE_LABELS: Record<Confidence, string> = {
  high: '高置信',
  medium: '中置信',
  low: '低置信',
  unknown: '未标注',
}

/** Maps confidence text or numeric score (0-1 / 0-100) to a marker level. */
function mapConfidence(text: string): Confidence {
  const trimmed = text.trim()
  const numeric = Number(trimmed)
  if (trimmed !== '' && Number.isFinite(numeric)) {
    const ratio = numeric > 1 ? numeric / 100 : numeric
    return ratio >= 0.75 ? 'high' : ratio >= 0.45 ? 'medium' : 'low'
  }
  if (/高|high|strong|可靠|可信/u.test(trimmed)) return 'high'
  if (/低|low|弱|可疑|不确定/u.test(trimmed)) return 'low'
  if (/中|medium|一般|待定/u.test(trimmed)) return 'medium'
  return trimmed === '' ? 'unknown' : 'medium'
}

function prepareEvidence(bound: BoundData, _config: Record<string, unknown>): EvidenceData {
  const labelField = bound.mapping.label ?? bound.fields[0]
  const detailField = bound.mapping.detail ?? bound.fields[1]
  const groupField = bound.mapping.group ?? bound.fields[2]
  const items: EvidenceItem[] = bound.rows.map(row => {
    const confidenceText = groupField === undefined ? '' : stringify(row[groupField])
    return {
      label: labelField === undefined ? '' : stringify(row[labelField]),
      excerpt: detailField === undefined ? '' : stringify(row[detailField]),
      confidence: mapConfidence(confidenceText),
      confidenceText,
    }
  })
  return { items }
}

function EvidenceView({ data, config, style, emit }: {
  data: EvidenceData
  config: Record<string, unknown>
  style: Record<string, unknown>
  emit: (type: 'expand' | 'collapse', payload: Record<string, unknown>) => void
}): ReactElement {
  const [expanded, setExpanded] = useState<number[]>([])
  const collapsible = config['collapsible'] !== false
  const showConfidence = config['showConfidence'] !== false
  const accentRaw = style['accent']
  const accent = typeof accentRaw === 'string' ? accentRaw : THEME.accent
  const colorOf = (confidence: Confidence): string => {
    const custom = style[`${confidence}Color`]
    return typeof custom === 'string' ? custom : CONFIDENCE_COLORS[confidence]
  }
  if (data.items.length === 0) {
    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
        暂无证据来源
      </div>
    )
  }
  const toggle = (index: number, label: string): void => {
    const isOpen = expanded.includes(index)
    setExpanded(isOpen ? expanded.filter(item => item !== index) : [...expanded, index])
    emit(isOpen ? 'collapse' : 'expand', { label, index })
  }
  return (
    <div
      style={{
        width: '100%', height: '100%', boxSizing: 'border-box', padding: '8px 10px',
        display: 'flex', flexDirection: 'column', gap: 8, overflow: 'auto',
      }}
    >
      {data.items.map((item, index) => {
        const isOpen = !collapsible || expanded.includes(index)
        const confColor = colorOf(item.confidence)
        return (
          <div
            key={`${item.label}-${index}`}
            style={{ display: 'flex', flexDirection: 'column', gap: 5, minWidth: 0, borderLeft: `2px solid ${confColor}`, paddingLeft: 8 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              <span
                style={{
                  flex: 1, minWidth: 0, color: THEME.title, fontSize: 12, fontWeight: 600,
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}
              >
                {item.label === '' ? '未命名来源' : item.label}
              </span>
              {showConfidence && (
                <span
                  style={{
                    flex: 'none', fontSize: 10, padding: '1px 7px', borderRadius: 999,
                    border: `1px solid ${confColor}`, color: confColor, whiteSpace: 'nowrap',
                  }}
                  title={item.confidenceText === '' ? undefined : item.confidenceText}
                >
                  {CONFIDENCE_LABELS[item.confidence]}
                </span>
              )}
            </div>
            <div
              style={{
                color: THEME.text, fontSize: 11, lineHeight: 1.6, background: THEME.card,
                border: `1px solid ${THEME.cardBorder}`, borderRadius: 6, padding: '6px 8px',
                whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                maxHeight: isOpen ? 160 : 34, overflow: 'auto',
              }}
            >
              {item.excerpt === '' ? '暂无摘录内容' : item.excerpt}
            </div>
            {collapsible && (
              <button
                type="button"
                onClick={() => toggle(index, item.label)}
                style={{
                  alignSelf: 'flex-start', padding: 0, border: 'none', background: 'transparent',
                  color: accent, fontSize: 11, cursor: 'pointer',
                }}
              >
                {isOpen ? '收起原文' : '展开原文'}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}

export const evidenceSource = defineComponent<EvidenceData>({
  id: 'ui.evidence',
  kind: 'ui',
  source: 'self',
  name: { zh: '证据来源', en: 'Evidence source' },
  description: {
    zh: '证据条目组件：来源 + 摘录 + 置信标记 + 展开/收起原文，逐条展示结论支撑材料并发出 expand/collapse 事件。',
    en: 'Evidence list with source, excerpt, confidence marker and expand/collapse of the full text, emitting expand/collapse events.',
  },
  keywords: ['evidence', 'source', 'citation', 'confidence', '证据', '来源', '摘录', '置信'],
  version: '1.0.0',
  variants: [{ zh: '带置信标记', en: 'With confidence marker' }, { zh: '可展开原文', en: 'Expandable excerpt' }],
  fields: [
    { key: 'label', label: { zh: '来源字段', en: 'Source field' }, role: 'label', required: true },
    { key: 'detail', label: { zh: '摘录字段', en: 'Excerpt field' }, role: 'detail', required: true },
    { key: 'group', label: { zh: '置信字段（高/中/低或 0-1 分值）', en: 'Confidence field (high/medium/low or 0-1 score)' }, role: 'group', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showConfidence: { type: 'boolean', title: { zh: '显示置信标记', en: 'Show confidence marker' }, default: true },
      collapsible: { type: 'boolean', title: { zh: '允许展开/收起原文', en: 'Collapsible excerpt' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色（展开按钮）', en: 'Accent (expand button)' }, default: THEME.accent },
      highColor: { type: 'color', title: { zh: '高置信颜色', en: 'High confidence color' }, default: THEME.ok },
      mediumColor: { type: 'color', title: { zh: '中置信颜色', en: 'Medium confidence color' }, default: THEME.warn },
      lowColor: { type: 'color', title: { zh: '低置信颜色', en: 'Low confidence color' }, default: THEME.danger },
    },
  },
  events: [
    { type: 'expand', label: { zh: '展开原文', en: 'Expand excerpt' }, payload: '{ label, index }' },
    { type: 'collapse', label: { zh: '收起原文', en: 'Collapse excerpt' }, payload: '{ label, index }' },
  ],
  sample: () => ({
    rows: [
      {
        source: '2026 年度人才盘点报告（第 3 章）',
        excerpt: '“核心岗位高潜人才占比 18.6%，较上年提升 2.4 个百分点，其中技术序列增幅最大。”',
        confidence: '高',
      },
      {
        source: 'HR 系统晋升记录',
        excerpt: '“近 12 个月内共发生晋升 143 人次，技术与产品序列合计占比 67%。”',
        confidence: '0.72',
      },
      {
        source: '访谈纪要（部门经理口径）',
        excerpt: '“部分团队反馈晋升节奏偏慢，年轻骨干保留压力较大，需结合薪酬盘点进一步核实。”',
        confidence: '低',
      },
    ],
    mapping: { label: 'source', detail: 'excerpt', group: 'confidence' },
  }),
  prepare: prepareEvidence,
  render: props => <EvidenceView data={props.data} config={props.config} style={props.style} emit={props.emit} />,
})
