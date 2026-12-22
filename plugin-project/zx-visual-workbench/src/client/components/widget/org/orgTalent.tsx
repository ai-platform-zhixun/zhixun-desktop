/**
 * Organization talent widget: tier-capability radar, tier-share progress bars
 * and a self-drawn talent ranking list.
 */

import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME, colorAt, formatNumber } from '../../../registry/toolkit'
import { radarChart } from '../../charts/basic/radar'
import { progressBar } from '../../ui/info/progressBar'

interface TalentPerson {
  name: string
  score: number
  target: number
  tier: string
}

interface TierStat {
  name: string
  count: number
  share: number
  avg: number
  avgTarget: number
}

interface OrgTalentData {
  people: TalentPerson[]
  tiers: TierStat[]
  radar: ReturnType<typeof radarChart.prepare>
  segments: { name: string; value: number; percent: number }[]
}

function prepareOrgTalent(bound: BoundData, _config: Record<string, unknown>): OrgTalentData {
  const categoryField = bound.mapping.category
  const valueField = bound.mapping.value
  const detailField = bound.mapping.detail
  const groupField = bound.mapping.group
  const people: TalentPerson[] = bound.rows.map((row, index) => {
    const name = categoryField === undefined ? '' : stringify(row[categoryField])
    const scoreRaw = valueField === undefined ? 0 : Number(row[valueField])
    const targetRaw = detailField === undefined ? 0 : Number(row[detailField])
    return {
      name: name === '' ? `人才 ${index + 1}` : name,
      score: Number.isFinite(scoreRaw) ? scoreRaw : 0,
      target: Number.isFinite(targetRaw) ? targetRaw : 0,
      tier: groupField === undefined ? '未分层' : stringify(row[groupField]) || '未分层',
    }
  })
  const tiers: TierStat[] = []
  const tierIndex = new Map<string, number>()
  for (const person of people) {
    let at = tierIndex.get(person.tier)
    if (at === undefined) {
      at = tiers.length
      tierIndex.set(person.tier, at)
      tiers.push({ name: person.tier, count: 0, share: 0, avg: 0, avgTarget: 0 })
    }
    const stat = tiers[at]
    stat.count += 1
    stat.avg += person.score
    stat.avgTarget += person.target
  }
  const total = people.length
  for (const stat of tiers) {
    stat.share = total > 0 ? stat.count / total : 0
    stat.avg = stat.count > 0 ? Math.round((stat.avg / stat.count) * 10) / 10 : 0
    stat.avgTarget = stat.count > 0 ? Math.round((stat.avgTarget / stat.count) * 10) / 10 : 0
  }
  const radarRows: Record<string, unknown>[] = []
  for (const stat of tiers) {
    radarRows.push({ tier: stat.name, kind: '梯队均分', score: stat.avg })
    radarRows.push({ tier: stat.name, kind: '目标要求', score: stat.avgTarget })
  }
  return {
    people,
    tiers,
    radar: radarChart.prepare(
      { rows: radarRows, mapping: { category: 'tier', value: 'score', series: 'kind' }, fields: ['tier', 'score', 'kind'] },
      {},
    ),
    segments: tiers.map(stat => ({ name: stat.name, value: stat.share, percent: stat.share * 100 })),
  }
}

