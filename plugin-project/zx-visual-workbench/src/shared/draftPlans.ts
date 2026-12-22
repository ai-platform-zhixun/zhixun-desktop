import { inferDraftPurpose, mentionsInternationalGeography, type DraftRole } from './draftComponentGuidance.ts'
import type { LocalText } from './schema.ts'

export interface DraftSlot {
  componentId: string
  role: DraftRole
  title: LocalText
  columns: number
  rows: number
  props?: Record<string, unknown>
}

interface DraftPlan {
  id: string
  name: LocalText
  purpose: LocalText
  slots: readonly DraftSlot[]
}

const slot = (componentId: string, zh: string, en: string, columns: number, rows: number, role: DraftRole, props?: DraftSlot['props']): DraftSlot =>
  ({ componentId, role, title: { zh, en }, columns, rows, ...(props ? { props } : {}) })
const metric = (zh: string, en: string) => slot('ui.metric-card', zh, en, 4, 4, 'metric')
const bar = (zh: string, en: string, columns = 7, role: DraftRole = 'comparison') =>
  slot('chart.bar', zh, en, columns, 9, role, { orientation: 'horizontal' })
const line = (zh: string, en: string, columns = 12, role: DraftRole = 'support') => slot('chart.line', zh, en, columns, 8, role)
const donut = (zh: string, en: string, columns = 5, role: DraftRole = 'support') => slot('dsh-context.donut', zh, en, columns, 9, role)
const table = (zh: string, en: string, role: DraftRole = 'detail') => slot('ui.table', zh, en, 12, 8, role)
const map = (zh: string, en: string) => slot('chart.map', zh, en, 12, 11, 'support')

