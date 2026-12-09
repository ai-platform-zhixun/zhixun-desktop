import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'
import { metricCard } from '../../ui/metricCard'
import { infoCard } from '../../ui/info/infoCard'
import { tag } from '../../ui/info/tag'
import { avatar } from '../../ui/info/avatar'

type AvatarView = ReturnType<typeof avatar.prepare>
type InfoCardView = ReturnType<typeof infoCard.prepare>
type TagView = ReturnType<typeof tag.prepare>

interface BasicMetric {
  label: string
  value: number
  unit: string
}

interface EmployeeBasicData {
  name: string
  title: string
  department: string
  avatar: AvatarView
  info: InfoCardView
  tags: TagView
  metrics: BasicMetric[]
}

/** Parses `k1:v1|k2:v2` pairs; accepts `|`/`｜` separators and `:`/`：` delimiters. */
function parsePairs(raw: string): { key: string; value: string }[] {
  return raw
    .split(/[|｜]/)
    .map(entry => entry.trim())
    .filter(entry => entry !== '')
    .map(entry => {
      const at = entry.search(/[:：]/)
      return at < 0
        ? { key: entry, value: '' }
        : { key: entry.slice(0, at).trim(), value: entry.slice(at + 1).trim() }
    })
}

/** Numeric pairs (e.g. `司龄:8.5年`) become metric cards; text pairs stay in the info card. */
function numericMetric(pair: { key: string; value: string }): BasicMetric | null {
  const match = /^(-?\d+(?:\.\d+)?)\s*(.*)$/.exec(pair.value)
  if (match === null) return null
  const value = Number(match[1])
  if (!Number.isFinite(value)) return null
  return { label: pair.key, value, unit: match[2] ?? '' }
}

function prepareEmployeeBasic(bound: BoundData, config: Record<string, unknown>): EmployeeBasicData {
  const row = bound.rows[0] ?? {}
  const read = (role: string): string => {
    const field = bound.mapping[role]
    return field === undefined ? '' : stringify(row[field])
  }
  const name = read('label')
  const department = read('group')
  const pairs = parsePairs(read('detail'))
  const metrics: BasicMetric[] = []
  for (const pair of pairs) {
    const metric = numericMetric(pair)
    if (metric !== null && metrics.length < 3) metrics.push(metric)
  }
  return {
    name,
    title: read('category'),
    department,
    avatar: avatar.prepare(
      { rows: [{ name, dept: department }], mapping: { label: 'name', group: 'dept' }, fields: ['name', 'dept'] },
      { maxGroup: 1 },
    ),
    info: infoCard.prepare(
      { rows: [{ kv: read('detail') }], mapping: { series: 'kv' }, fields: ['kv'] },
      { title: String(config['infoTitle'] ?? '档案信息') },
    ),
    tags: tag.prepare(
      { rows: [{ t: read('series') }], mapping: { series: 't' }, fields: ['t'] },
      {},
    ),
    metrics,
  }
}

