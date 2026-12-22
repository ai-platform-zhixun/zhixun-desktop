import { createSampleDataset } from './sampleDatasets.ts'
import { PROJECT_DELIVERY_TEMPLATE } from './galleryTemplates.ts'
import type { Block, Page, TransformOp, WorkbenchDoc } from './types'

type Card = Omit<Block, 'x' | 'y'>

function card(id: string, componentId: string, title: string, w: number, h: number, sourceId: string,
  mapping: Block['binding']['mapping'], props: Block['props'] = {}, transforms: TransformOp[] = []): Card {
  return { id, componentId, title, w, h, props, style: {}, binding: { sourceId, mapping, transforms } }
}
function metric(id: string, title: string, source: string, value: string, unit = '', aggregation = 'first'): Card {
  return card(id, 'ui.metric-card', title, 4, 3, source, { value }, { label: title, unit, aggregation, clickable: false })
}
function grouped(groupField: string, valueField: string): TransformOp {
  return { op: 'aggregate', groupField, valueField, fn: 'sum' }
}
function page(id: string, name: string, rows: Card[][], filters: Page['filters'] = []): Page {
  let y = 0
  const blocks = rows.flatMap(row => {
    let x = 0
    const positioned = row.map(item => {
      const block = { ...item, x, y }
      x += item.w
      return block
    })
    y += Math.max(...row.map(item => item.h))
    return positioned
  })
  return { id, name, layout: 'grid', blocks, filters }
}
function workbench(id: string, name: string, description: string, pages: Page[], sourceIds: string[]): WorkbenchDoc {
  const dataSources = sourceIds.map(sourceId => {
    const source = createSampleDataset(sourceId)
    if (!source) throw new Error('Unknown bundled dataset ' + sourceId)
    return source
  })
  const versions = new Map(dataSources.map(source => [source.id, source.dataset]))
  const boundPages = pages.map(item => ({ ...item, blocks: item.blocks.map(block => {
    const dataset = versions.get(block.binding.sourceId)
    return dataset ? { ...block, binding: { ...block.binding, datasetId: dataset.datasetId, version: dataset.version } } : block
  }) }))
  return { id, name, description, version: '1.0.0', updatedAt: '', pages: boundPages, dataSources,
    theme: { mode: 'light', accent: '#2475d9', density: 'compact' }, interactions: [],
    dependencies: Object.fromEntries(pages.flatMap(item => item.blocks.map(block => [block.componentId, '1.0.0']))) }
}