export const DRAFT_PLANS = [
  { id: 'overview', name: { zh: '现状概览', en: 'Overview' }, purpose: { zh: '一页看总量、对比和趋势', en: 'Show totals, comparisons and trends on one page' },
    slots: [metric('核心指标', 'Key metric'), metric('完成进度', 'Progress'), metric('同期变化', 'Change'), bar('各维度对比', 'Comparison', 7, 'main'), donut('构成占比', 'Breakdown'), line('变化趋势', 'Trend')] },
  { id: 'trends', name: { zh: '趋势分析', en: 'Trends' }, purpose: { zh: '突出周期走势和阶段变化', en: 'Highlight movement over time' },
    slots: [line('核心指标趋势', 'Primary trend', 12, 'main'), metric('当前水平', 'Current level'), metric('周期变化', 'Period change'), metric('峰值', 'Peak'), bar('阶段对比', 'Period comparison'), donut('影响因素构成', 'Contributing factors')] },
  { id: 'sales-trend', name: { zh: '销售额趋势', en: 'Sales trends' }, purpose: { zh: '查看各期销售额变化并核对数值', en: 'Review sales totals over time and check the underlying values' },
    slots: [line('销售额趋势', 'Sales over time', 12, 'main'), table('各期销售额明细', 'Sales by period')] },
  { id: 'travel', name: { zh: '出差统计', en: 'Business travel overview' }, purpose: { zh: '查看差旅费用、国内目的地、费用构成和出差明细', en: 'Review travel spending, domestic destinations, cost breakdown, and detailed records' },
    slots: [metric('出差总费用', 'Total travel expenses'), metric('出差总次数', 'Total business trips'),
      line('月度出差费用趋势', 'Monthly travel expenses', 12, 'main'), map('国内出差目的地费用分布', 'Travel spending by domestic destination'),
      bar('各部门出差费用对比', 'Travel expenses by department'),
      donut('出差费用构成', 'Travel expense breakdown'), table('出差费用明细', 'Travel expense records')] },
  { id: 'travel-count', name: { zh: '出差次数统计', en: 'Business trip counts' }, purpose: { zh: '查看部门和国内目的地的出差次数、月度变化及出差事由', en: 'Review counts by department, domestic destination, month, and trip purpose' },
    slots: [metric('出差总次数', 'Total business trips'), bar('各部门出差次数', 'Trips by department', 7, 'main'),
      map('国内出差目的地次数分布', 'Trips by domestic destination'), donut('出差事由构成', 'Trips by purpose'),
      line('月度出差次数', 'Monthly business trips'), table('出差次数明细', 'Business trip records')] },
  { id: 'comparison', name: { zh: '对比排名', en: 'Rankings' }, purpose: { zh: '逐个比较部门、对象或类别', en: 'Compare teams, items, or categories' },
    slots: [bar('对象排名', 'Ranking', 8, 'main'), metric('对比对象数', 'Items compared'), table('对比明细', 'Comparison details')] },
  { id: 'hiring', name: { zh: '招聘漏斗', en: 'Hiring funnel' }, purpose: { zh: '从投递到入职追踪阶段转化和岗位进度', en: 'Track recruiting conversion and open roles' },
    slots: [slot('chart.funnel', '招聘阶段转化', 'Recruiting funnel', 8, 10, 'main'), metric('已入职', 'Hires'), bar('各岗位招聘进度', 'Progress by role', 8), metric('在招岗位', 'Open roles'), table('岗位明细', 'Open-role details')] },
  { id: 'hiring-backlog', name: { zh: '招聘岗位积压', en: 'Hiring backlog' }, purpose: { zh: '按岗位定位待处理积压', en: 'Identify open items by role' },
    slots: [bar('各岗位积压排名', 'Backlog by role', 8, 'main'), metric('待处理总量', 'Open requests'), table('岗位待处理明细', 'Open requests by role')] },
  { id: 'hiring-details', name: { zh: '招聘岗位明细', en: 'Hiring details' }, purpose: { zh: '定位待处理岗位及其当前状态', en: 'Review open roles and their status' },
    slots: [table('岗位待处理清单', 'Open-role list', 'main'), metric('待处理岗位', 'Open roles'), metric('超期待处理岗位', 'Overdue roles'), metric('已处理岗位', 'Processed roles')] },
  { id: 'hiring-trends', name: { zh: '招聘趋势', en: 'Hiring trends' }, purpose: { zh: '按周期查看投递与入职变化', en: 'Track applications and hires over time' },
    slots: [line('招聘变化趋势', 'Recruiting activity over time', 12, 'main'), bar('按岗位的同期变化', 'Period changes by role', 8), metric('本期入职数', 'Hires this period'), table('分期明细', 'Period details')] },
  { id: 'organization', name: { zh: '组织画像', en: 'Organization profile' }, purpose: { zh: '看清部门、人员分布和组织构成', en: 'Show workforce and department structure' },
    slots: [metric('在岗人数', 'Headcount'), metric('部门数', 'Departments'), metric('平均司龄', 'Average tenure'), bar('按部门分布', 'By department', 7, 'main'), donut('人员类型构成', 'Employment mix'), table('职级与人员明细', 'Role and headcount details')] },
  { id: 'personnel', name: { zh: '人员画像', en: 'Employee profile' }, purpose: { zh: '展示人员概况、能力和发展表现', en: 'Show an employee overview, skills, and growth' },
    slots: [slot('widget.employee-info', '人员概况', 'Profile', 12, 9, 'main'), slot('chart.radar', '能力结构', 'Skills', 5, 9, 'comparison'), line('发展趋势', 'Development trend', 7), table('项目与成长记录', 'Project and growth record')] },
  { id: 'employee-basic', name: { zh: '个人基本信息', en: 'Employee basic information' },
    purpose: { zh: '展示单个员工的姓名、任职、学历和工作地', en: 'Show one employee’s name, position, education and location' },
    slots: [slot('widget.employee-basic', '员工基本信息', 'Employee basic information', 12, 11, 'main')] },
  { id: 'project', name: { zh: '项目进度', en: 'Project progress' }, purpose: { zh: '汇报交付状态、里程碑和风险', en: 'Review delivery progress, milestones, and risks' },
    slots: [slot('process.gantt', '里程碑与排期', 'Milestones and timeline', 12, 10, 'main'), metric('项目进度', 'Progress'), metric('已完成事项', 'Completed items'), metric('待处理风险', 'Open risks'), table('风险和待办', 'Risks and actions')] },
  { id: 'meeting', name: { zh: '会议汇报', en: 'Meeting report' }, purpose: { zh: '汇总会议效率和行动项', en: 'Summarize meeting activity and follow-ups' },
    slots: [metric('会议场次', 'Meetings'), metric('会议总时长', 'Total duration'), metric('行动项完成率', 'Action completion'), line('会议时长趋势', 'Meeting duration trend', 7, 'main'), slot('chart.heatmap', '会议密度', 'Meeting density', 5, 8, 'support', { mode: 'matrix' }), table('行动项', 'Action items')] },
  { id: 'attendance', name: { zh: '员工出勤概览', en: 'Employee attendance overview' }, purpose: { zh: '看每日出勤、部门差异、状态构成和考勤异常', en: 'Review daily attendance, differences by department, status breakdown, and exceptions' },
    slots: [metric('本期出勤率', 'Attendance rate'), metric('迟到与早退人次', 'Late arrivals and early departures'), metric('缺勤人次', 'Absences'),
      line('每日出勤趋势', 'Daily attendance', 12, 'main'), bar('各部门出勤率', 'Attendance by department'), donut('考勤状态构成', 'Attendance status breakdown'),
      table('员工考勤异常明细', 'Employee attendance exceptions')] },
  { id: 'exceptions', name: { zh: '异常监测', en: 'Exception monitoring' }, purpose: { zh: '突出异常规模、变化和待处理项', en: 'Highlight exceptions, changes and follow-up work' },
    slots: [metric('异常数', 'Exceptions'), metric('高优先级', 'High priority'), metric('待处理', 'Pending'), line('异常趋势', 'Exception trend', 12, 'main'), bar('异常来源', 'Sources'), donut('类型分布', 'By type'), table('待处理清单', 'Open items')] },
  { id: 'regional', name: { zh: '区域分布', en: 'Regional distribution' }, purpose: { zh: '对比地区分布、排名和构成', en: 'Compare geographic distribution and rankings' },
    slots: [slot('chart.map', '区域分布图', 'Map', 8, 10, 'main'), slot('ui.rank-list', '地区排名', 'Regional rankings', 4, 8, 'comparison'), table('区域明细', 'Regional details')] },
  { id: 'composition', name: { zh: '占比构成', en: 'Composition' }, purpose: { zh: '理解各部分占总体的比例', en: 'Understand the parts of a whole' },
    slots: [donut('类别占比', 'Share by category', 7, 'main'), metric('总量', 'Total'), table('分类明细', 'Composition details')] },
  { id: 'distribution', name: { zh: '数值分布', en: 'Distribution' }, purpose: { zh: '识别集中区间、跨度和离群点', en: 'Identify common ranges, spread, and outliers' },
    slots: [slot('chart.histogram', '区间频数', 'Frequency by range', 7, 9, 'main'), slot('chart.boxplot', '典型范围与离群点', 'Typical range and outliers', 5, 9, 'support'), table('观测明细', 'Observations')] },
  { id: 'correlation', name: { zh: '变量关联', en: 'Correlation' }, purpose: { zh: '观察两项数值之间的关联', en: 'Explore the relationship between paired measures' },
    slots: [slot('chart.scatter', '两项数值的分布关系', 'Relationship between measures', 12, 10, 'main'), table('配对记录', 'Paired observations')] },
  { id: 'conversion', name: { zh: '阶段转化', en: 'Stage conversion' }, purpose: { zh: '定位阶段转化和流失', en: 'Find where items advance or drop out' },
    slots: [slot('chart.funnel', '阶段转化与流失', 'Stage conversion and drop-off', 8, 10, 'main'), metric('最终转化率', 'Overall conversion rate'), table('阶段计数明细', 'Stage counts')] },
  { id: 'relationships', name: { zh: '关系与流程', en: 'Relationships and processes' }, purpose: { zh: '解释节点关系、方向和顺序', en: 'Explain relationships, direction, and order' },
    slots: [slot('process.flow-chart', '关键节点与路径', 'Key steps and paths', 12, 10, 'main'),
      slot('ui.text-block', '流程说明', 'Process notes', 12, 5, 'annotation',
        { text: '效果示意。正式流程待补充节点名称、流转顺序与分支条件。' })] },
  { id: 'hierarchy', name: { zh: '组织与层级', en: 'Hierarchy' }, purpose: { zh: '查看父子节点和上下级关系', en: 'Review hierarchy and reporting lines' },
    slots: [slot('process.org-tree', '层级与下属节点', 'Hierarchy and child nodes', 12, 10, 'main'), table('节点与归属', 'Nodes and their parents')] },
  { id: 'network', name: { zh: '网络关系', en: 'Networks' }, purpose: { zh: '查看对象之间的连接', en: 'Explore links between entities' },
    slots: [slot('chart.graph', '对象与网络连接', 'Entities and network links', 12, 10, 'main'), table('连接明细', 'Link details')] },
  { id: 'details', name: { zh: '记录明细', en: 'Record details' }, purpose: { zh: '查阅可核对的逐条记录', en: 'Review individual records' },
    slots: [table('记录与状态', 'Records and status', 'main'), metric('记录数', 'Records')] },
] as const satisfies readonly DraftPlan[]

