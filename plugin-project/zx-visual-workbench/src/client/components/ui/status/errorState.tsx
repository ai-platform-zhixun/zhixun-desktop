import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'

const MONO_STACK = 'Consolas, Menlo, Monaco, "Courier New", monospace'

interface ErrorData {
  title: string
  detail: string
}

function prepareError(bound: BoundData, config: Record<string, unknown>): ErrorData {
  const rawTitle = config['title']
  const detailField = bound.mapping.detail ?? bound.fields[0]
  const row = bound.rows[0] ?? {}
  return {
    title: typeof rawTitle === 'string' && rawTitle !== '' ? rawTitle : '加载失败',
    detail: detailField === undefined ? '' : stringify(row[detailField]),
  }
}

function ErrorIcon({ color }: { color: string }): ReactElement {
  return (
    <svg width={40} height={40} viewBox="0 0 40 40" style={{ display: 'block', flex: 'none' }}>
      <circle cx="20" cy="20" r="17" fill="none" stroke={color} strokeWidth="2.5" />
      <path d="M20 10 L20 23" stroke={color} strokeWidth="3" strokeLinecap="round" />
      <circle cx="20" cy="29" r="2" fill={color} />
    </svg>
  )
}

export const errorState = defineComponent<ErrorData>({
  id: 'ui.error',
  kind: 'ui',
  source: 'self',
  name: { zh: '错误提示', en: 'Error state' },
  description: {
    zh: '错误提示组件：错误图标 + 标题 + 等宽字体错误详情 + 可选重试按钮，重试发出 update 事件。',
    en: 'Error state with icon, title, monospace error detail and an optional retry button emitting update.',
  },
  keywords: ['error', 'failure', 'retry', '错误', '异常', '失败', '重试'],
  version: '1.0.0',
  variants: [{ zh: '带错误详情', en: 'With detail' }, { zh: '带重试按钮', en: 'With retry' }],
  fields: [
    { key: 'detail', label: { zh: '错误详情字段', en: 'Error detail field' }, role: 'detail', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      title: { type: 'string', title: { zh: '错误标题', en: 'Error title' }, default: '加载失败' },
      showDetail: { type: 'boolean', title: { zh: '显示错误详情', en: 'Show detail' }, default: true },
      retryable: { type: 'boolean', title: { zh: '显示重试按钮', en: 'Retryable' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '按钮强调色', en: 'Button accent' }, default: THEME.accent },
      dangerColor: { type: 'color', title: { zh: '错误颜色', en: 'Error color' }, default: THEME.danger },
      titleColor: { type: 'color', title: { zh: '标题颜色', en: 'Title color' }, default: THEME.title },
    },
  },
  events: [
    { type: 'update', label: { zh: '点击重试', en: 'Retry click' }, payload: '{ retry: true }' },
  ],
  sample: () => ({
    rows: [{ message: 'HTTP 504 Gateway Timeout: upstream /api/metrics did not respond within 10000ms (request id: req-7f31a2)' }],
    mapping: { detail: 'message' },
  }),
  prepare: prepareError,
  render: ({ data, config, style, emit }) => {
    const accentRaw = style['accent']
    const dangerRaw = style['dangerColor']
    const titleRaw = style['titleColor']
    const accent = typeof accentRaw === 'string' ? accentRaw : THEME.accent
    const danger = typeof dangerRaw === 'string' ? dangerRaw : THEME.danger
    const titleColor = typeof titleRaw === 'string' ? titleRaw : THEME.title
    const showDetail = config['showDetail'] !== false
    const retryable = config['retryable'] !== false
    return (
      <div
        style={{
          width: '100%', height: '100%', boxSizing: 'border-box', padding: 14,
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          gap: 10, textAlign: 'center', overflow: 'auto',
        }}
      >
        <ErrorIcon color={danger} />
        <span
          style={{
            color: titleColor, fontSize: 14, fontWeight: 600,
            maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}
        >
          {data.title}
        </span>
        {showDetail && (
          <div
            style={{
              width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: 8,
              border: `1px solid ${THEME.cardBorder}`, background: THEME.card,
              color: danger, fontFamily: MONO_STACK, fontSize: 11, lineHeight: 1.6,
              textAlign: 'left', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
              maxHeight: 120, overflow: 'auto',
            }}
          >
            {data.detail === '' ? '未知错误：没有返回错误详情' : data.detail}
          </div>
        )}
        {retryable && (
          <button
            type="button"
            onClick={() => emit('update', { retry: true })}
            style={{
              padding: '6px 22px', borderRadius: 16, cursor: 'pointer',
              border: `1px solid ${accent}`, background: accent, color: '#0c0f14', fontSize: 12, fontWeight: 600,
            }}
          >
            重试
          </button>
        )}
      </div>
    )
  },
})
