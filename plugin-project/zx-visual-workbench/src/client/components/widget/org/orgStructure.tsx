/**
 * Organization structure widget: the process org tree plus headcount overview
 * metric cards (departments, headcount, span of control).
 */

import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME, formatNumber } from '../../../registry/toolkit'
import { metricCard } from '../../ui/metricCard'
import { orgTree } from '../../process/relation/orgTree'

interface OrgStructureData {
  tree: ReturnType<typeof orgTree.prepare>
  metrics: { departments: number; headcount: number; span: number }
}

/** First non-empty string among the candidate fields of a row. */
function pickText(row: Record<string, unknown>, keys: (string | undefined)[]): string {
  for (const key of keys) {
    if (key === undefined) continue
    const value = stringify(row[key])
    if (value !== '') return value
  }
  return ''
}

function prepareOrgStructure(bound: BoundData, config: Record<string, unknown>): OrgStructureData {
  const nodeKeys = [bound.mapping.node, 'id', 'node']
  const parentKeys = [bound.mapping.relation, 'parent', 'relation']
  const valueKeys = [bound.mapping.value, 'value', 'count', 'headcount']
  const ids = new Set<string>()
  const parentOf = new Map<string, string>()
  let headcount = 0
  bound.rows.forEach((row, index) => {
    const id = pickText(row, nodeKeys) || `node-${index + 1}`
    ids.add(id)
    parentOf.set(id, pickText(row, parentKeys))
    const raw = Number(pickText(row, valueKeys))
    headcount += Number.isFinite(raw) ? raw : 0
  })
  const parentIds = new Set<string>()
  let edges = 0
  for (const [id, parent] of parentOf) {
    if (parent !== '' && parent !== id && ids.has(parent)) {
      parentIds.add(parent)
      edges += 1
    }
  }
  return {
    tree: orgTree.prepare(bound, config),
    metrics: {
      departments: ids.size,
      headcount,
      span: parentIds.size > 0 ? Math.round((edges / parentIds.size) * 10) / 10 : 0,
    },
  }
}