export const orgTalent = defineComponent<OrgTalentData>({
  id: 'widget.org-talent',
  kind: 'widget',
  source: 'self',
  name: { zh: '人才队伍分析控件', en: 'Org talent widget' },
  description: {
    zh: '组织画像人才梯队：梯队能力雷达（均分对比目标要求）+ 梯队占比进度条 + 人才得分排名列表；点击梯队联动过滤排名，点击人才发出选中事件。',
    en: 'Talent pool analysis: tier capability radar (average vs target), tier-share progress bars and a score ranking list; tier clicks filter the list, talent clicks emit selection.',
  },
  keywords: ['talent', 'tier', 'ranking', 'radar', '人才', '梯队', '排名', '画像'],
  version: '1.0.0',
  variants: [{ zh: '梯队对比', en: 'Tier compare' }, { zh: '排名列表', en: 'Ranking list' }],
  fields: [
    { key: 'category', label: { zh: '人才姓名字段', en: 'Talent name field' }, role: 'category', required: true },
    { key: 'value', label: { zh: '综合得分字段', en: 'Score field' }, role: 'value', required: true },
    { key: 'detail', label: { zh: '目标得分字段', en: 'Target field' }, role: 'detail', required: true },
    { key: 'group', label: { zh: '梯队字段', en: 'Tier field' }, role: 'group', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      maxRank: { type: 'number', title: { zh: '排名显示条数', en: 'Ranking rows' }, default: 8, min: 3, max: 30, step: 1 },
      showTarget: { type: 'boolean', title: { zh: '显示目标对比', en: 'Show target compare' }, default: true },
      showTierShare: { type: 'boolean', title: { zh: '显示梯队占比', en: 'Show tier share' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '梯队配色', en: 'Tier palette' }, default: [] },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击人才', en: 'Talent click' }, payload: '{ name, tier, value }' },
    { type: 'selection', label: { zh: '选中人才或梯队', en: 'Talent / tier selection' }, payload: '{ name, tier }' },
    { type: 'filter', label: { zh: '梯队筛选', en: 'Tier filter' }, payload: '{ field: "group", value: tier }' },
    { type: 'drilldown', label: { zh: '下钻人才', en: 'Talent drilldown' }, payload: '{ name, value }' },
  ],
  sample: () => ({
    rows: [
      { name: '赵文博', score: 93, target: 88, tier: '领军人才' },
      { name: '孙梦洁', score: 91, target: 88, tier: '领军人才' },
      { name: '吴嘉懿', score: 87, target: 85, tier: '骨干人才' },
      { name: '郑晓峰', score: 85, target: 85, tier: '骨干人才' },
      { name: '冯亦驰', score: 82, target: 85, tier: '骨干人才' },
      { name: '陈思远', score: 79, target: 80, tier: '骨干人才' },
      { name: '韩雨桐', score: 76, target: 78, tier: '后备人才' },
      { name: '杨承宇', score: 74, target: 78, tier: '后备人才' },
      { name: '许静怡', score: 71, target: 75, tier: '后备人才' },
      { name: '何俊杰', score: 66, target: 72, tier: '新锐人才' },
      { name: '曹欣然', score: 63, target: 72, tier: '新锐人才' },
      { name: '邓子航', score: 61, target: 70, tier: '新锐人才' },
    ],
    mapping: { category: 'name', value: 'score', detail: 'target', group: 'tier' },
  }),
  prepare: prepareOrgTalent,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const maxRank = typeof config['maxRank'] === 'number' ? Math.max(3, Math.round(config['maxRank'])) : 8
    const showTarget = config['showTarget'] !== false
    const showTierShare = config['showTierShare'] !== false
    const [tier, setTier] = useState('')
    const filterTier = typeof filter['group'] === 'string' && filter['group'] !== '' ? (filter['group'] as string) : ''
    const activeTier = filterTier !== '' ? filterTier : tier
    if (data.people.length === 0) {
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
          暂无人才队伍数据
        </div>
      )
    }
    const pad = 10
    const gap = 8
    const headerH = 26
    const bodyH = Math.max(150, height - pad * 2 - headerH - gap)
    const radarW = Math.max(200, Math.round((width - pad * 2 - gap) * 0.46))
    const rightW = Math.max(180, width - pad * 2 - gap - radarW)
    const tierH = showTierShare ? Math.min(150, 40 + data.tiers.length * 26) : 0
    const filtered = (activeTier === '' ? data.people : data.people.filter(person => person.tier === activeTier))
      .slice()
      .sort((left, right) => right.score - left.score)
      .slice(0, maxRank)
    const tierEmit = (type: Parameters<typeof emit>[0], payload: Record<string, unknown>): void => {
      emit(type, payload)
      if (type === 'selection' || type === 'click') {
        const name = stringify(payload['segment'])
        if (name !== '') {
          setTier(name)
          emit('filter', { field: 'group', value: name })
        }
      }
    }
    const tierColor = (name: string): string => {
      const at = data.tiers.findIndex(stat => stat.name === name)
      return at >= 0 ? colorAt(at, style) : accent
    }
    return (
      <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', padding: pad, display: 'flex', flexDirection: 'column', gap, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: headerH, flex: 'none' }}>
          <span style={{ color: THEME.title, fontSize: 13, fontWeight: 600 }}>人才队伍分析</span>
          {activeTier !== '' && (
            <>
              <span style={{ color: THEME.text, fontSize: 11 }}>梯队：{activeTier}</span>
              <button
                onClick={() => {
                  setTier('')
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
          <div style={{ width: radarW, flex: 'none', minWidth: 0, display: 'flex', flexDirection: 'column', border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
            <span style={{ color: THEME.textDim, fontSize: 11, padding: '4px 8px 0' }}>梯队能力画像雷达</span>
            {radarChart.render({
              data: data.radar,
              config: { mode: 'compare', showArea: true, showDots: true, levels: 4 },
              style: { accent, palette: style['palette'] },
              width: radarW,
              height: bodyH - 20,
              emit,
              filter,
              clearFilter,
            })}
          </div>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap }}>
            {showTierShare && (
              <div style={{ height: tierH, flex: 'none', display: 'flex', flexDirection: 'column', border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
                <span style={{ color: THEME.textDim, fontSize: 11, padding: '4px 8px 0' }}>梯队占比</span>
                <div style={{ flex: 1, minHeight: 0, padding: '0 6px 4px' }}>
                  {progressBar.render({
                    data: { segments: data.segments },
                    config: { mode: 'single', showPercent: true, thickness: 8, warnAt: 0, dangerAt: 0 },
                    style: { accent, palette: style['palette'] },
                    width: rightW,
                    height: tierH - 20,
                    emit: tierEmit,
                    filter,
                    clearFilter,
                  })}
                </div>
              </div>
            )}
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
              <span style={{ color: THEME.textDim, fontSize: 11, padding: '4px 8px 0' }}>人才得分排名</span>
              <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '2px 6px 6px' }}>
                {filtered.length === 0 ? (
                  <div style={{ color: THEME.textDim, fontSize: 12, padding: 12, textAlign: 'center' }}>暂无数据</div>
                ) : filtered.map((person, index) => {
                  const rate = person.target > 0 ? Math.round((person.score / person.target) * 100) : 0
                  return (
                    <div
                      key={person.name}
                      onClick={() => {
                        emit('click', { name: person.name, tier: person.tier, value: person.score })
                        emit('selection', { name: person.name, tier: person.tier })
                      }}
                      onDoubleClick={() => emit('drilldown', { name: person.name, value: person.score })}
                      style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 6px', borderRadius: 6, cursor: 'pointer' }}
                    >
                      <span
                        style={{
                          width: 20, height: 20, flex: 'none', borderRadius: 5, fontSize: 11, display: 'flex', alignItems: 'center', justifyContent: 'center',
                          color: index < 3 ? THEME.title : THEME.textDim, background: index < 3 ? `${accent}33` : THEME.bg,
                        }}
                      >
                        {index + 1}
                      </span>
                      <span style={{ width: 64, flex: 'none', color: THEME.title, fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {person.name}
                      </span>
                      <span style={{ flex: 'none', color: tierColor(person.tier), fontSize: 10, border: `1px solid ${tierColor(person.tier)}55`, borderRadius: 8, padding: '1px 7px' }}>
                        {person.tier}
                      </span>
                      <div style={{ flex: 1, minWidth: 0, height: 6, borderRadius: 3, background: THEME.grid, overflow: 'hidden' }}>
                        <div style={{ width: `${Math.min(100, person.score)}%`, height: '100%', background: accent, borderRadius: 3 }} />
                      </div>
                      <span style={{ width: 74, flex: 'none', textAlign: 'right', color: THEME.text, fontSize: 11, whiteSpace: 'nowrap' }}>
                        {showTarget ? `${formatNumber(person.score)}/${formatNumber(person.target)}` : formatNumber(person.score)}
                        {showTarget && <span style={{ color: rate >= 100 ? THEME.ok : THEME.warn }}> {rate}%</span>}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  },
})
