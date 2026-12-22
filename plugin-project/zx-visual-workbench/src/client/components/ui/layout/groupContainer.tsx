import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt } from '../../../registry/toolkit'

interface GroupEntry {
  label: string
  detail: string
}

interface GroupSection {
  name: string
  entries: GroupEntry[]
}

interface GroupData {
  sections: GroupSection[]
}

function asText(value: unknown): string {
  return value === undefined || value === null ? '' : String(value)
}

function prepareGroups(bound: BoundData, _config: Record<string, unknown>): GroupData {
  const groupField = bound.mapping.group
  const labelField = bound.mapping.label
  const detailField = bound.mapping.detail
  const order: string[] = []
  const byName = new Map<string, GroupEntry[]>()
  for (const row of bound.rows) {
    const name = groupField === undefined ? '' : asText(row[groupField])
    const entry: GroupEntry = {
      label: labelField === undefined ? '' : asText(row[labelField]),
      detail: detailField === undefined ? '' : asText(row[detailField]),
    }
    const bucket = byName.get(name)
    if (bucket === undefined) {
      byName.set(name, [entry])
      order.push(name)
    } else {
      bucket.push(entry)
    }
  }
  return { sections: order.map(name => ({ name, entries: byName.get(name) ?? [] })) }
}

export const groupContainer = defineComponent<GroupData>({
  id: 'ui.group-container',
  kind: 'ui',
  source: 'self',
  name: { zh: '分组容器', en: 'Group container' },
  description: {
    zh: '带分组标题的分区容器：分组标题栏（强调条、条目计数）与条目列表，支持分隔线与分组折叠。',
    en: 'Sectioned container with group headers (accent bar, entry counts) and entry lists, with dividers and collapsible sections.',
  },
  keywords: ['group', 'section', '分组', '分区', '布局'],
  version: '1.0.0',
  variants: [{ zh: '分区列表', en: 'Sectioned list' }, { zh: '可折叠分区', en: 'Collapsible sections' }],
  fields: [
    { key: 'group', label: { zh: '分组字段', en: 'Group field' }, role: 'group', required: true },
    { key: 'label', label: { zh: '条目字段', en: 'Entry field' }, role: 'label', required: false },
    { key: 'detail', label: { zh: '说明字段', en: 'Detail field' }, role: 'detail', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      divider: { type: 'boolean', title: { zh: '分组分隔线', en: 'Section divider' }, default: true },
      accentBar: { type: 'boolean', title: { zh: '强调条', en: 'Accent bar' }, default: true },
      collapsible: { type: 'boolean', title: { zh: '允许折叠', en: 'Collapsible' }, default: false },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      titleSize: { type: 'number', title: { zh: '分组标题字号', en: 'Group title size' }, default: 13, min: 11, max: 22, unit: 'px' },
      radius: { type: 'number', title: { zh: '高亮圆角', en: 'Highlight radius' }, default: 8, min: 0, max: 20, unit: 'px' },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击条目', en: 'Entry click' }, payload: '{ group, label, detail }' },
    { type: 'expand', label: { zh: '展开分组', en: 'Expand section' }, payload: '{ group }' },
    { type: 'collapse', label: { zh: '收起分组', en: 'Collapse section' }, payload: '{ group }' },
  ],
  sample: () => ({
    rows: [
      { scope: '数据域', perm: '数据集读取', desc: '查看已授权数据集的元数据与样本' },
      { scope: '数据域', perm: '数据集导出', desc: '导出脱敏后的结果数据，单次上限 10 万行' },
      { scope: '知识域', perm: '知识库编辑', desc: '维护问答对与文档目录结构' },
      { scope: '知识域', perm: '知识库发布', desc: '发布新版本知识库到生产检索服务' },
      { scope: '管理域', perm: '成员管理', desc: '邀请成员、调整角色与访问范围' },
      { scope: '管理域', perm: '审计日志', desc: '查询操作留痕与登录记录' },
    ],
    mapping: { group: 'scope', label: 'perm', detail: 'desc' },
  }),
  prepare: prepareGroups,
  render: ({ data, config, style, emit, filter, clearFilter }) => {
    const divider = config['divider'] !== false
    const accentBar = config['accentBar'] !== false
    const collapsible = config['collapsible'] === true
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const titleSize = typeof style['titleSize'] === 'number' ? style['titleSize'] : 13
    const radius = typeof style['radius'] === 'number' ? style['radius'] : 8
    const activeGroup = asText(filter['group']) !== '' ? asText(filter['group']) : undefined
    return (
      <div
        style={{
          display: 'flex', flexDirection: 'column', gap: 4, width: '100%', height: '100%',
          boxSizing: 'border-box', padding: '8px 12px', overflowY: 'auto',
        }}
      >
        {activeGroup !== undefined && (
          <button
            onClick={() => clearFilter()}
            style={{
              alignSelf: 'flex-start', border: `1px solid ${THEME.cardBorder}`, background: 'transparent',
              color: THEME.textDim, borderRadius: 6, fontSize: 11, padding: '2px 10px', cursor: 'pointer',
              fontFamily: 'inherit', flex: 'none', marginBottom: 4, maxWidth: '100%',
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}
          >
            清除筛选：{activeGroup} ✕
          </button>
        )}
        {data.sections.length === 0 ? (
          <div style={{ color: THEME.textDim, fontSize: 12, padding: 24, textAlign: 'center' }}>暂无数据</div>
        ) : (
          data.sections.map((section, index) => {
            const highlighted = activeGroup === section.name
            return (
              <div
                key={section.name === '' ? `section-${index}` : section.name}
                style={{
                  display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 8px',
                  borderBottom: divider && index < data.sections.length - 1 ? `1px solid ${THEME.grid}` : 'none',
                  background: highlighted ? `${accent}14` : 'transparent', borderRadius: radius,
                }}
              >
                <div
                  onClick={event => {
                    if (!collapsible) return
                    const header = event.currentTarget as HTMLElement
                    const sectionNode = header.parentElement
                    const body = sectionNode?.querySelector('[data-group-body]') ?? null
                    const arrow = header.querySelector('[data-group-arrow]') ?? null
                    if (body instanceof HTMLElement) {
                      const opening = body.style.display === 'none'
                      body.style.display = opening ? 'block' : 'none'
                      if (arrow instanceof HTMLElement) arrow.style.transform = opening ? 'rotate(90deg)' : 'rotate(0deg)'
                      emit(opening ? 'expand' : 'collapse', { group: section.name })
                    }
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: collapsible ? 'pointer' : 'default' }}
                >
                  {accentBar && (
                    <span style={{ width: 3, height: 14, borderRadius: 2, background: colorAt(index, style), flex: 'none' }} />
                  )}
                  <span
                    style={{
                      color: THEME.title, fontSize: titleSize, fontWeight: 600, minWidth: 0, flex: 1,
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}
                  >
                    {section.name !== '' ? section.name : '默认分组'}
                  </span>
                  <span
                    style={{
                      color: THEME.textDim, fontSize: 10.5, background: THEME.grid, borderRadius: 8,
                      padding: '1px 7px', flex: 'none',
                    }}
                  >
                    {section.entries.length}
                  </span>
                  {collapsible && (
                    <span
                      data-group-arrow=""
                      style={{ color: THEME.textDim, fontSize: 11, flex: 'none', transform: 'rotate(90deg)' }}
                    >
                      ▸
                    </span>
                  )}
                </div>
                {/* display toggled imperatively so collapse state survives parent re-renders */}
                <div data-group-body="" style={{ display: 'block', paddingLeft: accentBar ? 11 : 0 }}>
                  {section.entries.length === 0 ? (
                    <div style={{ color: THEME.textDim, fontSize: 11.5, padding: '6px 0' }}>暂无条目</div>
                  ) : (
                    section.entries.map((entry, entryIndex) => (
                      <div
                        key={`${section.name}-${entryIndex}`}
                        onClick={() => emit('click', { group: section.name, label: entry.label, detail: entry.detail })}
                        style={{ padding: '5px 0', cursor: 'pointer' }}
                      >
                        <div style={{ color: THEME.text, fontSize: 12, fontWeight: 500, lineHeight: 1.5, wordBreak: 'break-word' }}>
                          {entry.label !== '' ? entry.label : '—'}
                        </div>
                        {entry.detail !== '' && (
                          <div style={{ color: THEME.textDim, fontSize: 11, lineHeight: 1.55, marginTop: 2, wordBreak: 'break-word' }}>
                            {entry.detail}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>
    )
  },
})
