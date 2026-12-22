import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'

type FileKind = 'pdf' | 'doc' | 'sheet' | 'slide' | 'image' | 'archive' | 'code' | 'text' | 'other'

interface AttachmentItem {
  name: string
  bytes: number
  kind: FileKind
  typeText: string
}

interface AttachmentData {
  items: AttachmentItem[]
  hidden: number
}

const KIND_COLORS: Record<FileKind, string> = {
  pdf: '#f86b12',
  doc: '#2879ef',
  sheet: '#00c653',
  slide: '#f86b12',
  image: '#8a4cf0',
  archive: '#ff9d00',
  code: '#00b6a5',
  text: '#94a3b8',
  other: '#94a3b8',
}

const KIND_BADGES: Record<FileKind, string> = {
  pdf: 'PDF',
  doc: 'DOC',
  sheet: 'XLS',
  slide: 'PPT',
  image: 'IMG',
  archive: 'ZIP',
  code: 'CODE',
  text: 'TXT',
  other: 'FILE',
}

/** Detects the file kind from the type field first, then the file extension. */
function mapFileKind(name: string, typeText: string): FileKind {
  const type = typeText.trim().toLowerCase()
  if (/pdf/u.test(type)) return 'pdf'
  if (/doc|word/u.test(type)) return 'doc'
  if (/xls|sheet|excel|csv/u.test(type)) return 'sheet'
  if (/ppt|slide/u.test(type)) return 'slide'
  if (/img|image|png|jpg|jpeg|gif|webp|图/u.test(type)) return 'image'
  if (/zip|rar|tar|gz|archive|压缩/u.test(type)) return 'archive'
  if (/code|script|代码|js|ts|java|py/u.test(type)) return 'code'
  if (/txt|text|文本|md/u.test(type)) return 'text'
  const ext = /\.([a-z0-9]+)$/iu.exec(name.trim())?.[1] ?? ''
  if (ext === 'pdf') return 'pdf'
  if (ext === 'doc' || ext === 'docx') return 'doc'
  if (ext === 'xls' || ext === 'xlsx' || ext === 'csv') return 'sheet'
  if (ext === 'ppt' || ext === 'pptx') return 'slide'
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) return 'image'
  if (['zip', 'rar', 'tar', 'gz', '7z'].includes(ext)) return 'archive'
  if (['js', 'ts', 'tsx', 'jsx', 'java', 'py', 'go', 'rs', 'json', 'yml', 'yaml', 'sql'].includes(ext)) return 'code'
  if (['txt', 'md', 'log'].includes(ext)) return 'text'
  return 'other'
}

function parseBytes(value: unknown): number {
  const num = Number(value)
  return Number.isFinite(num) && num >= 0 ? num : 0
}