export const orgStructure = defineComponent<OrgStructureData>({
  id: 'widget.org-structure',
  kind: 'widget',
  source: 'self',
  name: { zh: '组织结构控件', en: 'Org structure widget' },
  description: {
    zh: '组织画像结构视图：组织架构树（层级布局、展开收起、点击选中）+ 部门数/总人数/管理幅度概览指标卡。',
    en: 'Organization structure view: the organization tree with expand/collapse and selection, plus department/headcount/span-of-control metric cards.',
  },
  keywords: ['org', 'structure', 'tree', '组织', '架构', '组织树', '部门', '管理幅度'],
  version: '1.0.0',
  variants: [{ zh: '带概览指标', en: 'With overview metrics' }, { zh: '横向树', en: 'Horizontal tree' }, { zh: '纵向树', en: 'Vertical tree' }],
  fields: [
    { key: 'node', label: { zh: '节点id字段', en: 'Node id field' }, role: 'node', required: true },
    { key: 'relation', label: { zh: '父节点字段', en: 'Parent id field' }, role: 'relation', required: true },
    { key: 'label', label: { zh: '部门名称字段', en: 'Label field' }, role: 'label', required: true },
    { key: 'value', label: { zh: '人数字段', en: 'Headcount field' }, role: 'value', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showOverview: { type: 'boolean', title: { zh: '显示概览指标', en: 'Show overview metrics' }, default: true },
      orientation: {
        type: 'enum',
        title: { zh: '树方向', en: 'Tree orientation' },
        default: 'horizontal',
        options: [
          { value: 'horizontal', label: { zh: '横向（根在左）', en: 'Horizontal (root left)' } },
          { value: 'vertical', label: { zh: '纵向（根在上）', en: 'Vertical (root top)' } },
        ],
      },
      showCount: { type: 'boolean', title: { zh: '显示人数徽章', en: 'Show headcount badge' }, default: true },
      collapseDepth: { type: 'number', title: { zh: '默认展开层级', en: 'Collapse depth' }, default: 2, min: 0, max: 8, step: 1 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '层级配色', en: 'Level palette' }, default: [] },
      compact: { type: 'boolean', title: { zh: '紧凑模式', en: 'Compact' }, default: false },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击节点', en: 'Node click' }, payload: '{ node, label, value }' },
    { type: 'selection', label: { zh: '选中节点', en: 'Node selection' }, payload: '{ node }' },
    { type: 'expand', label: { zh: '展开节点', en: 'Node expand' }, payload: '{ node }' },
    { type: 'collapse', label: { zh: '收起节点', en: 'Node collapse' }, payload: '{ node }' },
  ],
  sample: () => ({
    rows: [
      { deptId: 'D000', parentId: '', deptName: '集团总部', headcount: 32 },
      { deptId: 'D100', parentId: 'D000', deptName: '战略发展部', headcount: 18 },
      { deptId: 'D200', parentId: 'D000', deptName: '技术中心', headcount: 686 },
      { deptId: 'D210', parentId: 'D200', deptName: '平台研发部', headcount: 238 },
      { deptId: 'D220', parentId: 'D200', deptName: '数据智能部', headcount: 176 },
      { deptId: 'D230', parentId: 'D200', deptName: '基础架构部', headcount: 152 },
      { deptId: 'D240', parentId: 'D200', deptName: '质量保障部', headcount: 120 },
      { deptId: 'D300', parentId: 'D000', deptName: '产品中心', headcount: 214 },
      { deptId: 'D310', parentId: 'D300', deptName: '产品一部', headcount: 96 },
      { deptId: 'D320', parentId: 'D300', deptName: '产品二部', headcount: 78 },
      { deptId: 'D330', parentId: 'D300', deptName: '设计中心', headcount: 40 },
      { deptId: 'D400', parentId: 'D000', deptName: '营销中心', headcount: 318 },
      { deptId: 'D410', parentId: 'D400', deptName: '华北大区', headcount: 132 },
      { deptId: 'D420', parentId: 'D400', deptName: '华南大区', headcount: 106 },
      { deptId: 'D430', parentId: 'D400', deptName: '渠道合作部', headcount: 80 },
      { deptId: 'D500', parentId: 'D000', deptName: '职能中心', headcount: 148 },
      { deptId: 'D510', parentId: 'D500', deptName: '人力资源部', headcount: 42 },
      { deptId: 'D520', parentId: 'D500', deptName: '财务部', headcount: 38 },
      { deptId: 'D530', parentId: 'D500', deptName: '法务合规部', headcount: 26 },
      { deptId: 'D540', parentId: 'D500', deptName: '行政管理部', headcount: 42 },
    ],
    mapping: { node: 'deptId', relation: 'parentId', label: 'deptName', value: 'headcount' },
  }),
  prepare: prepareOrgStructure,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const showOverview = config['showOverview'] !== false
    const cards = [
      { label: '部门数', value: data.metrics.departments, unit: '个' },
      { label: '总人数', value: data.metrics.headcount, unit: '人' },
      { label: '管理幅度', value: data.metrics.span, unit: '人/管理者' },
    ]
    const metricsH = showOverview ? 76 : 0
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%', height: '100%', boxSizing: 'border-box', padding: 10, overflow: 'hidden' }}>
        {showOverview && (
          <div style={{ display: 'flex', gap: 8, flex: 'none' }}>
            {cards.map(card => (
              <div key={card.label} style={{ flex: 1, minWidth: 0, border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.bg }}>
                {metricCard.render({
                  data: { value: card.value, label: card.label, unit: card.unit },
                  config: { clickable: true, showDelta: false },
                  style: { accent, valueSize: 22, align: 'left' },
                  width, height: metricsH, emit, filter, clearFilter,
                })}
              </div>
            ))}
          </div>
        )}
        <div style={{ flex: 1, minHeight: 0, border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
          {orgTree.render({
            data: data.tree,
            config: {
              orientation: config['orientation'] === 'vertical' ? 'vertical' : 'horizontal',
              showCount: config['showCount'] !== false,
              collapseDepth: typeof config['collapseDepth'] === 'number' ? config['collapseDepth'] : 2,
              nodeStyle: 'box',
            },
            style: { accent, palette: style['palette'], compact: style['compact'] === true },
            width: width - 20,
            height: Math.max(120, height - 20 - metricsH - (showOverview ? 8 : 0)),
            emit,
            filter,
            clearFilter,
          })}
        </div>
      </div>
    )
  },
})
