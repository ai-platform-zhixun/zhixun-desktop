import { datasetVersion } from './datasetSnapshot.ts'
import type { DataSource, DatasetField, MetricDefinition } from './types'

type RecordRow = Record<string, string | number>

const textField = (fieldId: string, label: string, role: DatasetField['role'] = 'dimension'): DatasetField => ({
  fieldId, label, role, type: 'text', nullable: false,
})
const measure = (fieldId: string, label: string, unit?: string): DatasetField => ({
  fieldId, label, role: 'measure', type: 'number', nullable: false, unit,
})
const date = (fieldId: string, label: string, period: 'day' | 'month' = 'day'): DatasetField => ({
  fieldId, label, role: 'time', type: 'date', nullable: false, timeZone: 'Asia/Shanghai', period,
})

function dataset(id: string, name: string, grain: string, fields: DatasetField[], keyFields: string[],
  rows: RecordRow[], metrics: MetricDefinition[] = []): DataSource {
  const source: DataSource = { id, name, kind: 'inline', classification: 'sample', fields: fields.map(field => field.fieldId), rows }
  return { ...source, dataset: { datasetId: id, version: datasetVersion(source), status: 'sample', grain, keyFields, fields, metrics } }
}

const employee = textField('员工编号', '员工编号', 'key')
const department = textField('部门', '部门')
const people = [
  { 员工编号: 'ZX-E01', 姓名: '林晓', 部门: '产品运营', 岗位: '运营分析师', 工作地: '杭州', 入职日期: '2021-06-15', 任职状态: '在职', 任职阶段: '骨干', 业务方向: '服务分析|流程优化' },
  { 员工编号: 'ZX-E02', 姓名: '林晓', 部门: '产品运营', 岗位: '产品经理', 工作地: '上海', 入职日期: '2023-08-14', 任职状态: '在职', 任职阶段: '独立负责', 业务方向: '产品规划|用户研究' },
  { 员工编号: 'ZX-E03', 姓名: '陈然', 部门: '交付支持', 岗位: '实施工程师', 工作地: '成都', 入职日期: '2024-03-04', 任职状态: '在职', 任职阶段: '独立负责', 业务方向: '系统交付|项目实施' },
  { 员工编号: 'ZX-E04', 姓名: '周舟', 部门: '交付支持', 岗位: '服务专员', 工作地: '杭州', 入职日期: '2025-07-07', 任职状态: '在职', 任职阶段: '成长', 业务方向: '客户支持|问题排查' },
]
const performance = [[86, 90, 93, 92], [91, 88, 90, 95], [83, 89, 92, 90], [82, 84, 87, 89]]
const career = [
  ['2021-06-15', '加入产品运营', '任职', '开始负责服务指标维护'],
  ['2024-04-12', '改造工单核数流程', '项目', '建立每日核数和异常复核记录'],
  ['2026-08-20', '完成数据建模培训', '培训', '提交工单主题建模练习'],
  ['2023-08-14', '加入产品运营', '任职', '负责产品目录规划'],
  ['2025-11-06', '上线反馈闭环看板', '项目', '贯通意见收集和需求跟踪'],
  ['2026-06-23', '完成用户研究课程', '培训', '提交访谈分析报告'],
  ['2024-03-04', '加入交付支持', '任职', '负责客户系统部署'],
  ['2026-05-11', '上线交付巡检模板', '项目', '交接运行维护清单'],
  ['2026-09-15', '完成交付认证', '培训', '通过模拟交付审核'],
  ['2025-07-07', '加入交付支持', '任职', '负责客户问题登记'],
  ['2026-04-27', '改进问题归类', '项目', '整理知识库与复查记录'],
  ['2026-08-11', '完成服务复盘', '培训', '提交事故复盘演练'],
]
const days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']
const regular = [[8, 8, 8, 8, 8], [8, 0, 8, 8, 8], [8, 8, 4, 8, 8], [8, 8, 8, 8, 8]]
const overtime = [[0, 2, 0, 2, 2], [0, 0, 0, 0, 2], [2, 0, 0, 0, 2], [0, 0, 0, 0, 0]]
const regions = ['华东', '华北', '华南']
const targets = [[90, 165, 125], [95, 175, 130], [100, 180, 140], [100, 180, 120]]
const actual = [[86, 157, 112], [100, 172, 119], [106, 153, 132], [120, 140, 100]]