export const employeeBasic = defineComponent<EmployeeBasicData>({
  id: 'widget.employee-basic',
  kind: 'widget',
  source: 'self',
  name: { zh: '员工基本信息控件', en: 'Employee basic info widget' },
  description: {
    zh: '员工画像头部控件：头像与姓名/职务/部门、档案信息卡（学历/司龄/职级/工作地等键值）、数值指标卡与标签行，支持标签筛选联动。',
    en: 'Employee profile header: avatar with name/title/department, archive info card (education, tenure, level, location), numeric metric cards and a tag row with filter linking.',
  },
  keywords: ['employee', 'basic', 'profile', '员工', '画像', '基本信息', '档案'],
  version: '1.0.0',
  variants: [{ zh: '带指标卡', en: 'With metric cards' }, { zh: '带标签行', en: 'With tag row' }],
  fields: [
    { key: 'label', label: { zh: '姓名字段', en: 'Name field' }, role: 'label', required: true },
    { key: 'category', label: { zh: '职务字段', en: 'Title field' }, role: 'category', required: false },
    { key: 'group', label: { zh: '部门字段', en: 'Department field' }, role: 'group', required: false },
    { key: 'series', label: { zh: '标签字段（| 或 、 分隔多值）', en: 'Tags field (| or 、 separated)' }, role: 'series', required: false },
    { key: 'detail', label: { zh: '键值对字段（k:v|k:v）', en: 'Key-value field (k:v|k:v)' }, role: 'detail', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      infoTitle: { type: 'string', title: { zh: '信息卡标题', en: 'Info card title' }, default: '档案信息' },
      pairColumns: { type: 'number', title: { zh: '键值列数', en: 'Pair columns' }, default: 2, min: 1, max: 4, step: 1 },
      showMetrics: { type: 'boolean', title: { zh: '显示指标卡', en: 'Show metric cards' }, default: true },
      showTags: { type: 'boolean', title: { zh: '显示标签行', en: 'Show tag row' }, default: true },
      avatarInitials: { type: 'boolean', title: { zh: '首字头像', en: 'Initials avatar' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      avatarSize: { type: 'number', title: { zh: '头像尺寸', en: 'Avatar size' }, default: 52, min: 32, max: 96 },
      infoHeight: { type: 'number', title: { zh: '信息卡高度', en: 'Info card height' }, default: 176, min: 120, max: 320, step: 8 },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击控件', en: 'Widget click' }, payload: '{ name, title, department }' },
    { type: 'selection', label: { zh: '选中员工', en: 'Employee selection' }, payload: '{ name }' },
  ],
  sample: () => ({
    rows: [{
      name: '林晓',
      title: '技术总监',
      dept: '数据平台部',
      tags: '架构设计、团队管理、数据治理、高绩效人才',
      profile: '学历:硕士|司龄:8.5年|职级:P7|工作地:上海|下属人数:12人|本年度成果:23项',
    }],
    mapping: { label: 'name', category: 'title', group: 'dept', series: 'tags', detail: 'profile' },
  }),
  prepare: prepareEmployeeBasic,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const avatarSize = typeof style['avatarSize'] === 'number' ? style['avatarSize'] : 52
    const infoHeight = typeof style['infoHeight'] === 'number' ? style['infoHeight'] : 176
    const pairColumns = Math.max(1, Math.min(4, typeof config['pairColumns'] === 'number' ? Math.round(config['pairColumns']) : 2))
    const showMetrics = config['showMetrics'] !== false && data.metrics.length > 0
    const showTags = config['showTags'] !== false && data.tags.tags.length > 0
    const empty = data.name === '' && data.info.pairs.length === 0 && data.tags.tags.length === 0
    if (empty) {
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
          暂无数据
        </div>
      )
    }
    return (
      <div
        style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%', height: '100%', boxSizing: 'border-box', padding: '12px 16px', overflowY: 'auto', background: THEME.bg }}
        onClick={() => {
          emit('click', { name: data.name, title: data.title, department: data.department })
          emit('selection', { name: data.name })
        }}
      >
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', minHeight: avatarSize + 16 }}>
          <div style={{ width: avatarSize + 8, height: avatarSize + 12, flex: 'none' }}>
            {avatar.render({
              data: data.avatar,
              config: { size: avatarSize, shape: 'circle', initials: config['avatarInitials'] !== false, stacked: false, maxGroup: 1 },
              style: { borderColor: THEME.card },
              width: avatarSize + 8,
              height: avatarSize + 12,
              emit,
              filter,
              clearFilter,
            })}
          </div>
          <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ color: THEME.title, fontSize: 17, fontWeight: 600 }}>{data.name === '' ? '未命名' : data.name}</span>
              {data.title !== '' && (
                <span style={{ color: accent, fontSize: 12, border: `1px solid ${accent}55`, background: `${accent}1a`, borderRadius: 10, padding: '2px 10px' }}>
                  {data.title}
                </span>
              )}
              {data.department !== '' && <span style={{ color: THEME.textDim, fontSize: 12 }}>{data.department}</span>}
            </div>
          </div>
        </div>
        {showMetrics && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {data.metrics.map(metric => (
              <div key={metric.label} style={{ flex: '1 1 120px', minWidth: 110, border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, height: 76 }}>
                {metricCard.render({
                  data: { value: metric.value, label: metric.label, unit: metric.unit },
                  config: { clickable: true, showDelta: false },
                  style: { accent, valueSize: 22, align: 'left' },
                  width,
                  height: 76,
                  emit,
                  filter,
                  clearFilter,
                })}
              </div>
            ))}
          </div>
        )}
        <div style={{ width: '100%', height: infoHeight, flex: 'none' }}>
          {infoCard.render({
            data: { ...data.info, title: String(config['infoTitle'] ?? data.info.title) },
            config: { showTitle: true, collapsible: true, defaultCollapsed: false, columns: pairColumns },
            style: { accent, radius: 8, spacing: 'comfortable' },
            width,
            height: infoHeight,
            emit,
            filter,
            clearFilter,
          })}
        </div>
        {showTags && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ color: THEME.textDim, fontSize: 11 }}>标签</span>
            <div style={{ width: '100%', minHeight: 34 }}>
              {tag.render({
                data: data.tags,
                config: { variant: 'soft', closable: false, maxTags: 12 },
                style: { fontSize: 12 },
                width,
                height: 34,
                emit,
                filter,
                clearFilter,
              })}
            </div>
          </div>
        )}
        <span style={{ color: THEME.textDim, fontSize: 11, marginTop: 'auto', paddingTop: 4 }}>
          点击标签可联动筛选其他控件
        </span>
      </div>
    )
  },
})