/** Deterministic byte formatting in binary units. */
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`
}

function clampInt(value: unknown, fallback: number, low: number, high: number): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : fallback
  return Math.min(high, Math.max(low, num))
}

function prepareAttachments(bound: BoundData, config: Record<string, unknown>): AttachmentData {
  const labelField = bound.mapping.label ?? bound.fields[0]
  const valueField = bound.mapping.value ?? bound.fields[1]
  const groupField = bound.mapping.group ?? bound.fields[2]
  const items: AttachmentItem[] = bound.rows.map(row => {
    const name = labelField === undefined ? '' : stringify(row[labelField])
    const typeText = groupField === undefined ? '' : stringify(row[groupField])
    return {
      name,
      bytes: valueField === undefined ? 0 : parseBytes(row[valueField]),
      kind: mapFileKind(name, typeText),
      typeText,
    }
  })
  const limit = clampInt(config['maxItems'], 5, 1, 50)
  return { items: items.slice(0, limit), hidden: Math.max(0, items.length - limit) }
}

function FileIcon({ kind, color }: { kind: FileKind; color: string }): ReactElement {
  return (
    <svg width={22} height={26} viewBox="0 0 22 26" style={{ display: 'block', flex: 'none' }}>
      <path d="M2 2 H14 L20 8 V24 H2 Z" fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M14 2 V8 H20" fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
      <text x="11" y="19" textAnchor="middle" fontSize="6.5" fontWeight="700" fill={color} fontFamily="inherit">
        {KIND_BADGES[kind]}
      </text>
    </svg>
  )
}

export const fileAttachment = defineComponent<AttachmentData>({
  id: 'ui.attachment',
  kind: 'ui',
  source: 'self',
  name: { zh: '文件附件', en: 'File attachment' },
  description: {
    zh: '附件行组件：按类型着色的文件图标 + 名称 + 大小 + 查看/下载按钮，点击发出 navigate 事件并带上文件名。',
    en: 'Attachment rows with type-colored file icon, name, size and view/download buttons, emitting navigate with the file name.',
  },
  keywords: ['attachment', 'file', 'download', '附件', '文件', '下载'],
  version: '1.0.0',
  variants: [{ zh: '带大小', en: 'With size' }, { zh: '带操作按钮', en: 'With actions' }],
  fields: [
    { key: 'label', label: { zh: '文件名字段', en: 'File name field' }, role: 'label', required: true },
    { key: 'value', label: { zh: '大小字段（字节）', en: 'Size field (bytes)' }, role: 'value', required: false },
    { key: 'group', label: { zh: '文件类型字段', en: 'File type field' }, role: 'group', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showSize: { type: 'boolean', title: { zh: '显示文件大小', en: 'Show size' }, default: true },
      showActions: { type: 'boolean', title: { zh: '显示操作按钮', en: 'Show actions' }, default: true },
      maxItems: { type: 'number', title: { zh: '最多显示条数', en: 'Max items' }, default: 5, min: 1, max: 50, step: 1 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '按钮强调色', en: 'Button accent' }, default: THEME.accent },
      textColor: { type: 'color', title: { zh: '文件名颜色', en: 'File name color' }, default: THEME.title },
    },
  },
  events: [
    { type: 'navigate', label: { zh: '查看/下载附件', en: 'View or download attachment' }, payload: '{ file, action }' },
  ],
  sample: () => ({
    rows: [
      { filename: '2026 年度人才盘点报告.pdf', size: 2_411_724, kind: 'pdf' },
      { filename: '晋升明细表.xlsx', size: 186_368, kind: 'excel' },
      { filename: '组织架构图.png', size: 843_281, kind: 'image' },
      { filename: '访谈纪要.docx', size: 52_736, kind: 'word' },
    ],
    mapping: { label: 'filename', value: 'size', group: 'kind' },
  }),
  prepare: prepareAttachments,
  render: ({ data, config, style, emit }) => {
    const accentRaw = style['accent']
    const textRaw = style['textColor']
    const accent = typeof accentRaw === 'string' ? accentRaw : THEME.accent
    const textColor = typeof textRaw === 'string' ? textRaw : THEME.title
    const showSize = config['showSize'] !== false
    const showActions = config['showActions'] !== false
    if (data.items.length === 0) {
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
          暂无附件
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
        {data.items.map((item, index) => (
          <div
            key={`${item.name}-${index}`}
            style={{
              display: 'flex', alignItems: 'center', gap: 8, minWidth: 0,
              padding: '6px 8px', borderRadius: 8, border: `1px solid ${THEME.cardBorder}`, background: THEME.card,
            }}
          >
            <FileIcon kind={item.kind} color={KIND_COLORS[item.kind]} />
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span
                title={item.name}
                style={{
                  color: textColor, fontSize: 12,
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}
              >
                {item.name === '' ? '未命名文件' : item.name}
              </span>
              {showSize && (
                <span
                  style={{
                    color: THEME.textDim, fontSize: 11, whiteSpace: 'nowrap', maxWidth: '100%',
                    overflow: 'hidden', textOverflow: 'ellipsis',
                  }}
                >
                  {KIND_BADGES[item.kind]} · {formatBytes(item.bytes)}
                </span>
              )}
            </div>
            {showActions && (
              <div style={{ flex: 'none', display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  onClick={() => emit('navigate', { file: item.name, action: 'view' })}
                  style={{
                    padding: '3px 10px', borderRadius: 12, cursor: 'pointer', fontSize: 11,
                    border: `1px solid ${accent}`, background: 'transparent', color: accent,
                  }}
                >
                  查看
                </button>
                <button
                  type="button"
                  onClick={() => emit('navigate', { file: item.name, action: 'download' })}
                  style={{
                    padding: '3px 10px', borderRadius: 12, cursor: 'pointer', fontSize: 11,
                    border: `1px solid ${THEME.cardBorder}`, background: 'transparent', color: THEME.text,
                  }}
                >
                  下载
                </button>
              </div>
            )}
          </div>
        ))}
        {data.hidden > 0 && (
          <span style={{ color: THEME.textDim, fontSize: 11, textAlign: 'center' }}>
            还有 {data.hidden} 个附件未显示
          </span>
        )}
      </div>
    )
  },
})