export const DRAFT_PLAN_IDS = DRAFT_PLANS.map(plan => plan.id)
export type DraftPlanId = typeof DRAFT_PLANS[number]['id']

export const QUICK_DRAFT_PLANS = DRAFT_PLANS.filter(plan =>
  ['overview', 'trends', 'comparison', 'hiring', 'organization', 'project'].includes(plan.id))

export function quickDraftPrompt(plan: DraftPlan, lang: keyof LocalText): string {
  return lang === 'zh'
    ? `请使用「${plan.name.zh}」方案（${plan.id}），直接生成一页数图草稿。`
    : `Create a visual draft now using the “${plan.name.en}” plan (${plan.id}).`
}

export function templateDraftPrompt(title: string, lang: keyof LocalText): string {
  return lang === 'zh'
    ? `请基于「${title}」生成样式草稿，沿用模板的布局和组件。完成后让我预览，进入画布后再绑定数据。`
    : `Create a visual draft from “${title}” using its layout and components. Show the draft for review so I can bind data in the canvas.`
}

export function readQuickDraftPlan(prompt: string): DraftPlanId | undefined {
  const text = prompt.trim()
  return DRAFT_PLANS.find(plan => text === quickDraftPrompt(plan, 'zh') || text === quickDraftPrompt(plan, 'en'))?.id
}

