/**
 * Organization risk widget: self-drawn risk register rows, risk-level pie and
 * a status-indicator overview composed from the base components.
 */

import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME, formatNumber } from '../../../registry/toolkit'
import { pieChart } from '../../charts/basic/pie'
import { statusIndicator } from '../../ui/info/statusIndicator'

type RiskStatus = 'ok' | 'warn' | 'danger' | 'info' | 'idle'

interface RiskItem {
  label: string
  level: string
  impact: number
  advice: string
}

interface OrgRiskData {
  risks: RiskItem[]
  levels: { name: string; value: number; ratio: number }[]
  pie: ReturnType<typeof pieChart.prepare>
  status: { label: string; group: string; status: RiskStatus }[]
}

/** Maps a level keyword to the fixed status colors used across the library. */
function levelStatus(level: string): RiskStatus {
  if (/高|重|危|严重/.test(level)) return 'danger'
  if (/中|预警|关注|待/.test(level)) return 'warn'
  if (/低|轻微|可控/.test(level)) return 'ok'
  return 'info'
}

function prepareOrgRisk(bound: BoundData, _config: Record<string, unknown>): OrgRiskData {
  const labelField = bound.mapping.label
  const groupField = bound.mapping.group
  const valueField = bound.mapping.value
  const detailField = bound.mapping.detail
  const risks: RiskItem[] = bound.rows.map((row, index) => {
    const label = labelField === undefined ? '' : stringify(row[labelField])
    const raw = valueField === undefined ? 0 : Number(row[valueField])
    return {
      label: label === '' ? `风险 ${index + 1}` : label,
      level: groupField === undefined ? '' : stringify(row[groupField]) || '未分级',
      impact: Number.isFinite(raw) ? raw : 0,
      advice: detailField === undefined ? '' : stringify(row[detailField]),
    }
  })
  const levels: { name: string; value: number; ratio: number }[] = []
  const levelIndex = new Map<string, number>()
  for (const risk of risks) {
    let at = levelIndex.get(risk.level)
    if (at === undefined) {
      at = levels.length
      levelIndex.set(risk.level, at)
      levels.push({ name: risk.level, value: 0, ratio: 0 })
    }
    levels[at].value += risk.impact
  }
  const totalImpact = levels.reduce((acc, level) => acc + level.value, 0)
  for (const level of levels) level.ratio = totalImpact > 0 ? level.value / totalImpact : 0
  return {
    risks,
    levels,
    pie: pieChart.prepare(
      {
        rows: levels.map(level => ({ level: level.name, impact: level.value })),
        mapping: { category: 'level', value: 'impact' },
        fields: ['level', 'impact'],
      },
      {},
    ),
    status: risks.slice(0, 6).map(risk => ({ label: risk.label, group: risk.level, status: levelStatus(risk.level) })),
  }
}

