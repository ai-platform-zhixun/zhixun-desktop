import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'

type Status = 'ok' | 'warn' | 'danger' | 'info' | 'idle'

interface StatusItem {
  label: string
  group: string
  status: Status
}

interface StatusData {
  items: StatusItem[]
}

const STATUS_COLORS: Record<Status, string> = {
  ok: THEME.ok,
  warn: THEME.warn,
  danger: THEME.danger,
  info: THEME.accent,
  idle: THEME.textDim,
}

/** Maps group text to a status by keyword; unknown text maps to `info`. */
function mapStatus(text: string): Status {
  if (/完成|在职|正常|通过|健康|达标|活跃|已转正/.test(text)) return 'ok'
  if (/风险|异常|超期|逾期|故障|失败|严重|违纪/.test(text)) return 'danger'
  if (/预警|待|试用|观察|临期|请假|挂起/.test(text)) return 'warn'
  if (/离职|停用|关闭|空闲|中止|冻结|退休/.test(text)) return 'idle'
  return 'info'
}

function prepareStatus(bound: BoundData, config: Record<string, unknown>): StatusData {
  const labelField = bound.mapping.label
  const groupField = bound.mapping.group
  const fallback: Status = config['status'] === 'ok' || config['status'] === 'warn' || config['status'] === 'danger'
    || config['status'] === 'idle' || config['status'] === 'info'
    ? (config['status'] as Status)
    : 'info'
  const items: StatusItem[] = bound.rows.map(row => {
    const label = labelField === undefined ? '' : stringify(row[labelField])
    const group = groupField === undefined ? '' : stringify(row[groupField])
    return { label, group, status: group === '' ? fallback : mapStatus(group) }
  })
  return { items }
}

export const statusIndicator = defineComponent<StatusData>({
  id: 'ui.status-indicator',
  kind: 'ui',
  source: 'self',
  name: { zh: '状态指示', en: 'Status indicator' },
  description: {
    zh: '状态点 + 文案 + 脉冲动画：按分组关键词自动映射状态色，支持单条与列表展示，适合人员状态与流程节点监控。',
    en: 'Status dot with label and pulse animation, keyword-mapped status colors for single or list display.',
  },
  keywords: ['status', 'indicator', 'pulse', 'dot', '状态', '指示灯', '脉冲'],
  version: '1.0.0',
  variants: [
    { zh: '带脉冲', en: 'Pulsing' },
    { zh: '带文案', en: 'With label' },
    { zh: '状态列表', en: 'Status list' },
    { zh: '自动映射', en: 'Auto mapping' },
  ],
  fields: [
    { key: 'label', label: { zh: '文案字段', en: 'Label field' }, role: 'label', required: true },
    { key: 'group', label: { zh: '状态字段（关键词自动映射）', en: 'Status field (keyword mapping)' }, role: 'group', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      status: {
        type: 'enum',
        title: { zh: '默认状态（无状态字段时）', en: 'Default status (without status field)' },
        default: 'info',
        options: [
          { value: 'ok', label: { zh: '正常', en: 'Ok' } },
          { value: 'warn', label: { zh: '预警', en: 'Warn' } },
          { value: 'danger', label: { zh: '危险', en: 'Danger' } },
          { value: 'info', label: { zh: '信息', en: 'Info' } },
          { value: 'idle', label: { zh: '空闲', en: 'Idle' } },
        ],
      },
      pulse: { type: 'boolean', title: { zh: '脉冲动画', en: 'Pulse' }, default: true },
      showLabel: { type: 'boolean', title: { zh: '显示文案', en: 'Show label' }, default: true },
      size: { type: 'number', title: { zh: '圆点大小', en: 'Dot size' }, default: 10, min: 6, max: 24, step: 1 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      okColor: { type: 'color', title: { zh: '正常颜色', en: 'Ok color' }, default: THEME.ok },
      warnColor: { type: 'color', title: { zh: '预警颜色', en: 'Warn color' }, default: THEME.warn },
      dangerColor: { type: 'color', title: { zh: '危险颜色', en: 'Danger color' }, default: THEME.danger },
      infoColor: { type: 'color', title: { zh: '信息颜色', en: 'Info color' }, default: THEME.accent },
      idleColor: { type: 'color', title: { zh: '空闲颜色', en: 'Idle color' }, default: THEME.textDim },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击状态', en: 'Status click' }, payload: '{ label, status, group }' },
    { type: 'selection', label: { zh: '选中状态', en: 'Status selection' }, payload: '{ label, status }' },
    { type: 'hover', label: { zh: '悬停状态', en: 'Status hover' }, payload: '{ label, status }' },
  ],
  sample: () => ({
    rows: [
      { member: '张伟', state: '已转正' },
      { member: '李娜', state: '试用期' },
      { member: '王强', state: '长期外派' },
      { member: '陈静', state: '待入职' },
      { member: '刘洋', state: '离职交接' },
    ],
    mapping: { label: 'member', group: 'state' },
  }),
  prepare: prepareStatus,
  render: ({ data, config, style, emit }) => {
    const pulse = config['pulse'] !== false
    const showLabel = config['showLabel'] !== false
    const size = Math.max(6, Math.min(24, typeof config['size'] === 'number' ? config['size'] : 10))
    const colorOf = (status: Status): string => {
      const custom = style[`${status}Color`]
      return typeof custom === 'string' ? custom : STATUS_COLORS[status]
    }
    if (data.items.length === 0) {
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
          暂无数据
        </div>
      )
    }
    const dot = (status: Status, key: number): ReactElement => {
      const color = colorOf(status)
      const radius = 4
      return (
        <svg width={size * 2} height={size * 2} viewBox="0 0 24 24" style={{ display: 'block', flex: 'none' }}>
          {pulse && (
            <circle cx="12" cy="12" r={radius} fill={color} opacity={0.5}>
              <animate attributeName="r" values={`${radius};${radius * 2.4};${radius}`} dur="1.8s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.5;0;0.5" dur="1.8s" repeatCount="indefinite" />
            </circle>
          )}
          <circle cx="12" cy="12" r={radius} fill={color} key={key} />
        </svg>
      )
    }
    return (
      <div
        style={{
          width: '100%', height: '100%', boxSizing: 'border-box', overflow: 'auto',
          display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8, padding: '8px 10px',
        }}
      >
        {data.items.map((item, index) => (
          <div
            key={`${item.label}-${index}`}
            style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, cursor: 'pointer' }}
            onClick={() => {
              emit('click', { label: item.label, status: item.status, group: item.group })
              emit('selection', { label: item.label, status: item.status })
            }}
            onMouseEnter={() => emit('hover', { label: item.label, status: item.status })}
          >
            {dot(item.status, index)}
            {showLabel && (
              <span style={{ color: THEME.text, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {item.label}
              </span>
            )}
            {item.group !== '' && (
              <span style={{ color: colorOf(item.status), fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginLeft: 'auto' }}>
                {item.group}
              </span>
            )}
          </div>
        ))}
      </div>
    )
  },
})