export const contextualExamplePlans: ReadonlySet<DraftPlanId> = new Set([
  'attendance', 'hiring', 'hiring-backlog', 'hiring-details', 'hiring-trends', 'sales-trend',
  'travel', 'travel-count', 'personnel', 'employee-basic', 'organization', 'meeting', 'project', 'exceptions',
])

export const employeeBasicScope = (text: string) =>
  /(?:个人|单个(?:员工|人员)|某位员工)(?:的)?(?:基本信息|档案|资料)|(?:single|one) employee(?:['’]s)? (?:basic information|profile)|individual employee profile/iu.test(text)

export const requiresCustomTravelExample = (brief: string): boolean =>
  /预算|超支|同比|环比|差旅政策|budget|year-over-year/iu.test(brief) || mentionsInternationalGeography(brief)

/** Choose the lead travel projection from the dimension requested in the user's brief. */
export function focusTravelDraftSlots(slots: readonly DraftSlot[], request: string, countOnly: boolean): readonly DraftSlot[] {
  const focus = draftFocus(request)
  const route = /出差路线|出发地.{0,12}目的地|从哪到哪|travel routes?/iu.test(focus)
  const province = /省份|各省|\bprovinces?\b/iu.test(focus)
  const destination = /目的地|各城市|去向|去(?:了)?哪|\bdestinations?\b/iu.test(focus)
  const geographic = route || province || destination || /按\s*(?:城市|地区)/u.test(focus)
  const narrow = /只(?:想|要|需)?(?:看|统计|展示|分析)|仅(?:看|统计|展示)|\bonly\b/iu.test(focus)
  const supportedMap = !mentionsInternationalGeography(request)
  const available = supportedMap && (!narrow || geographic) ? slots : slots.filter(slot => slot.componentId !== 'chart.map')
  const dimension = /按\s*(目的地|城市|地区|部门|事由|用途|费用类别|费用类型|月度?|月份)/u.exec(focus)?.[1]
    ?? (/各部门|by department/iu.test(focus) ? '部门' : undefined)
  if (!geographic && !dimension) return available
  const measures = countOnly ? ['出差次数', 'trip counts'] : ['出差费用', 'travel expenses']
  const ranking = /排行|排名|从高到低|\brank(?:ed|ing)?\b/iu.test(focus)
  const category = route ? '路线' : province ? '省份' : geographic ? '目的地'
    : /月/u.test(dimension ?? '') ? '月份' : /事由|用途/u.test(dimension ?? '') ? '事由'
    : /费用/u.test(dimension ?? '') ? '费用类别' : '部门'
  const match = geographic && supportedMap && !ranking ? 'chart.map' : category === '月份' ? 'chart.line'
    : category === '事由' || category === '费用类别' ? 'dsh-context.donut' : 'chart.bar'
  const lead = available.find(entry => entry.componentId === match)
  if (!lead) return available
  const english = { 路线: 'route', 省份: 'province', 月份: 'month', 目的地: 'destination', 部门: 'department', 事由: 'purpose', 费用类别: 'expense category' } as const
  const title = ranking ? { zh: measures[0] + '排名（按' + category + '）', en: measures[1] + ' ranking by ' + english[category] }
    : { zh: '按' + category + '统计' + measures[0], en: measures[1] + ' by ' + english[category] }
  return [{ ...lead, role: 'main', title },
    ...available.filter(entry => entry !== lead && (!narrow || entry.role === 'detail' || entry.role === 'metric')).map(entry => {
      if (entry.role === 'detail' && route) return { ...entry, title: { zh: '出差路线明细', en: 'Travel route records' } }
      return entry.role === 'main' ? { ...entry, role: 'support' as const } : entry
    })]
}

function draftFocus(text: string): string {
  const priorities = text.split(/(?:重点(?:是|看|关注|展示)?|首要(?:看|关注|展示)?|主要(?:看|关注|展示)|优先(?:看|展示|关注)?|focus on|prioriti[sz]e)/iu)
  return priorities.length > 1 ? priorities[priorities.length - 1]
    .split(/[。！？；;!?\n]|[，,]?\s*(?:其次|另外|辅助|之后|然后|\bsecondary\b|\balso show\b)/iu)[0] : text
}

/** Prefer the user's latest explicit focus, then infer from the leading question. */
export function inferDraftPlanId(prompt: string): DraftPlanId {
  const text = prompt.normalize('NFKC')
  const focus = draftFocus(text)
  const purpose = inferDraftPurpose(focus)
  if (employeeBasicScope(focus)) return 'employee-basic'
  if (/差旅|出差|\b(?:business travel|travel expenses|business trips)\b/iu.test(text)) {
    return /次数|频次|人次|几次|trip counts?|number of trips/iu.test(focus) &&
      !/费用|报销|花费|金额|支出|spending|expenses?|cost/iu.test(focus) ? 'travel-count' : 'travel'
  }
  if (/招聘|招募|岗位招聘|入职|recruit|hiring/iu.test(text)) {
    if (purpose === 'details') return 'hiring-details'
    if (purpose === 'comparison') return 'hiring-backlog'
    if (purpose === 'trend') return 'hiring-trends'
    if (purpose === undefined || purpose === 'overview' || purpose === 'conversion') return 'hiring'
  }
  if ((purpose === 'relationships' || purpose === undefined) && /组织架构|上下级|层级|hierarchy|reporting lines/iu.test(focus)) return 'hierarchy'
  if (purpose === 'relationships' && /网络|关系图|network/iu.test(focus)) return 'network'
  if (/项目|milestone|project/iu.test(text) && (purpose === undefined || purpose === 'overview' || purpose === 'relationships')) return 'project'
  if (/会议|meeting/iu.test(text) && (purpose === undefined || purpose === 'overview' || purpose === 'trend')) return 'meeting'
  if (/出勤|考勤|\battendance\b/iu.test(text) && (purpose === undefined || purpose === 'overview')) return 'attendance'
  if (purpose === 'trend' && /销售额|营收|销售收入|\b(?:sales|revenue)\b/iu.test(focus)) return 'sales-trend'
  if (focus === text) {
    if (/员工画像|人员画像|个人画像|个人能力|employee profile/iu.test(text)) return 'personnel'
    if (/组织画像|部门画像|组织概览|组织构成|人才盘点|organization profile/iu.test(text)) return 'organization'
    if (/异常|预警|exceptions?|alerts?/iu.test(text) && (purpose === undefined || purpose === 'overview' || purpose === 'trend')) return 'exceptions'
  }
  switch (purpose) {
    case 'comparison': return 'comparison'
    case 'trend': return 'trends'
    case 'composition': return 'composition'
    case 'distribution': return 'distribution'
    case 'correlation': return 'correlation'
    case 'conversion': return 'conversion'
    case 'relationships': return 'relationships'
    case 'regional': return 'regional'
    case 'details': return 'details'
    default: return 'overview'
  }
}
