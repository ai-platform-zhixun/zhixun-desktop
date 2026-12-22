import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'

interface TabLine {
  label: string
  detail: string
}

interface TabItem {
  name: string
  lines: TabLine[]
}

interface TabsData {
  tabs: TabItem[]
}

function asText(value: unknown): string {
  return value === undefined || value === null ? '' : String(value)
}

function prepareTabs(bound: BoundData, _config: Record<string, unknown>): TabsData {
  const groupField = bound.mapping.group
  const labelField = bound.mapping.label
  const detailField = bound.mapping.detail
  const lineOf = (row: Record<string, unknown>): TabLine => ({
    label: labelField === undefined ? '' : asText(row[labelField]),
    detail: detailField === undefined ? '' : asText(row[detailField]),
  })
  if (groupField === undefined) {
    return { tabs: [{ name: '概览', lines: bound.rows.map(lineOf) }] }
  }
  const order: string[] = []
  const byName = new Map<string, TabLine[]>()
  for (const row of bound.rows) {
    const name = asText(row[groupField])
    const bucket = byName.get(name)
    if (bucket === undefined) {
      byName.set(name, [lineOf(row)])
      order.push(name)
    } else {
      bucket.push(lineOf(row))
    }
  }
  return { tabs: order.map(name => ({ name, lines: byName.get(name) ?? [] })) }
}