const portfolios = [
  { name: '平台建设', progress: [69, 75, 72, 87, 83, 92], current: [8, 2, 6], previous: [6, 3, 4], budget: [240, 34, -85, -28] },
  { name: '客户交付', progress: [72, 68, 82, 78, 90, 88], current: [9, 3, 7], previous: [8, 2, 6], budget: [195, 21, -63, -22] },
  { name: '流程改善', progress: [61, 73, 68, 83, 80, 89], current: [5, 1, 4], previous: [4, 2, 3], budget: [135, 17, -45, -16] },
] as const
const projectDeliveries = [
  { project: '数据平台', portfolio: '平台建设', review: '超预期', profit: 42, effort: 142 },
  { project: '统一检索', portfolio: '平台建设', review: '达到预期', profit: 28, effort: 98 },
  { project: '渠道接入', portfolio: '客户交付', review: '达到预期', profit: 37, effort: 126 },
  { project: '客户迁移', portfolio: '客户交付', review: '待改进', profit: 22, effort: 88 },
  { project: '交付巡检', portfolio: '流程改善', review: '超预期', profit: 18, effort: 70 },
  { project: '费用核对', portfolio: '流程改善', review: '达到预期', profit: 13, effort: 54 },
] as const
const portfolio = textField('项目组合', '项目组合', 'key')

