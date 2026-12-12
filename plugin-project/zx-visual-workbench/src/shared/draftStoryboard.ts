/** A small, reversible brief for additive measures. The submitted plan is readable in the native conversation. */
export const views = {
  rank: { label: '横条排名', componentId: 'chart.bar', hint: '比较各对象的合计，按高到低排列' },
  bars: { label: '柱形对比', componentId: 'chart.bar', hint: '比较不同对象的数值大小' },
  trend: { label: '月度趋势', componentId: 'chart.line', hint: '按月份先后观察变化' },
  share: { label: '构成占比', componentId: 'dsh-context.donut', hint: '查看各对象占总量的比例' },
  detail: { label: '明细表', componentId: 'ui.table', hint: '按对象核对各月数值与合计' },
} as const
export type StoryView = keyof typeof views
export const viewIds = Object.keys(views) as StoryView[]
export interface Storyboard {
  title: string
  dimension: string
  measure: string
  unit: string
  format: '会议投屏' | '纵向阅读'
  sections: StoryView[]
}
const names: Record<string, string[]> = {
  车间: ['装配车间', '涂装车间', '机加车间', '焊接车间', '冲压车间'],
  部门: ['运营部', '研发部', '市场部', '技术部', '财务部'],
  区域: ['华东', '华南', '华北', '华中', '西南'],
  门店: ['中心店', '滨江店', '东城店', '西苑店', '新港店'],
  仓库: ['东区仓', '南区仓', '西区仓', '北区仓', '中心仓'],
}
const validField = (value: string) => /^[\p{L}\p{N}·_（）() -]{1,24}$/u.test(value) && !['constructor', '__proto__', 'prototype'].includes(value)
export function validStoryboard(plan: Storyboard): boolean {
  const { title, dimension, measure, unit, sections } = plan
  return !!title.trim() && title.length <= 48 && !/[\r\n]/u.test(title)
    && [dimension, measure, unit].every(s => s.trim() === s && validField(s)) && unit.length <= 6
    && !/率|比例|占比|平均|人均|单价|中位数/u.test(measure)
    && dimension !== measure && dimension !== measure + '（' + unit + '）' && !/^(?:月份|合计|[1-6]月)$/u.test(dimension)
    && ['会议投屏', '纵向阅读'].includes(plan.format)
    && sections.length >= 1 && sections.length <= 4 && new Set(sections).size === sections.length
    && sections.every(id => viewIds.includes(id)) && !(sections.includes('bars') && sections.includes('rank'))
    && (plan.format !== '会议投屏' || sections.length <= 2 ||
      sections.length === 3 && (!sections.includes('detail') || sections[2] === 'detail'))
}

export function storyPrompt(plan: Storyboard): string {
  return ['按设计大纲生成数图草稿', '标题：' + plan.title, '画幅：' + plan.format, '比较对象：' + plan.dimension,
    '汇总指标：' + plan.measure, '单位：' + plan.unit, '依次展示：' + plan.sections.map(id => views[id].label).join('、')].join('\n')
}

export function suggestedStoryboard(goal: string): Storyboard {
  const dimension = goal.match(/(?:各个?|按|不同|每个)(车间|区域|部门|仓库|门店|站点|厂区|项目组|实验室|园区|航线|产线|网点|班组|分公司|渠道)/u)?.[1] ?? '区域'
  const measure = goal.split(dimension).at(-1)?.match(/^[的\s]*([\p{Script=Han}]{0,7}?(?:费用|成本|金额|收入|支出|产量|订单量|销售额|次数|人次|件数|数量|耗电量|用电量|发货量|维修费|销售量))/u)?.[1] ?? '销售额'
  const unit = /量$|人次|次数|件数/u.test(measure) ? /电量/u.test(measure) ? '千瓦时' : /人次/u.test(measure) ? '人次' : /次数/u.test(measure) ? '次' : '件' : '万元'
  const sections: StoryView[] = []
  if (/对比|比较|排名|排行|各/u.test(goal)) sections.push('rank')
  if (/趋势|变化|月度|按月/u.test(goal)) sections.push('trend')
  if (/占比|构成/u.test(goal)) sections.push('share')
  if (/明细|记录|清单/u.test(goal)) sections.push('detail')
  return { title: dimension + measure + '分析', dimension, measure, unit,
    format: /滚动|纵向/u.test(goal) || sections.length > 3 ? '纵向阅读' : '会议投屏',
    sections: sections.length ? sections : ['rank', 'trend', 'detail'] }
}

