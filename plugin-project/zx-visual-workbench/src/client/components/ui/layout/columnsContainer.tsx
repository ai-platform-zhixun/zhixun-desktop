import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt } from '../../../registry/toolkit'

interface ColumnEntry {
  label: string
  detail: string
}

interface ColumnGroup {
  name: string
  entries: ColumnEntry[]
}

interface ColumnsData {
  groups: ColumnGroup[]
}

function asText(value: unknown): string {
  return value === undefined || value === null ? '' : String(value)
}

function prepareColumns(bound: BoundData, _config: Record<string, unknown>): ColumnsData {
  const groupField = bound.mapping.group
  const labelField = bound.mapping.label
  const detailField = bound.mapping.detail
  const order: string[] = []
  const byName = new Map<string, ColumnEntry[]>()
  for (const row of bound.rows) {
    const name = groupField === undefined ? '' : asText(row[groupField])
    const entry: ColumnEntry = {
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
  return { groups: order.map(name => ({ name, entries: byName.get(name) ?? [] })) }
}

export const columnsContainer = defineComponent<ColumnsData>({
  id: 'ui.columns-container',
  kind: 'ui',
  source: 'self',
  name: { zh: '多列布局容器', en: 'Columns container' },
  description: {
    zh: '等宽多列布局：按分组各占一列，列内渲染条目与说明，支持分隔线、列对齐与分组筛选高亮。',
    en: 'Equal-width multi-column layout: one column per group with entry rows, optional dividers, alignment and group filter highlighting.',
  },
  keywords: ['columns', 'multi-column', '多列', '分栏', '布局'],
  version: '1.0.0',
  variants: [{ zh: '等宽双列', en: 'Two columns' }, { zh: '等宽三列', en: 'Three columns' }, { zh: '等宽四列', en: 'Four columns' }],
  fields: [
    { key: 'group', label: { zh: '列分组字段', en: 'Group field' }, role: 'group', required: true },
    { key: 'label', label: { zh: '条目字段', en: 'Entry field' }, role: 'label', required: false },
    { key: 'detail', label: { zh: '说明字段', en: 'Detail field' }, role: 'detail', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      columns: {
        type: 'enum',
        title: { zh: '列数', en: 'Column count' },
        default: '2',
        options: [
          { value: '2', label: { zh: '2 列', en: '2' } },
          { value: '3', label: { zh: '3 列', en: '3' } },
          { value: '4', label: { zh: '4 列', en: '4' } },
        ],
      },
      gap: { type: 'number', title: { zh: '列间距', en: 'Gap' }, default: 12, min: 0, max: 40, step: 1, unit: 'px' },
      align: {
        type: 'enum',
        title: { zh: '列对齐', en: 'Column alignment' },
        default: 'top',
        options: [
          { value: 'top', label: { zh: '顶部对齐', en: 'Top' } },
          { value: 'center', label: { zh: '居中对齐', en: 'Center' } },
          { value: 'bottom', label: { zh: '底部对齐', en: 'Bottom' } },
        ],
      },
      dividers: { type: 'boolean', title: { zh: '显示分隔线', en: 'Show dividers' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      titleSize: { type: 'number', title: { zh: '列标题字号', en: 'Column title size' }, default: 13, min: 11, max: 22, unit: 'px' },
      textSize: { type: 'number', title: { zh: '条目字号', en: 'Entry size' }, default: 12, min: 10, max: 20, unit: 'px' },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击条目', en: 'Entry click' }, payload: '{ group, label, detail }' },
    { type: 'selection', label: { zh: '选中列分组', en: 'Group selection' }, payload: '{ group }' },
    { type: 'filter', label: { zh: '分组筛选', en: 'Group filter' }, payload: '{ field: "group", value: group }' },
  ],
  sample: () => ({
    rows: [
      { team: '平台组', task: '集群扩容至 120 节点', owner: '王磊 · 当班' },
      { team: '平台组', task: '日志链路迁移', owner: '陈默 · 本周' },
      { team: '数据组', task: '指标口径对齐', owner: '刘颖 · 当班' },
      { team: '数据组', task: '离线任务降本', owner: '周航 · 本周' },
      { team: '数据组', task: '血缘图谱补录', owner: '孙悦 · 下周' },
      { team: '应用组', task: '客服工作台发版', owner: '赵川 · 当班' },
      { team: '应用组', task: '埋点验收', owner: '李雯 · 本周' },
    ],
    mapping: { group: 'team', label: 'task', detail: 'owner' },
  }),
  prepare: prepareColumns,
  render: ({ data, config, style, emit, filter, clearFilter }) => {
    const columnCount = config['columns'] === '4' ? 4 : config['columns'] === '3' ? 3 : 2
    const gap = typeof config['gap'] === 'number' ? config['gap'] : 12
    const alignItems = config['align'] === 'center' ? 'center' : config['align'] === 'bottom' ? 'flex-end' : 'flex-start'
    const dividers = config['dividers'] !== false
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const titleSize = typeof style['titleSize'] === 'number' ? style['titleSize'] : 13
    const textSize = typeof style['textSize'] === 'number' ? style['textSize'] : 12
    const activeGroup = asText(filter['group']) !== '' ? asText(filter['group']) : undefined
    return (
      <div
        style={{
          display: 'flex', flexDirection: 'column', gap: 8, width: '100%', height: '100%',
          boxSizing: 'border-box', padding: 8, overflowY: 'auto',
        }}
      >
        {activeGroup !== undefined && (
          <button
            onClick={() => clearFilter()}
            style={{
              alignSelf: 'flex-start', border: `1px solid ${THEME.cardBorder}`, background: 'transparent',
              color: THEME.textDim, borderRadius: 6, fontSize: 11, padding: '2px 10px', cursor: 'pointer',
              fontFamily: 'inherit', flex: 'none', maxWidth: '100%',
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}
          >
            清除筛选：{activeGroup} ✕
          </button>
        )}
        {data.groups.length === 0 ? (
          <div style={{ color: THEME.textDim, fontSize: 12, padding: 24, textAlign: 'center' }}>暂无数据</div>
        ) : (
          <div
            style={{
              display: 'grid', gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
              gap, alignItems, alignContent: 'start',
            }}
          >
            {data.groups.map((group, index) => {
              const highlighted = activeGroup === group.name
              const dimmed = activeGroup !== undefined && !highlighted
              const divided = dividers && index % columnCount !== 0
              return (
                <div
                  key={group.name === '' ? `column-${index}` : group.name}
                  style={{
                    minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6,
                    padding: divided ? `8px 8px 8px ${Math.max(12, gap + 2)}px` : 8,
                    borderLeft: divided ? `1px solid ${THEME.grid}` : 'none',
                    borderRadius: 8, opacity: dimmed ? 0.45 : 1,
                    background: highlighted ? `${accent}14` : 'transparent',
                  }}
                >
                  <div
                    onClick={() => {
                      if (group.name === '') return
                      if (highlighted) clearFilter()
                      else emit('filter', { field: 'group', value: group.name })
                      emit('selection', { group: group.name })
                    }}
                    style={{ display: 'flex', alignItems: 'baseline', gap: 8, cursor: group.name === '' ? 'default' : 'pointer' }}
                  >
                    <span
                      style={{
                        color: THEME.title, fontSize: titleSize, fontWeight: 600, minWidth: 0, flex: 1,
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      }}
                    >
                      {group.name !== '' ? group.name : '默认分组'}
                    </span>
                    <span
                      style={{
                        color: THEME.textDim, fontSize: 10.5, background: THEME.grid, borderRadius: 8,
                        padding: '1px 7px', flex: 'none',
                      }}
                    >
                      {group.entries.length}
                    </span>
                  </div>
                  <div style={{ width: 26, height: 2, borderRadius: 1, background: colorAt(index, style) }} />
                  {group.entries.length === 0 ? (
                    <div style={{ color: THEME.textDim, fontSize: 11.5, padding: '8px 0' }}>暂无条目</div>
                  ) : (
                    group.entries.map((entry, entryIndex) => (
                      <div
                        key={`${group.name}-${entryIndex}`}
                        onClick={() => emit('click', { group: group.name, label: entry.label, detail: entry.detail })}
                        style={{
                          padding: '5px 2px', cursor: 'pointer',
                          borderTop: entryIndex === 0 ? 'none' : `1px solid ${THEME.grid}`,
                        }}
                      >
                        <div style={{ color: THEME.text, fontSize: textSize, fontWeight: 500, lineHeight: 1.5, wordBreak: 'break-word' }}>
                          {entry.label !== '' ? entry.label : '—'}
                        </div>
                        {entry.detail !== '' && (
                          <div style={{ color: THEME.textDim, fontSize: textSize - 1, lineHeight: 1.5, marginTop: 2, wordBreak: 'break-word' }}>
                            {entry.detail}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  },
})
