import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'

interface PanelLine {
  label: string
  detail: string
}

interface PanelItem {
  key: string
  title: string
  lines: PanelLine[]
}

interface CollapseData {
  panels: PanelItem[]
}

function asText(value: unknown): string {
  return value === undefined || value === null ? '' : String(value)
}

function preparePanels(bound: BoundData, _config: Record<string, unknown>): CollapseData {
  const groupField = bound.mapping.group
  const labelField = bound.mapping.label
  const detailField = bound.mapping.detail
  const lineOf = (row: Record<string, unknown>): PanelLine => ({
    label: labelField === undefined ? '' : asText(row[labelField]),
    detail: detailField === undefined ? '' : asText(row[detailField]),
  })
  if (groupField === undefined) {
    const first = bound.rows[0]
    return {
      panels: [{
        key: 'panel-0',
        title: first === undefined ? '' : asText(first[labelField ?? '']),
        lines: bound.rows.map(lineOf),
      }],
    }
  }
  const order: string[] = []
  const byName = new Map<string, PanelLine[]>()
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
  return { panels: order.map((name, index) => ({ key: `panel-${index}`, title: name, lines: byName.get(name) ?? [] })) }
}

export const collapsePanel = defineComponent<CollapseData>({
  id: 'ui.collapse-panel',
  kind: 'ui',
  source: 'self',
  name: { zh: '折叠面板', en: 'Collapse panel' },
  description: {
    zh: '折叠面板：单面板或多面板手风琴，标题栏可折叠展开内容区，展开收起实时触发事件。',
    en: 'Collapse panel: single panel or multi-panel accordion with collapsible headers that emit expand/collapse events.',
  },
  keywords: ['collapse', 'accordion', '折叠', '手风琴', '面板'],
  version: '1.0.0',
  variants: [{ zh: '单面板', en: 'Single panel' }, { zh: '手风琴', en: 'Accordion' }],
  fields: [
    { key: 'label', label: { zh: '面板标题字段', en: 'Panel title field' }, role: 'label', required: true },
    { key: 'detail', label: { zh: '内容字段', en: 'Content field' }, role: 'detail', required: false },
    { key: 'group', label: { zh: '多面板分组字段', en: 'Panel group field' }, role: 'group', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      accordion: { type: 'boolean', title: { zh: '手风琴模式', en: 'Accordion mode' }, default: false },
      defaultCollapsed: { type: 'boolean', title: { zh: '默认收起', en: 'Default collapsed' }, default: false },
      showArrow: { type: 'boolean', title: { zh: '显示箭头', en: 'Show arrow' }, default: true },
      ghost: { type: 'boolean', title: { zh: '透明面板', en: 'Ghost panels' }, default: false },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      titleSize: { type: 'number', title: { zh: '面板标题字号', en: 'Panel title size' }, default: 13, min: 11, max: 22, unit: 'px' },
      radius: { type: 'number', title: { zh: '圆角', en: 'Corner radius' }, default: 8, min: 0, max: 20, unit: 'px' },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击面板标题', en: 'Panel title click' }, payload: '{ panel }' },
    { type: 'expand', label: { zh: '展开面板', en: 'Panel expand' }, payload: '{ panel }' },
    { type: 'collapse', label: { zh: '收起面板', en: 'Panel collapse' }, payload: '{ panel }' },
  ],
  sample: () => ({
    rows: [
      { section: '交付范围', item: '一期功能清单', desc: '对话工作台、知识库管理、插件市场接入' },
      { section: '交付范围', item: '二期规划', desc: '多轮任务编排与工作台模板中心' },
      { section: '验收标准', item: '性能指标', desc: '首屏可交互时间低于 2 秒，接口 P99 低于 300ms' },
      { section: '验收标准', item: '质量指标', desc: '核心链路用例通过率 100%，无 P0/P1 缺陷遗留' },
      { section: '风险与依赖', item: '网关联调', desc: '依赖网关侧限流策略确认，预计 12 月中旬完成' },
    ],
    mapping: { group: 'section', label: 'item', detail: 'desc' },
  }),
  prepare: preparePanels,
  render: ({ data, config, style, emit, filter }) => {
    const accordion = config['accordion'] === true
    const defaultCollapsed = config['defaultCollapsed'] === true
    const showArrow = config['showArrow'] !== false
    const ghost = config['ghost'] === true
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const titleSize = typeof style['titleSize'] === 'number' ? style['titleSize'] : 13
    const radius = typeof style['radius'] === 'number' ? style['radius'] : 8
    const activePanel = asText(filter['group']) !== '' ? asText(filter['group']) : asText(filter['__selection'])
    if (data.panels.length === 0) {
      return <div style={{ color: THEME.textDim, fontSize: 12, padding: 24, textAlign: 'center' }}>暂无数据</div>
    }
    return (
      <div
        style={{
          display: 'flex', flexDirection: 'column', gap: ghost ? 0 : 8, width: '100%', height: '100%',
          boxSizing: 'border-box', padding: 8, overflowY: 'auto',
        }}
      >
        {data.panels.map((panel, index) => {
          const forced = activePanel !== '' && activePanel === panel.title
          const initialOpen = forced || (!defaultCollapsed && (!accordion || index === 0))
          const highlighted = activePanel !== '' && forced
          return (
            <details
              key={panel.key}
              data-title={panel.title}
              open={initialOpen}
              style={{
                background: ghost ? 'transparent' : THEME.card,
                border: ghost ? 'none' : `1px solid ${highlighted ? accent : THEME.cardBorder}`,
                borderRadius: ghost ? 0 : radius,
                borderBottom: ghost ? `1px solid ${index < data.panels.length - 1 ? THEME.grid : 'transparent'}` : undefined,
                overflow: 'hidden',
              }}
            >
              <summary
                onClick={event => {
                  const summary = event.currentTarget as HTMLElement
                  const details = summary.parentElement
                  if (!(details instanceof HTMLDetailsElement)) return
                  // The native toggle runs after this handler, so the current state is the pre-click state.
                  const willOpen = !details.open
                  const arrow = summary.querySelector('[data-panel-arrow]')
                  if (arrow instanceof HTMLElement) arrow.style.transform = willOpen ? 'rotate(90deg)' : 'rotate(0deg)'
                  if (willOpen && accordion && details.parentElement instanceof HTMLElement) {
                    for (const child of Array.from(details.parentElement.children)) {
                      if (!(child instanceof HTMLDetailsElement) || child === details) continue
                      if (!child.open) continue
                      child.open = false
                      const otherArrow = child.querySelector('[data-panel-arrow]')
                      if (otherArrow instanceof HTMLElement) otherArrow.style.transform = 'rotate(0deg)'
                      emit('collapse', { panel: child.dataset.title ?? '' })
                    }
                  }
                  emit('click', { panel: panel.title })
                  emit(willOpen ? 'expand' : 'collapse', { panel: panel.title })
                }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', cursor: 'pointer',
                  listStyleType: 'none', userSelect: 'none', background: highlighted ? `${accent}14` : 'transparent',
                }}
              >
                {showArrow && (
                  <span
                    data-panel-arrow=""
                    style={{
                      color: accent, fontSize: 11, flex: 'none',
                      transform: initialOpen ? 'rotate(90deg)' : 'rotate(0deg)',
                    }}
                  >
                    ▸
                  </span>
                )}
                <span
                  style={{
                    color: THEME.title, fontSize: titleSize, fontWeight: 600, flex: 1, minWidth: 0,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}
                >
                  {panel.title !== '' ? panel.title : '未命名面板'}
                </span>
                <span
                  style={{
                    color: THEME.textDim, fontSize: 10.5, background: THEME.grid, borderRadius: 8,
                    padding: '1px 7px', flex: 'none',
                  }}
                >
                  {panel.lines.length}
                </span>
              </summary>
              <div style={{ padding: '2px 12px 12px', paddingLeft: showArrow ? 31 : 12 }}>
                {panel.lines.length === 0 ? (
                  <div style={{ color: THEME.textDim, fontSize: 11.5, padding: '6px 0' }}>暂无内容</div>
                ) : (
                  panel.lines.map((line, lineIndex) => {
                    const lineLabel = line.label !== panel.title ? line.label : ''
                    return (
                      <div key={`${panel.key}-${lineIndex}`} style={{ padding: '5px 0' }}>
                        {lineLabel !== '' && (
                          <div style={{ color: THEME.text, fontSize: 12, fontWeight: 500, lineHeight: 1.5, wordBreak: 'break-word' }}>
                            {lineLabel}
                          </div>
                        )}
                        {line.detail !== '' && (
                          <div style={{ color: THEME.textDim, fontSize: 11.5, lineHeight: 1.6, marginTop: lineLabel === '' ? 0 : 2, wordBreak: 'break-word' }}>
                            {line.detail}
                          </div>
                        )}
                      </div>
                    )
                  })
                )}
              </div>
            </details>
          )
        })}
      </div>
    )
  },
})