export const tabsContainer = defineComponent<TabsData>({
  id: 'ui.tabs-container',
  kind: 'ui',
  source: 'self',
  name: { zh: '标签页容器', en: 'Tabs container' },
  description: {
    zh: '标签页容器：顶部或左侧页签切换内容区，页签带条目计数，切换时触发选中事件并支持联动选中。',
    en: 'Tabs container with top or left tab strip, per-tab entry counts, selection events and filter-driven tab syncing.',
  },
  keywords: ['tabs', 'tab', '标签页', '页签', '布局'],
  version: '1.0.0',
  variants: [{ zh: '顶部页签', en: 'Top tabs' }, { zh: '左侧页签', en: 'Left tabs' }],
  fields: [
    { key: 'group', label: { zh: '页签名字段', en: 'Tab name field' }, role: 'group', required: true },
    { key: 'label', label: { zh: '条目字段', en: 'Entry field' }, role: 'label', required: false },
    { key: 'detail', label: { zh: '内容字段', en: 'Content field' }, role: 'detail', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      tabPosition: {
        type: 'enum',
        title: { zh: '页签位置', en: 'Tab position' },
        default: 'top',
        options: [
          { value: 'top', label: { zh: '顶部', en: 'Top' } },
          { value: 'left', label: { zh: '左侧', en: 'Left' } },
        ],
      },
      animated: { type: 'boolean', title: { zh: '切换动画', en: 'Animated switch' }, default: true },
      showBadge: { type: 'boolean', title: { zh: '显示计数', en: 'Show badge' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      tabSize: { type: 'number', title: { zh: '页签字号', en: 'Tab size' }, default: 13, min: 11, max: 22, unit: 'px' },
      radius: { type: 'number', title: { zh: '圆角', en: 'Corner radius' }, default: 8, min: 0, max: 20, unit: 'px' },
    },
  },
  events: [
    { type: 'selection', label: { zh: '切换页签', en: 'Tab selection' }, payload: '{ tab }' },
    { type: 'click', label: { zh: '点击内容条目', en: 'Content entry click' }, payload: '{ tab, label, detail }' },
  ],
  sample: () => ({
    rows: [
      { module: '数据接入', item: '批量导入', desc: '支持 CSV / Excel 批量导入与字段映射' },
      { module: '数据接入', item: '接口同步', desc: '定时拉取业务库增量数据，失败自动重试' },
      { module: '数据接入', item: '实时管道', desc: '基于消息队列的流式写入通道' },
      { module: '分析建模', item: '指标管理', desc: '统一指标口径与维度定义' },
      { module: '分析建模', item: '自助分析', desc: '拖拽式探索分析与结果收藏' },
      { module: '分析建模', item: '模型评估', desc: '离线评估报告与版本对比' },
      { module: '应用发布', item: '看板发布', desc: '一键发布看板并配置访问权限' },
      { module: '应用发布', item: '订阅推送', desc: '按周期推送摘要到群机器人' },
    ],
    mapping: { group: 'module', label: 'item', detail: 'desc' },
  }),
  prepare: prepareTabs,
  render: ({ data, config, style, width, emit, filter }) => {
    const left = config['tabPosition'] === 'left'
    const animated = config['animated'] !== false
    const showBadge = config['showBadge'] !== false
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const tabSize = typeof style['tabSize'] === 'number' ? style['tabSize'] : 13
    const radius = typeof style['radius'] === 'number' ? style['radius'] : 8
    // The left strip keeps its comfortable 122px but never claims more than half the block.
    const stripWidth = left ? Math.round(Math.min(122, Math.max(48, width * 0.5))) : undefined
    const wanted = asText(filter['tab']) !== '' ? asText(filter['tab']) : asText(filter['__selection'])
    const matched = data.tabs.find(tab => tab.name === wanted)
    const activeName = matched !== undefined ? matched.name : (data.tabs[0]?.name ?? '')
    if (data.tabs.length === 0) {
      return <div style={{ color: THEME.textDim, fontSize: 12, padding: 24, textAlign: 'center' }}>暂无数据</div>
    }
    return (
      <div
        style={{
          display: 'flex', flexDirection: left ? 'row' : 'column', width: '100%', height: '100%',
          boxSizing: 'border-box', background: THEME.card, border: `1px solid ${THEME.cardBorder}`,
          borderRadius: radius, overflow: 'hidden',
        }}
      >
        <div
          data-tab-strip=""
          style={{
            display: 'flex', flexDirection: left ? 'column' : 'row', flexWrap: left ? 'nowrap' : 'wrap',
            gap: 2, flex: 'none', padding: left ? 6 : '0 8px',
            borderRight: left ? `1px solid ${THEME.cardBorder}` : 'none',
            borderBottom: left ? 'none' : `1px solid ${THEME.cardBorder}`,
            overflowY: left ? 'auto' : 'visible', width: stripWidth, minWidth: 0,
          }}
        >
          {data.tabs.map(tab => {
            const active = tab.name === activeName
            return (
              <div
                key={tab.name === '' ? 'tab-0' : tab.name}
                data-tab=""
                onClick={event => {
                  const button = event.currentTarget as HTMLElement
                  const strip = button.parentElement
                  const root = strip?.parentElement
                  if (!(strip instanceof HTMLElement) || !(root instanceof HTMLElement)) return
                  for (const node of Array.from(strip.children)) {
                    if (!(node instanceof HTMLElement) || node.getAttribute('data-tab') === null) continue
                    const on = node === button
                    node.style.color = on ? accent : THEME.textDim
                    node.style.background = on && left ? `${accent}18` : 'transparent'
                    node.style.boxShadow = on
                      ? (left ? `inset 2px 0 0 ${accent}` : `inset 0 -2px 0 ${accent}`)
                      : 'none'
                  }
                  for (const node of Array.from(root.querySelectorAll('[data-tab-body]'))) {
                    if (!(node instanceof HTMLElement)) continue
                    const on = node.getAttribute('data-tab-body') === tab.name
                    node.style.display = on ? 'block' : 'none'
                    if (on && animated) {
                      node.style.opacity = '0'
                      if (typeof requestAnimationFrame === 'function') {
                        requestAnimationFrame(() => { node.style.opacity = '1' })
                      } else {
                        node.style.opacity = '1'
                      }
                    }
                  }
                  emit('selection', { tab: tab.name })
                }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6, padding: '7px 12px', cursor: 'pointer',
                  color: active ? accent : THEME.textDim, fontSize: tabSize, fontWeight: active ? 600 : 400,
                  background: active && left ? `${accent}18` : 'transparent',
                  boxShadow: active
                    ? (left ? `inset 2px 0 0 ${accent}` : `inset 0 -2px 0 ${accent}`)
                    : 'none',
                  borderRadius: left ? 6 : 0, whiteSpace: 'nowrap', minWidth: 0,
                  overflow: 'hidden', textOverflow: 'ellipsis',
                }}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{tab.name !== '' ? tab.name : '未命名页签'}</span>
                {showBadge && (
                  <span
                    style={{
                      color: THEME.textDim, fontSize: 10, background: THEME.grid, borderRadius: 8,
                      padding: '0 6px', flex: 'none',
                    }}
                  >
                    {tab.lines.length}
                  </span>
                )}
              </div>
            )
          })}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, minHeight: 0 }}>
          {data.tabs.map(tab => (
            <div
              key={`${tab.name}-body`}
              data-tab-body={tab.name}
              style={{
                display: tab.name === activeName ? 'block' : 'none', flex: 1, minHeight: 0, overflowY: 'auto',
                padding: 12, opacity: 1, transition: animated ? 'opacity 0.18s ease' : undefined,
              }}
            >
              {tab.lines.length === 0 ? (
                <div style={{ color: THEME.textDim, fontSize: 11.5, padding: '8px 0' }}>暂无内容</div>
              ) : (
                tab.lines.map((line, lineIndex) => (
                  <div key={`${tab.name}-${lineIndex}`} style={{ padding: '5px 0' }}>
                    {line.label !== '' && (
                      <div style={{ color: THEME.text, fontSize: 12, fontWeight: 500, lineHeight: 1.5, wordBreak: 'break-word' }}>
                        {line.label}
                      </div>
                    )}
                    {line.detail !== '' && (
                      <div style={{ color: THEME.textDim, fontSize: 11.5, lineHeight: 1.6, marginTop: line.label === '' ? 0 : 2, wordBreak: 'break-word' }}>
                        {line.detail}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          ))}
        </div>
      </div>
    )
  },
})