export const orgRisk = defineComponent<OrgRiskData>({
  id: 'widget.org-risk',
  kind: 'widget',
  source: 'self',
  name: { zh: '组织风险分析控件', en: 'Org risk widget' },
  description: {
    zh: '组织画像风险：风险清单（等级色点 + 描述 + 影响面 + 建议）+ 风险分布环形图 + 风险状态总览；点击等级扇区筛选清单，点击风险行发出选中事件。',
    en: 'Organization risk: risk register rows with level dots, impact and advice, a risk-level donut and a status overview; level slices filter the register, row clicks emit selection.',
  },
  keywords: ['risk', 'alert', '风险', '风险清单', '风险分布', '预警', '组织风险'],
  version: '1.0.0',
  variants: [{ zh: '风险清单', en: 'Risk register' }, { zh: '风险分布', en: 'Risk distribution' }],
  fields: [
    { key: 'label', label: { zh: '风险描述字段', en: 'Risk label field' }, role: 'label', required: true },
    { key: 'group', label: { zh: '风险等级字段', en: 'Risk level field' }, role: 'group', required: true },
    { key: 'value', label: { zh: '影响值字段', en: 'Impact field' }, role: 'value', required: true },
    { key: 'detail', label: { zh: '建议字段', en: 'Advice field' }, role: 'detail', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showDistribution: { type: 'boolean', title: { zh: '显示风险分布', en: 'Show distribution' }, default: true },
      showStatus: { type: 'boolean', title: { zh: '显示风险状态总览', en: 'Show status overview' }, default: true },
      maxRows: { type: 'number', title: { zh: '清单最大条数', en: 'Max register rows' }, default: 12, min: 3, max: 50, step: 1 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '分布配色', en: 'Distribution palette' }, default: [] },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击风险行', en: 'Risk row click' }, payload: '{ label, group, value }' },
    { type: 'selection', label: { zh: '选中风险或等级', en: 'Risk / level selection' }, payload: '{ label, group }' },
    { type: 'filter', label: { zh: '等级筛选', en: 'Level filter' }, payload: '{ field: "group", value: level }' },
    { type: 'drilldown', label: { zh: '下钻风险', en: 'Risk drilldown' }, payload: '{ label, value }' },
  ],
  sample: () => ({
    rows: [
      { risk: '关键技术岗位单点依赖', level: '高风险', impact: 92, advice: '建立岗位备份与知识共享机制，三个月内完成 AB 角配置' },
      { risk: '核心团队离职率上升', level: '高风险', impact: 85, advice: '启动保留面谈与激励复盘，重点覆盖高绩效骨干' },
      { risk: '组织层级偏多决策链长', level: '中风险', impact: 68, advice: '压缩汇报层级至四级，试点授权审批前移' },
      { risk: '跨部门协作流程不畅', level: '中风险', impact: 62, advice: '梳理跨域协作 SOP，设立联合例会与接口人制度' },
      { risk: '数字化人才储备不足', level: '中风险', impact: 57, advice: '制定专项招聘与内训计划，年内补充数据与架构岗位' },
      { risk: '新业务团队融合度低', level: '低风险', impact: 38, advice: '组织融合工作坊，明确共同目标与协作规则' },
      { risk: '办公场地集中度偏高', level: '低风险', impact: 24, advice: '评估分布式办公预案，完善远程协作基础设施' },
    ],
    mapping: { label: 'risk', group: 'level', value: 'impact', detail: 'advice' },
  }),
  prepare: prepareOrgRisk,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const showDistribution = config['showDistribution'] !== false
    const showStatus = config['showStatus'] !== false
    const maxRows = typeof config['maxRows'] === 'number' ? Math.max(3, Math.round(config['maxRows'])) : 12
    const [level, setLevel] = useState('')
    const filterLevel = typeof filter['group'] === 'string' && filter['group'] !== '' ? (filter['group'] as string) : ''
    const activeLevel = filterLevel !== '' ? filterLevel : level
    if (data.risks.length === 0) {
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
          暂无风险数据
        </div>
      )
    }
    const pad = 10
    const gap = 8
    const headerH = 26
    const bodyH = Math.max(150, height - pad * 2 - headerH - gap)
    const sideW = showDistribution ? Math.max(210, Math.round((width - pad * 2 - gap) * 0.38)) : 0
    const listW = Math.max(240, width - pad * 2 - gap - sideW)
    const sideInnerH = showStatus && showDistribution ? bodyH - 20 - gap : bodyH - 20
    const pieH = showStatus ? Math.max(110, Math.round(sideInnerH * 0.55)) : bodyH - 20
    const statusH = sideInnerH - pieH
    const rows = (activeLevel === '' ? data.risks : data.risks.filter(risk => risk.level === activeLevel)).slice(0, maxRows)
    const levelColor = (name: string): string => {
      const status = levelStatus(name)
      return status === 'danger' ? THEME.danger : status === 'warn' ? THEME.warn : status === 'ok' ? THEME.ok : THEME.accent
    }
    const pieEmit = (type: Parameters<typeof emit>[0], payload: Record<string, unknown>): void => {
      emit(type, payload)
      if (type === 'selection') {
        const name = stringify(payload['category'])
        if (name !== '') {
          setLevel(name)
          emit('filter', { field: 'group', value: name })
        }
      }
    }
    return (
      <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', padding: pad, display: 'flex', flexDirection: 'column', gap, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: headerH, flex: 'none' }}>
          <span style={{ color: THEME.title, fontSize: 13, fontWeight: 600 }}>组织风险分析</span>
          {activeLevel !== '' && (
            <>
              <span style={{ color: THEME.text, fontSize: 11 }}>等级：{activeLevel}</span>
              <button
                onClick={() => {
                  setLevel('')
                  clearFilter()
                }}
                style={{ border: `1px solid ${THEME.cardBorder}`, background: 'transparent', color: THEME.textDim, borderRadius: 8, fontSize: 10, padding: '1px 8px', cursor: 'pointer' }}
              >
                ✕ 清除筛选
              </button>
            </>
          )}
        </div>
        <div style={{ display: 'flex', gap, height: bodyH, flex: 'none' }}>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
            <span style={{ color: THEME.textDim, fontSize: 11, padding: '4px 8px 0' }}>风险清单</span>
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '2px 6px 6px' }}>
              {rows.length === 0 ? (
                <div style={{ color: THEME.textDim, fontSize: 12, padding: 12, textAlign: 'center' }}>暂无数据</div>
              ) : rows.map(risk => (
                <div
                  key={risk.label}
                  onClick={() => {
                    emit('click', { label: risk.label, group: risk.level, value: risk.impact })
                    emit('selection', { label: risk.label, group: risk.level })
                  }}
                  onDoubleClick={() => emit('drilldown', { label: risk.label, value: risk.impact })}
                  style={{
                    display: 'flex', alignItems: 'flex-start', gap: 8, padding: '6px 8px', borderRadius: 6, cursor: 'pointer',
                    background: activeLevel !== '' && risk.level === activeLevel ? `${levelColor(risk.level)}18` : 'transparent',
                  }}
                >
                  <span
                    title={risk.level}
                    style={{ width: 8, height: 8, flex: 'none', marginTop: 5, borderRadius: '50%', background: levelColor(risk.level) }}
                  />
                  <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ color: THEME.title, fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {risk.label}
                    </span>
                    <span style={{ color: THEME.textDim, fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      建议：{risk.advice === '' ? '—' : risk.advice}
                    </span>
                  </div>
                  <div style={{ flex: 'none', textAlign: 'right' }}>
                    <div style={{ color: THEME.text, fontSize: 11 }}>影响 {formatNumber(risk.impact)}</div>
                    <div style={{ color: levelColor(risk.level), fontSize: 10 }}>{risk.level}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          {showDistribution && (
            <div style={{ width: sideW, flex: 'none', display: 'flex', flexDirection: 'column', gap }}>
              <div style={{ height: pieH, flex: 'none', display: 'flex', flexDirection: 'column', border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
                <span style={{ color: THEME.textDim, fontSize: 11, padding: '4px 8px 0' }}>风险分布</span>
                {pieChart.render({
                  data: data.pie,
                  config: { mode: 'donut', showLegend: true, showLabels: true, showPercent: true },
                  style: { accent, palette: style['palette'] },
                  width: sideW,
                  height: pieH - 20,
                  emit: pieEmit,
                  filter,
                  clearFilter,
                })}
              </div>
              {showStatus && (
                <div style={{ height: statusH, flex: 'none', display: 'flex', flexDirection: 'column', border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
                  <span style={{ color: THEME.textDim, fontSize: 11, padding: '4px 8px 0' }}>风险状态总览</span>
                  <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '0 6px 4px' }}>
                    {statusIndicator.render({
                      data: { items: data.status },
                      config: { pulse: true, showLabel: true, size: 10 },
                      style: { accent },
                      width: sideW - 12,
                      height: statusH - 20,
                      emit,
                      filter,
                      clearFilter,
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    )
  },
})
