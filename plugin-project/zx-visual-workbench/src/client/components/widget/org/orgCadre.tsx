/**
 * Organization cadre widget: cadre-four-modernizations summary, age-structure
 * bars, headline metric cards and a self-drawn cadre detail list.
 */

import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME, formatNumber } from '../../../registry/toolkit'
import { metricCard } from '../../ui/metricCard'
import { barChart } from '../../charts/bar'
import { summaryCard } from '../../ui/info/summaryCard'

interface CadrePerson {
  name: string
  age: number
  bucket: string
  profile: string
}

interface OrgCadreData {
  people: CadrePerson[]
  buckets: { name: string; count: number }[]
  bar: ReturnType<typeof barChart.prepare>
  summary: { label: string; value: number; trend: number[] }[]
  metrics: { total: number; avgAge: number }
}

function prepareOrgCadre(bound: BoundData, _config: Record<string, unknown>): OrgCadreData {
  const labelField = bound.mapping.label
  const valueField = bound.mapping.value
  const categoryField = bound.mapping.category
  const detailField = bound.mapping.detail
  const people: CadrePerson[] = bound.rows.map((row, index) => {
    const name = labelField === undefined ? '' : stringify(row[labelField])
    const ageRaw = valueField === undefined ? 0 : Number(row[valueField])
    return {
      name: name === '' ? `干部 ${index + 1}` : name,
      age: Number.isFinite(ageRaw) ? ageRaw : 0,
      bucket: categoryField === undefined ? '' : stringify(row[categoryField]) || '未分组',
      profile: detailField === undefined ? '' : stringify(row[detailField]),
    }
  })
  const buckets: { name: string; count: number }[] = []
  const bucketIndex = new Map<string, number>()
  for (const person of people) {
    let at = bucketIndex.get(person.bucket)
    if (at === undefined) {
      at = buckets.length
      bucketIndex.set(person.bucket, at)
      buckets.push({ name: person.bucket, count: 0 })
    }
    buckets[at].count += 1
  }
  const total = people.length
  const avgAge = total > 0 ? Math.round((people.reduce((acc, person) => acc + person.age, 0) / total) * 10) / 10 : 0
  const percent = (matched: number): number => (total > 0 ? Math.round((matched / total) * 1000) / 10 : 0)
  const young = people.filter(person => person.age <= 45).length
  const educated = people.filter(person => /本科|硕士|博士|研究生|EMBA/.test(person.profile)).length
  const senior = people.filter(person => /高级|正高|教授|总师|研究员/.test(person.profile)).length
  return {
    people,
    buckets,
    bar: barChart.prepare(
      {
        rows: buckets.map(bucket => ({ bucket: bucket.name, count: bucket.count })),
        mapping: { category: 'bucket', value: 'count' },
        fields: ['bucket', 'count'],
      },
      {},
    ),
    summary: [
      { label: '平均年龄', value: avgAge, trend: [avgAge] },
      { label: '年轻化·45岁以下占比', value: percent(young), trend: [percent(young)] },
      { label: '知识化·本科及以上占比', value: percent(educated), trend: [percent(educated)] },
      { label: '专业化·高级职称占比', value: percent(senior), trend: [percent(senior)] },
    ],
    metrics: { total, avgAge },
  }
}