export function readStoryboard(text: string): Storyboard | undefined {
  const lines = text.trim().split(/\r?\n/u)
  if (lines[0] === '按设计大纲生成数图草稿' && lines.length === 7) {
    const [, title, format, dimension, measure, unit, sequence = ''] = lines.map(line => line.slice(line.indexOf('：') + 1))
    const sections = sequence.split('、').flatMap(label => viewIds.filter(id => views[id].label === label))
    const plan = { title, format, dimension, measure, unit, sections } as Storyboard
    return validStoryboard(plan) && storyPrompt(plan) === lines.join('\n') ? plan : undefined
  }
  // Only short, unambiguous requests can skip the planning step. Other requests retain the normal model route.
  const plan = suggestedStoryboard(text)
  if (text.length > 120 || !validStoryboard(plan) || !text.includes(plan.dimension) || !text.includes(plan.measure)) return
  const [prefix = '', tail] = text.split(plan.dimension)
  if (!/^(?:请|帮我|做一页|生成一页|生成|做个|会议投屏|开会时|用于会议|看板|草稿|分析|对比|比较|展示|[，,：\s])*(?:各个?|不同|按)$/u.test(prefix)) return
  if (!tail || /和|及|与|不要|不含|单次|年|月|季度|平均|累计|率|每/u.test(plan.measure)) return
  const body = tail.replace(/^的/u, '')
  if (!body.startsWith(plan.measure) || text.split(plan.dimension).length !== 2) return
  const rest = body.slice(plan.measure.length)
  if (!/^(?:对比|比较|排名)?[，、,和及与\s]*(?:月度变化|月度趋势|按月变化|月度走势)[，、,。和及与\s]*(?:下面|底部|下方|再|并|配|放|加|附|展示|一张|列出|提供|显示|要|带|有|个|看|\s)*(?:明细表?|记录)[。！!\s]*$/u.test(rest)) return
  return plan
}

export function storyTitle(plan: Storyboard, id: StoryView): string {
  const suffix = id === 'detail' ? '明细' : id === 'trend' ? '月度趋势' : id === 'share' ? '构成' : id === 'bars' ? '对比' : '排名'
  return (id === 'trend' ? '' : plan.dimension) + plan.measure + suffix + '（' + plan.unit + '）'
}

export function storyInput(plan: Storyboard) {
  // Project every card from the same five-by-six illustration so totals agree across unrelated views.
  const months = Array.from({ length: 6 }, (_, i) => (i + 1) + '月')
  const labels = Object.hasOwn(names, plan.dimension) ? names[plan.dimension]! : ['一', '二', '三', '四', '五'].map(n => plan.dimension + n)
  const matrix = [[6, 7, 6, 9, 9, 11], [4, 6, 5, 7, 6, 8], [3, 5, 4, 5, 5, 6], [3, 3, 3, 4, 3, 5], [2, 3, 2, 3, 3, 4]]
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
  const value = plan.measure + '（' + plan.unit + '）'
  const categories = labels.map((label, i) => ({ [plan.dimension]: label, [value]: sum(matrix[i]!) }))
  const timeline = months.map((month, i) => ({ 月份: month, [value]: sum(matrix.map(row => row[i]!)) }))
  const detail = labels.map((label, i) => ({ [plan.dimension]: label,
    ...Object.fromEntries(months.map((month, j) => [month, matrix[i]![j]!])), 合计: sum(matrix[i]!) }))
  const paired = plan.format === '会议投屏' && plan.sections.length >= 2 && !plan.sections.slice(0, 2).includes('detail')
  return { kind: 'draft', title: plan.title, layout: plan.format === '会议投屏' ? 'grid' : 'rows',
    draftExamples: [{ id: 'categories', rows: categories }, { id: 'timeline', rows: timeline }, { id: 'detail', rows: detail }],
    charts: plan.sections.map((id, i) => ({
      componentId: views[id].componentId, title: storyTitle(plan, id),
      ...(id === 'rank' || id === 'bars' ? { props: { orientation: id === 'rank' ? 'horizontal' : 'vertical', colorMode: 'accent', showValues: true } } : {}),
      columns: paired && i < 2 ? 6 : 12, rows: plan.format === '纵向阅读' ? 10 : paired && plan.sections.length === 2 || plan.sections.length === 1 ? 14 : i < 2 && paired ? 9 : 8,
      example: id === 'detail' ? { dataset: 'detail', mapping: { label: plan.dimension, category: plan.dimension, value: '合计' } }
        : { dataset: id === 'trend' ? 'timeline' : 'categories', mapping: { category: id === 'trend' ? '月份' : plan.dimension, value } },
    })) }
}