function projectDeliveryTemplate(): WorkbenchDoc {
  const summary = 'example-project-kpis'
  const trend = 'example-project-portfolio'
  const deliveries = 'example-project-deliveries'
  const budget = 'example-project-budget'
  const palette = ['#3067d8', '#0c927f', '#aa641b', '#7265bc', '#51839c', '#a75470']
  const place = (item: Card, x: number, y: number, width: number, height: number): Block => ({ ...item, x, y, width, height })
  const kpi = (id: string, title: string, value: string, x: number, color: string, lowerIsBetter = false) => place({
    ...metric(id, title, summary, value, '项', 'sum'), style: { accent: color, valueSize: 36 },
    binding: { sourceId: summary, mapping: { value, detail: '上期' + value }, transforms: [] },
    props: { label: '', unit: '项', aggregation: 'sum', clickable: false, deltaLabel: '较五月', showComparison: true, lowerIsBetter },
  }, x, 0, 436, 158)
  const blocks = [
    place({ ...card('period', 'ui.text-block', '报告周期', 3, 4, summary, {},
      { text: '2026 年 6 月\n汇报范围 · 平台建设、客户交付、流程改善', evidence: '效果示意。评价、收益及投入基于重点验收样本。' }),
      style: { fontSize: 16 } }, 0, 0, 384, 158),
    kpi('started', '六月新立项', '新立项', 400, palette[0]!),
    kpi('delayed', '六月延期项目', '延期', 852, palette[2]!, true),
    kpi('accepted', '六月已验收', '已验收', 1304, palette[1]!),
    place({ ...card('feedback', 'chart.pie', '重点项目验收评价', 4, 8, deliveries,
      { category: '评价', value: '样本数' }, { mode: 'donut', innerRadius: 0.62, showLabels: false }),
      style: { palette: ['#3067d8', '#0c927f', '#aa641b'] } }, 0, 174, 448, 325),
    place({ ...card('progress', 'chart.line', '里程碑按期率 · %', 12, 8, trend,
      { category: '月份', value: '按期率', series: '项目组合' }, { mode: 'multi', showPoints: true, yMin: 50, yMax: 100 }),
      style: { palette } }, 464, 174, 1276, 325),
    place({ ...card('returns', 'chart.bar', '重点项目收益 · 万元', 5, 8, deliveries,
      { category: '项目', value: '收益' }, { orientation: 'horizontal', showValues: true, colorMode: 'accent' },
      [{ op: 'sort', field: '收益', order: 'desc' }]), style: { accent: palette[0] } }, 0, 515, 452, 326),
    place({ ...card('allocation', 'chart.treemap', '重点项目投入 · 人日', 7, 8, deliveries,
      { category: '项目', value: '投入' }, { showValues: true, showLegend: false, padding: 2 }), style: { palette } }, 468, 515, 624, 326),
    place(card('budget', 'chart.waterfall', '六月预算变动 · 万元', 7, 8, budget,
      { category: '步骤', value: '金额', group: '步骤' }, {}, [grouped('步骤', '金额')]), 1108, 515, 632, 326),
  ]
  const { id, zh } = PROJECT_DELIVERY_TEMPLATE
  return { ...workbench(id, zh, '单屏查看立项与验收、里程碑进度、重点项目收益和预算变动。', [
    { id: 'delivery', name: zh, positioning: 'freeform', layout: 'grid', blocks,
      filters: [{ id: 'portfolio', label: '项目组合', field: '项目组合', options: ['平台建设', '客户交付', '流程改善'] }] },
  ], [summary, trend, deliveries, budget]), templateId: id }
}