const definitions = [
  dataset('example-employees', '员工名册', '每位员工一行', [
    employee, textField('姓名', '姓名'), department, textField('岗位', '岗位'), textField('工作地', '工作地'),
    date('入职日期', '入职日期'), textField('任职状态', '任职状态'), textField('任职阶段', '任职阶段'),
    textField('业务方向', '业务方向'), textField('档案摘要', '档案摘要'),
  ], ['员工编号'], people.map(person => ({ ...person, 档案摘要: [
    person.员工编号, person.工作地, person.入职日期 + ' 入职', person.任职状态,
    person.业务方向.replaceAll('|', '、'),
  ].join(' · ') })), [
    { metricId: '在职人数', label: '在职人数', unit: '人', operation: 'countDistinct', field: '员工编号',
      filters: [{ field: '任职状态', equals: '在职' }] },
  ]),
  dataset('example-performance', '员工季度绩效', '每位员工每季度一行', [
    employee, textField('季度', '季度', 'key'), measure('绩效评分', '绩效评分', '分'),
  ], ['员工编号', '季度'], people.flatMap((person, index) => performance[index].map((score, quarter) => ({
    员工编号: person.员工编号, 季度: '2026Q' + (quarter + 1), 绩效评分: score,
  })))),
  dataset('example-career', '员工经历与成果', '每个员工事件一行', [
    employee, textField('事件编号', '事件编号', 'key'), date('日期', '日期'),
    textField('事项', '事项'), textField('类型', '类型'), textField('成果记录', '成果记录'),
  ], ['事件编号'], career.map(([日期, 事项, 类型, 成果记录], index) => ({
    员工编号: people[Math.floor(index / 3)].员工编号, 事件编号: 'EV-' + (index + 1), 日期, 事项, 类型, 成果记录,
  }))),
  dataset('example-work-hours', '团队工时记录', '每位员工每日一行', [
    employee, textField('姓名', '姓名'), department, date('日期', '日期'),
    measure('常规工时', '常规工时', '小时'), measure('核定加班', '核定加班', '小时'),
    measure('实际工时', '实际工时', '小时'), textField('核查状态', '核查状态'),
  ], ['员工编号', '日期'], people.flatMap((person, index) => days.map((日期, day) => ({
    员工编号: person.员工编号, 姓名: person.姓名, 部门: person.部门, 日期,
    常规工时: regular[index][day], 核定加班: overtime[index][day], 实际工时: regular[index][day] + overtime[index][day],
    核查状态: index === 1 && day === 1 ? '请假' : index === 2 && day === 2 ? '另有 4 小时待核实' : '已核定',
  }))), [
    { metricId: '工时合计', label: '实际工时', unit: '小时', operation: 'sum', field: '实际工时' },
    { metricId: '加班合计', label: '核定加班', unit: '小时', operation: 'sum', field: '核定加班' },
  ]),
  dataset('example-regional-sales', '区域经营月度记录', '每个区域每月一行', [
    date('月份', '月份', 'month'), textField('区域', '区域', 'key'), measure('目标收入', '目标收入', '万元'),
    measure('实际收入', '实际收入', '万元'), measure('收入差额', '收入差额', '万元'),
  ], ['月份', '区域'], targets.flatMap((target, period) => regions.map((区域, index) => ({
    月份: '2026-' + String(8 + period).padStart(2, '0') + '-01', 区域,
    目标收入: target[index], 实际收入: actual[period][index], 收入差额: actual[period][index] - target[index],
  }))), [
    { metricId: '目标合计', label: '目标收入', unit: '万元', operation: 'sum', field: '目标收入' },
    { metricId: '收入合计', label: '实际收入', unit: '万元', operation: 'sum', field: '实际收入' },
    { metricId: '目标达成率', label: '目标达成率', unit: '%', operation: 'ratioOfSums',
      numerator: '实际收入', denominator: '目标收入', zeroDenominator: 'reject' },
  ]),
  dataset('example-project-portfolio', '项目组合月报', '每个项目组合每月一行', [
    portfolio, textField('月份', '月份', 'key'), measure('按期率', '里程碑按期率', '%'),
  ], ['项目组合', '月份'], portfolios.flatMap(item => item.progress.map((按期率, index) => ({
    项目组合: item.name, 月份: `${index + 1}月`, 按期率,
  })))),
  dataset('example-project-kpis', '项目组合月度对照', '每个项目组合一行，比较六月与五月', [
    portfolio,
    measure('新立项', '六月新立项', '项'), measure('上期新立项', '五月新立项', '项'),
    measure('延期', '六月延期项目', '项'), measure('上期延期', '五月延期项目', '项'),
    measure('已验收', '六月已验收项目', '项'), measure('上期已验收', '五月已验收项目', '项'),
  ], ['项目组合'], portfolios.map(item => ({
    项目组合: item.name, 新立项: item.current[0], 上期新立项: item.previous[0], 延期: item.current[1],
    上期延期: item.previous[1], 已验收: item.current[2], 上期已验收: item.previous[2],
  }))),
  dataset('example-project-deliveries', '重点项目验收台账', '每个已验收重点项目一行', [
    textField('项目', '项目', 'key'), portfolio, textField('评价', '验收评价'),
    measure('样本数', '验收样本数', '项'), measure('收益', '项目收益', '万元'), measure('投入', '项目投入', '人日'),
  ], ['项目'], projectDeliveries.map(item => ({
    项目: item.project, 项目组合: item.portfolio, 评价: item.review, 样本数: 1, 收益: item.profit, 投入: item.effort,
  }))),
  dataset('example-project-budget', '项目预算变动', '每个项目组合每项预算步骤一行', [
    portfolio, textField('步骤', '预算步骤', 'key'), measure('金额', '预算变动金额', '万元'),
  ], ['项目组合', '步骤'], portfolios.flatMap(item => ['期初', '追加', '执行支出', '预算回收', '期末'].map((步骤, index) => ({
    项目组合: item.name, 步骤, 金额: item.budget[index] ?? 0,
  })))),
]

export const sampleDatasetCatalog = definitions.map(({ id, name, dataset }) => ({ id, name, grain: dataset?.grain }))

export function createSampleDataset(id: string): DataSource | undefined {
  const source = definitions.find(item => item.id === id)
  return source && structuredClone(source)
}