export const orgCadre = defineComponent<OrgCadreData>({
  id: 'widget.org-cadre',
  kind: 'widget',
  source: 'self',
  name: { zh: '干部队伍分析控件', en: 'Org cadre widget' },
  description: {
    zh: '组织画像干部队伍：干部四化指标摘要、年龄结构柱状图、干部总数/平均年龄指标卡与干部明细列表；点击年龄段联动过滤明细。',
    en: 'Cadre analysis: four-modernizations summary metrics, age-structure bars, total/average-age metric cards and a cadre detail list; age-bucket clicks filter the list.',
  },
  keywords: ['cadre', '干部', '四化', '年龄结构', '班子', '队伍'],
  version: '1.0.0',
  variants: [{ zh: '指标总览', en: 'Metrics overview' }, { zh: '明细列表', en: 'Detail list' }],
  fields: [
    { key: 'label', label: { zh: '干部姓名字段', en: 'Name field' }, role: 'label', required: true },
    { key: 'value', label: { zh: '年龄字段', en: 'Age field' }, role: 'value', required: true },
    { key: 'category', label: { zh: '年龄段字段', en: 'Age bucket field' }, role: 'category', required: true },
    { key: 'detail', label: { zh: '职务学历字段', en: 'Profile field' }, role: 'detail', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showMetrics: { type: 'boolean', title: { zh: '显示指标卡', en: 'Show metric cards' }, default: true },
      showSummary: { type: 'boolean', title: { zh: '显示四化指标', en: 'Show summary metrics' }, default: true },
      maxRows: { type: 'number', title: { zh: '明细最大条数', en: 'Max detail rows' }, default: 20, min: 5, max: 100, step: 1 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '柱体配色', en: 'Bar palette' }, default: [] },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击明细', en: 'Detail click' }, payload: '{ label, value, category }' },
    { type: 'selection', label: { zh: '选中明细或年龄段', en: 'Detail / bucket selection' }, payload: '{ label, category }' },
    { type: 'filter', label: { zh: '年龄段筛选', en: 'Age bucket filter' }, payload: '{ field: "category", value: bucket }' },
  ],
  sample: () => ({
    rows: [
      { name: '林振华', age: 54, bucket: '46-55岁', profile: '总经理·硕士·正高级工程师' },
      { name: '苏文清', age: 49, bucket: '46-55岁', profile: '副总经理·博士·研究员' },
      { name: '周立群', age: 52, bucket: '46-55岁', profile: '财务总监·本科·高级会计师' },
      { name: '徐若楠', age: 43, bucket: '36-45岁', profile: '技术副总·硕士·高级工程师' },
      { name: '黄志远', age: 45, bucket: '36-45岁', profile: '营销总监·本科·高级经济师' },
      { name: '潘书宁', age: 41, bucket: '36-45岁', profile: '人力资源总监·硕士' },
      { name: '姚建华', age: 38, bucket: '36-45岁', profile: '数据智能部总经理·博士·高级工程师' },
      { name: '崔明轩', age: 36, bucket: '36-45岁', profile: '产品中心总经理·硕士' },
      { name: '范晓芸', age: 34, bucket: '35岁以下', profile: '平台研发部副总经理·硕士·工程师' },
      { name: '谭皓宇', age: 33, bucket: '35岁以下', profile: '质量保障部总经理·本科·工程师' },
      { name: '袁思琪', age: 31, bucket: '35岁以下', profile: '设计中心总监·硕士·工程师' },
      { name: '贺兰亭', age: 57, bucket: '56岁以上', profile: '监事会主席·本科·高级政工师' },
    ],
    mapping: { label: 'name', value: 'age', category: 'bucket', detail: 'profile' },
  }),
  prepare: prepareOrgCadre,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const showMetrics = config['showMetrics'] !== false
    const showSummary = config['showSummary'] !== false
    const maxRows = typeof config['maxRows'] === 'number' ? Math.max(5, Math.round(config['maxRows'])) : 20
    const [bucket, setBucket] = useState('')
    const filterBucket = typeof filter['category'] === 'string' && filter['category'] !== '' ? (filter['category'] as string) : ''
    const activeBucket = filterBucket !== '' ? filterBucket : bucket
    if (data.people.length === 0) {
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
          暂无干部数据
        </div>
      )
    }
    const pad = 10
    const gap = 8
    const headerH = 26
    const topH = showMetrics || showSummary ? 112 : 0
    const bodyH = Math.max(150, height - pad * 2 - headerH - gap - topH - gap)
    const barW = Math.max(200, Math.round((width - pad * 2 - gap) * 0.42))
    const listW = Math.max(200, width - pad * 2 - gap - barW)
    const barEmit = (type: Parameters<typeof emit>[0], payload: Record<string, unknown>): void => {
      emit(type, payload)
      if (type === 'selection') {
        const name = stringify(payload['category'])
        if (name !== '') {
          setBucket(name)
          emit('filter', { field: 'category', value: name })
        }
      }
    }
    const rows = (activeBucket === '' ? data.people : data.people.filter(person => person.bucket === activeBucket)).slice(0, maxRows)
    return (
      <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', padding: pad, display: 'flex', flexDirection: 'column', gap, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: headerH, flex: 'none' }}>
          <span style={{ color: THEME.title, fontSize: 13, fontWeight: 600 }}>干部队伍分析</span>
          {activeBucket !== '' && (
            <>
              <span style={{ color: THEME.text, fontSize: 11 }}>年龄段：{activeBucket}</span>
              <button
                onClick={() => {
                  setBucket('')
                  clearFilter()
                }}
                style={{ border: `1px solid ${THEME.cardBorder}`, background: 'transparent', color: THEME.textDim, borderRadius: 8, fontSize: 10, padding: '1px 8px', cursor: 'pointer' }}
              >
                ✕ 清除筛选
              </button>
            </>
          )}
        </div>
        {(showMetrics || showSummary) && (
          <div style={{ display: 'flex', gap, height: topH, flex: 'none' }}>
            {showMetrics && (
              <div style={{ display: 'flex', gap, flex: 'none' }}>
                {[
                  { label: '干部总数', value: data.metrics.total, unit: '人' },
                  { label: '平均年龄', value: data.metrics.avgAge, unit: '岁' },
                ].map(card => (
                  <div key={card.label} style={{ width: 132, border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.bg, overflow: 'hidden' }}>
                    {metricCard.render({
                      data: { value: card.value, label: card.label, unit: card.unit },
                      config: { clickable: true, showDelta: false },
                      style: { accent, valueSize: 22, align: 'left' },
                      width: 132, height: topH, emit, filter, clearFilter,
                    })}
                  </div>
                ))}
              </div>
            )}
            {showSummary && (
              <div style={{ flex: 1, minWidth: 0, border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
                {summaryCard.render({
                  data: { items: data.summary.map(item => ({ label: item.label, value: item.value, trend: item.trend })) },
                  config: { showTrend: true, columns: 4 },
                  style: { accent, valueSize: 18, radius: 6 },
                  width: Math.max(220, width - pad * 2 - 280),
                  height: topH,
                  emit,
                  filter,
                  clearFilter,
                })}
              </div>
            )}
          </div>
        )}
        <div style={{ display: 'flex', gap, height: bodyH, flex: 'none' }}>
          <div style={{ width: barW, flex: 'none', minWidth: 0, display: 'flex', flexDirection: 'column', border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
            <span style={{ color: THEME.textDim, fontSize: 11, padding: '4px 8px 0' }}>年龄结构</span>
            {barChart.render({
              data: data.bar,
              config: { orientation: 'vertical', mode: 'single', showValues: true, showGrid: true },
              style: { accent, palette: style['palette'] },
              width: barW,
              height: bodyH - 20,
              emit: barEmit,
              filter,
              clearFilter,
            })}
          </div>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
            <span style={{ color: THEME.textDim, fontSize: 11, padding: '4px 8px 0' }}>干部明细</span>
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '2px 6px 6px' }}>
              {rows.length === 0 ? (
                <div style={{ color: THEME.textDim, fontSize: 12, padding: 12, textAlign: 'center' }}>暂无数据</div>
              ) : rows.map(person => (
                <div
                  key={person.name}
                  onClick={() => {
                    emit('click', { label: person.name, value: person.age, category: person.bucket })
                    emit('selection', { label: person.name, category: person.bucket })
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 6px', borderRadius: 6, cursor: 'pointer' }}
                >
                  <span style={{ width: 60, flex: 'none', color: THEME.title, fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {person.name}
                  </span>
                  <span style={{ flex: 'none', color: accent, fontSize: 10, border: `1px solid ${accent}55`, borderRadius: 8, padding: '1px 7px' }}>
                    {person.bucket}
                  </span>
                  <span style={{ flex: 1, minWidth: 0, color: THEME.text, fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {person.profile}
                  </span>
                  <span style={{ flex: 'none', color: THEME.textDim, fontSize: 11 }}>
                    {formatNumber(person.age)} 岁
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  },
})
