import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'

type EmptyIcon = 'box' | 'search' | 'file'

interface EmptyData {
  title: string
  description: string
  actionLabel: string
  icon: EmptyIcon
}

function prepareEmpty(_bound: BoundData, config: Record<string, unknown>): EmptyData {
  const rawTitle = config['title']
  const rawDesc = config['description']
  const rawAction = config['actionLabel']
  const rawIcon = config['icon']
  return {
    title: typeof rawTitle === 'string' && rawTitle !== '' ? rawTitle : '暂无数据',
    description: typeof rawDesc === 'string' ? rawDesc : '当前条件下没有可展示的内容',
    actionLabel: typeof rawAction === 'string' ? rawAction : '',
    icon: rawIcon === 'search' || rawIcon === 'file' ? rawIcon : 'box',
  }
}

/** Simple line-art illustrations for each empty-state kind. */
function EmptyIllustration({ icon, accent }: { icon: EmptyIcon; accent: string }): ReactElement {
  const dim = THEME.textDim
  // Scales down with the block so the illustration never exceeds narrow cards.
  return (
    <svg viewBox="0 0 88 64" style={{ display: 'block', flex: 'none', width: '100%', maxWidth: 88, height: 'auto' }}>
      {icon === 'box' && (
        <g fill="none" stroke={accent} strokeWidth="2" strokeLinejoin="round">
          <path d="M20 26 L44 16 L68 26 L68 48 L44 58 L20 48 Z" />
          <path d="M20 26 L44 36 L68 26" stroke={dim} />
          <path d="M44 36 L44 58" stroke={dim} />
        </g>
      )}
      {icon === 'search' && (
        <g fill="none" stroke={accent} strokeWidth="2" strokeLinecap="round">
          <rect x="22" y="12" width="34" height="42" rx="4" stroke={dim} />
          <path d="M30 22 H48 M30 30 H44" stroke={dim} />
          <circle cx="56" cy="42" r="11" />
          <path d="M64 50 L72 58" />
        </g>
      )}
      {icon === 'file' && (
        <g fill="none" stroke={accent} strokeWidth="2" strokeLinejoin="round">
          <path d="M28 10 H52 L62 20 V54 H28 Z" />
          <path d="M52 10 V20 H62" stroke={dim} />
          <path d="M36 30 H54 M36 38 H54 M36 46 H46" stroke={dim} strokeLinecap="round" />
        </g>
      )}
    </svg>
  )
}

export const emptyState = defineComponent<EmptyData>({
  id: 'ui.empty',
  kind: 'ui',
  source: 'self',
  name: { zh: '空数据状态', en: 'Empty state' },
  description: {
    zh: '空态展示组件：空态插画（box/search/file）+ 主副文案 + 可选操作按钮，按钮点击发出 update 事件。',
    en: 'Empty state with box/search/file illustration, title and description copy, and an optional action button emitting update.',
  },
  keywords: ['empty', 'no data', 'placeholder', '空态', '空数据', '无数据'],
  version: '1.0.0',
  variants: [{ zh: '箱体插画', en: 'Box illustration' }, { zh: '搜索插画', en: 'Search illustration' }, { zh: '文件插画', en: 'File illustration' }],
  fields: [],
  propsSchema: {
    type: 'object',
    properties: {
      title: { type: 'string', title: { zh: '主文案', en: 'Title' }, default: '暂无数据' },
      description: { type: 'string', title: { zh: '副文案', en: 'Description' }, default: '当前条件下没有可展示的内容', multiline: true },
      actionLabel: { type: 'string', title: { zh: '操作按钮文案（留空隐藏）', en: 'Action label (empty hides)' }, default: '' },
      icon: {
        type: 'enum',
        title: { zh: '插画图标', en: 'Illustration icon' },
        default: 'box',
        options: [
          { value: 'box', label: { zh: '箱体', en: 'Box' } },
          { value: 'search', label: { zh: '搜索', en: 'Search' } },
          { value: 'file', label: { zh: '文件', en: 'File' } },
        ],
      },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      titleColor: { type: 'color', title: { zh: '主文案颜色', en: 'Title color' }, default: THEME.title },
      descriptionColor: { type: 'color', title: { zh: '副文案颜色', en: 'Description color' }, default: THEME.textDim },
    },
  },
  events: [
    { type: 'update', label: { zh: '点击操作按钮', en: 'Action button click' }, payload: '{ action: true }' },
  ],
  sample: () => ({ rows: [{ placeholder: 1 }], mapping: {} }),
  prepare: prepareEmpty,
  render: ({ data, config, style, emit }) => {
    const accentRaw = style['accent']
    const titleRaw = style['titleColor']
    const descRaw = style['descriptionColor']
    const accent = typeof accentRaw === 'string' ? accentRaw : THEME.accent
    const titleColor = typeof titleRaw === 'string' ? titleRaw : THEME.title
    const descColor = typeof descRaw === 'string' ? descRaw : THEME.textDim
    // An empty rows binding keeps the configured copy; `action` config can hide the button.
    const showAction = data.actionLabel !== '' && config['actionLabel'] !== false
    return (
      <div
        style={{
          width: '100%', height: '100%', boxSizing: 'border-box', padding: 16,
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          gap: 10, textAlign: 'center', overflow: 'auto',
        }}
      >
        <EmptyIllustration icon={data.icon} accent={accent} />
        <span style={{ color: titleColor, fontSize: 14, fontWeight: 600, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {data.title}
        </span>
        <span style={{ color: descColor, fontSize: 12, lineHeight: 1.6, maxWidth: '100%', wordBreak: 'break-word' }}>
          {data.description}
        </span>
        {showAction && (
          <button
            type="button"
            onClick={() => emit('update', { action: true })}
            style={{
              marginTop: 4, padding: '6px 18px', borderRadius: 16, cursor: 'pointer',
              border: `1px solid ${accent}`, background: 'transparent', color: accent, fontSize: 12,
              maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}
          >
            {data.actionLabel}
          </button>
        )}
      </div>
    )
  },
})