export function createDatasetTemplates(): WorkbenchDoc[] {
  const profile = 'example-employees'
  const performance = 'example-performance'
  const career = 'example-career'
  const hours = 'example-work-hours'
  const sales = 'example-regional-sales'
  const roster = createSampleDataset(profile)!
  const markets = createSampleDataset(sales)!
  const employeeIds = roster.rows.map(row => String(row.员工编号))
  const months = [...new Set(markets.rows.map(row => String(row.月份)))]
  const departmentOptions = [...new Set(roster.rows.map(row => String(row.部门)))]
  const regionOptions = [...new Set(markets.rows.map(row => String(row.区域)))]
  const teamFilter = [{ id: 'department', label: '部门', field: '部门', options: departmentOptions }]
  return [
    projectDeliveryTemplate(),
    workbench('template-employee-portrait', '员工画像', '按员工编号查看个人资料、季度绩效、任职经历、培训和项目成果。', [
      page('portrait', '个人档案', [
        [{ ...card('identity', 'widget.employee-info', '员工资料', 12, 5, profile,
          { label: '姓名', category: '岗位', group: '部门', detail: '档案摘要' }, { showMetrics: false }),
        style: { avatarSize: 40 } }],
        [card('quarterly', 'chart.line', '季度绩效', 6, 6, performance,
          { category: '季度', value: '绩效评分' }, { showPoints: true }, [{ op: 'sort', field: '季度', order: 'asc' }]),
        card('career', 'widget.employee-timeline', '任职和发展经历', 6, 7, career,
          { time: '日期', label: '事项', series: '类型', detail: '成果记录' })],
        [card('evidence', 'ui.table', '经历与成果明细', 12, 6, career,
          { label: '日期', detail: '类型,事项,成果记录' }, { maxRows: 6 })],
      ], [{ id: 'employee', label: '员工编号', field: '员工编号', options: employeeIds, defaultValue: employeeIds[0], required: true }]),
    ], [profile, performance, career]),
    workbench('template-staffing-overview', '组织人员概览', '看在职规模、部门分布、人员任职阶段和花名册。', [
      page('staffing', '人员结构', [
        [metric('headcount', '在职人数', profile, '在职人数', '人'),
          metric('department-count', '部门数', profile, '部门', '个', 'countDistinct'),
          metric('office-count', '工作地点数', profile, '工作地', '个', 'countDistinct')],
        [card('headcount-by-team', 'chart.bar', '各部门在职人数', 6, 5, profile,
          { category: '部门', value: '在职人数' }, { orientation: 'horizontal' }),
        card('tenure-stages', 'chart.bar', '任职阶段分布', 6, 5, profile,
          { category: '任职阶段', value: '在职人数' })],
        [card('roster', 'ui.table', '员工花名册', 12, 6, profile,
          { label: '员工编号', detail: '姓名,部门,岗位,工作地,入职日期,任职状态' }, { maxRows: 8 })],
      ], teamFilter),
    ], [profile]),
    workbench('template-team-hours', '团队工时周报', '从人日工时核对常规工时、已核定加班和请假或待核实记录。', [
      page('hours', '工时周报', [
        [metric('hours-total', '实际工时', hours, '工时合计', '小时'),
          metric('hours-regular', '常规工时', hours, '常规工时', '小时', 'sum'),
          metric('hours-overtime', '核定加班', hours, '加班合计', '小时')],
        [card('hours-by-day', 'chart.line', '每日实际工时', 7, 5, hours, { category: '日期', value: '工时合计' },
          { showPoints: true }, [{ op: 'sort', field: '日期', order: 'asc' }]),
        card('hours-by-employee', 'chart.bar', '核定加班排行', 5, 5, hours,
          { category: '员工编号', value: '加班合计' }, { orientation: 'horizontal' }, [{ op: 'sort', field: '加班合计', order: 'desc' }])],
        [card('hours-records', 'ui.table', '人日工时与核查记录', 12, 8, hours,
          { label: '日期', detail: '员工编号,姓名,部门,常规工时,核定加班,实际工时,核查状态' }, { maxRows: 20 })],
      ], teamFilter),
    ], [hours]),
    workbench('template-region-attainment', '区域经营达成', '按月看收入达成率和区域差额，追查按月趋势与明细。', [
      page('attainment', '目标达成', [
        [metric('sales-target', '收入目标', sales, '目标合计', '万元'),
          metric('sales-actual', '实际收入', sales, '收入合计', '万元'),
          metric('sales-attainment', '整体达成率', sales, '目标达成率')],
        [card('sales-gap', 'chart.bar', '各区域收入差额（万元）', 7, 6, sales,
          { category: '区域', value: '收入差额' }, { orientation: 'horizontal' },
          [grouped('区域', '收入差额'), { op: 'sort', field: '收入差额', order: 'asc' }]),
        card('sales-detail', 'ui.table', '区域收入核对', 5, 6, sales,
          { label: '区域', detail: '目标收入,实际收入,收入差额' }, { maxRows: 6 })],
      ], [{ id: 'month', label: '月份', field: '月份', options: months, defaultValue: months.at(-1), required: true }]),
      page('trends', '历月趋势', [
        [card('actual-trend', 'chart.line', '实际收入趋势（万元）', 6, 6, sales,
          { category: '月份', value: '收入合计' }, { showPoints: true }, [{ op: 'sort', field: '月份', order: 'asc' }]),
        card('target-trend', 'chart.line', '收入目标趋势（万元）', 6, 6, sales,
          { category: '月份', value: '目标合计' }, { showPoints: true }, [{ op: 'sort', field: '月份', order: 'asc' }])],
        [card('trends-detail', 'ui.table', '区域月度明细', 12, 7, sales,
          { label: '月份', detail: '区域,目标收入,实际收入,收入差额' }, { maxRows: 12 })],
      ], [{ id: 'region', label: '区域', field: '区域', options: regionOptions }]),
    ], [sales]),
  ]
}
