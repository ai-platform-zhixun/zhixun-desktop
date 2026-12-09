import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'

interface GridTile {
  label: string
  value: string
  detail: string
}

interface GridData {
  tiles: GridTile[]
}

function asText(value: unknown): string {
  return value === undefined || value === null ? '' : String(value)
}

function prepareGrid(bound: BoundData, _config: Record<string, unknown>): GridData {
  const labelField = bound.mapping.label
  const valueField = bound.mapping.value
  const detailField = bound.mapping.detail
  const tiles = bound.rows.map(row => {
    const raw = valueField === undefined ? '' : row[valueField]
    return {
      label: labelField === undefined ? '' : asText(row[labelField]),
      // Values stay exact; compaction would truncate metric numbers.
      value: asText(raw),
      detail: detailField === undefined ? '' : asText(row[detailField]),
    }
  })
  return { tiles }
}

export const gridContainer = defineComponent<GridData>({
  id: 'ui.grid-container',
  kind: 'ui',
  source: 'self',
  name: { zh: '网格布局容器', en: 'Grid container' },
  description: {
    zh: '自适应网格卡片：按最小瓦片宽度自动换列，每张小卡展示标签、数值与说明，可点击联动。',
    en: 'Responsive grid of small tiles with label, value and detail; columns adapt to the minimum tile width and tiles are clickable.',
  },
  keywords: ['grid', 'tile', '网格', '瓦片', '布局'],
  version: '1.0.0',
  variants: [{ zh: '自适应网格', en: 'Auto grid' }, { zh: '定比瓦片', en: 'Ratio tiles' }],
  fields: [
    { key: 'label', label: { zh: '标签字段', en: 'Label field' }, role: 'label', required: true },
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true },
    { key: 'detail', label: { zh: '说明字段', en: 'Detail field' }, role: 'detail', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      minTileWidth: { type: 'number', title: { zh: '最小瓦片宽度', en: 'Min tile width' }, default: 160, min: 100, max: 400, step: 10, unit: 'px' },
      gap: { type: 'number', title: { zh: '瓦片间距', en: 'Gap' }, default: 10, min: 0, max: 40, step: 1, unit: 'px' },
      aspectRatio: { type: 'number', title: { zh: '瓦片宽高比', en: 'Tile aspect ratio' }, default: 0, min: 0, max: 3, step: 0.1, unit: '0 = 自动' },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      valueSize: { type: 'number', title: { zh: '数值字号', en: 'Value size' }, default: 20, min: 12, max: 40, unit: 'px' },
      radius: { type: 'number', title: { zh: '圆角', en: 'Corner radius' }, default: 8, min: 0, max: 20, unit: 'px' },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击瓦片', en: 'Tile click' }, payload: '{ label, value }' },
    { type: 'drilldown', label: { zh: '下钻瓦片', en: 'Tile drilldown' }, payload: '{ label, value }' },
    { type: 'selection', label: { zh: '选中瓦片', en: 'Tile selection' }, payload: '{ label }' },
  ],
  sample: () => ({
    rows: [
      { metric: 'API 可用性', val: '99.98%', trend: '近 7 天稳定' },
      { metric: '平均响应', val: 128, trend: '较上周 -12ms' },
      { metric: '峰值 QPS', val: 8620, trend: '12-02 20:15' },
      { metric: '错误率', val: '0.03%', trend: '低于阈值' },
      { metric: '在线实例', val: 48, trend: '3 个可用区' },
      { metric: '缓存命中', val: '96.4%', trend: '较昨日 +0.8%' },
      { metric: '消息积压', val: 0, trend: '已清空' },
      { metric: '发布次数', val: 6, trend: '本周' },
      { metric: '平均满意度', val: 4.8375, trend: '满分 5 分' },
      { metric: '日志写入', val: 128000, trend: '条/秒 · 较昨日 +6%' },
    ],
    mapping: { label: 'metric', value: 'val', detail: 'trend' },
  }),
  prepare: prepareGrid,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const minTileWidth = typeof config['minTileWidth'] === 'number' ? config['minTileWidth'] : 160
    const gap = typeof config['gap'] === 'number' ? config['gap'] : 10
    const aspectRatio = typeof config['aspectRatio'] === 'number' ? config['aspectRatio'] : 0
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const valueSize = typeof style['valueSize'] === 'number' ? style['valueSize'] : 20
    const radius = typeof style['radius'] === 'number' ? style['radius'] : 8
    // Never let a tile demand more than the block offers, so tiny blocks stay inside bounds.
    const tileWidth = Math.max(60, Math.min(Math.max(100, minTileWidth), Math.max(60, width - 16)))
    const tileMinHeight = aspectRatio > 0 ? undefined : Math.min(84, Math.max(48, height - 24))
    const activeLabel = asText(filter['label']) !== '' ? asText(filter['label']) : asText(filter['__selection'])
    return (
      <div
        style={{
          display: 'flex', flexDirection: 'column', gap: 8, width: '100%', height: '100%',
          boxSizing: 'border-box', padding: 8, overflowY: 'auto',
        }}
      >
        {activeLabel !== '' && (
          <button
            onClick={() => clearFilter()}
            style={{
              alignSelf: 'flex-start', border: `1px solid ${THEME.cardBorder}`, background: 'transparent',
              color: THEME.textDim, borderRadius: 6, fontSize: 11, padding: '2px 10px', cursor: 'pointer',
              fontFamily: 'inherit', flex: 'none', maxWidth: '100%',
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}
          >
            清除筛选：{activeLabel} ✕
          </button>
        )}
        {data.tiles.length === 0 ? (
          <div style={{ color: THEME.textDim, fontSize: 12, padding: 24, textAlign: 'center' }}>暂无数据</div>
        ) : (
          <div
            style={{
              display: 'grid', gap,
              gridTemplateColumns: `repeat(auto-fill, minmax(${tileWidth}px, 1fr))`,
              alignContent: 'start',
            }}
          >
            {data.tiles.map((tile, index) => {
              const matched = activeLabel !== '' && tile.label === activeLabel
              const dimmed = activeLabel !== '' && !matched
              return (
                <div
                  key={`${tile.label}-${index}`}
                  onClick={() => {
                    emit('click', { label: tile.label, value: tile.value })
                    emit('drilldown', { label: tile.label, value: tile.value })
                    emit('selection', { label: tile.label })
                  }}
                  style={{
                    display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 4,
                    minWidth: 0, padding: '12px 12px', borderRadius: radius, cursor: 'pointer', overflow: 'hidden',
                    background: THEME.card, boxSizing: 'border-box',
                    border: `1px solid ${matched ? accent : THEME.cardBorder}`,
                    opacity: dimmed ? 0.45 : 1,
                    aspectRatio: aspectRatio > 0 ? String(aspectRatio) : undefined,
                    minHeight: tileMinHeight,
                  }}
                >
                  <div
                    style={{
                      color: THEME.textDim, fontSize: 11, lineHeight: 1.4, flex: 'none',
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}
                  >
                    {tile.label !== '' ? tile.label : '—'}
                  </div>
                  <div
                    style={{
                      color: matched ? accent : THEME.title, fontSize: valueSize, fontWeight: 600,
                      lineHeight: 1.15, wordBreak: 'break-word', minWidth: 0,
                    }}
                  >
                    {tile.value !== '' ? tile.value : '-'}
                  </div>
                  <div
                    style={{
                      color: THEME.textDim, fontSize: 10.5, lineHeight: 1.4,
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}
                  >
                    {tile.detail}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  },
})
