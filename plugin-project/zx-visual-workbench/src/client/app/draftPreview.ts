import type { LocalText } from '../../shared/schema'
import type { Block, DataSource, Page, WorkbenchDoc } from '../../shared/types'
import { inferDraftPlanId } from '../../shared/draftPlans'
import { draftCardTitles } from '../../shared/draftTitles'
import { makeT, type Lang } from '../i18n'
import { registry } from '../registry'
import type { ComponentDefinition } from '../registry/types'

type Sample = ReturnType<ComponentDefinition['sample']>
type Labels = Record<Lang, readonly string[]>
interface Scene {
  id: string
  match: RegExp
  groups: Labels
  measures: Labels
  actions: Labels
  values: readonly number[]
  note: LocalText
}
const labels = (zh: string, en: string): Labels => ({ zh: zh.split('|'), en: en.split('|') })
const scenes: readonly Scene[] = [
  { id: 'attendance', match: /出勤|考勤|迟到|缺勤|attendance|absen(?:t|ce)/iu,
    groups: labels('产品部|研发部|运营部|客户服务部', 'Product|Engineering|Operations|Customer support'),
    measures: labels('部门|实际出勤人数|应出勤人数', 'Department|Actual attendance|Scheduled staff'),
    actions: labels('核对出勤人数|检查迟到记录|核查缺勤原因|跟进补卡', 'Verify attendance|Review lateness|Check absences|Follow up on missing punches'),
    values: [28, 64, 34, 22], note: { zh: '先比较出勤趋势和部门差异，再核对迟到、缺勤与漏打卡明细。', en: 'Review attendance trends and team differences, then check the attendance exceptions.' } },
  { id: 'hiring', match: /招聘|投递|入职漏斗|候选人|岗位招聘|recruit|hiring|candidate/iu,
    groups: labels('产品经理|数据工程师|运营专员|测试工程师', 'Product manager|Data engineer|Operations specialist|QA engineer'),
    measures: labels('岗位|已入职|招聘目标', 'Role|Hires|Hiring target'),
    actions: labels('发布岗位|筛选简历|安排面试|确认入职', 'Publish roles|Screen applications|Schedule interviews|Confirm starts'),
    values: [8, 6, 5, 3], note: { zh: '按岗位核对转化，关注面试到入职的变化。', en: 'Review conversion by role and track the change from interview to hire.' } },
  { id: 'attrition', match: /离职|人员流失|attrition|employee turnover/iu,
    groups: labels('产品部|研发部|运营部|客户服务部', 'Product|Engineering|Operations|Customer support'),
    measures: labels('部门|本期离职人数|上期离职人数', 'Department|Current departures|Previous departures'),
    actions: labels('核对离职人数|核对统计期间|检查部门口径|复核离职原因', 'Verify departures|Check the date range|Confirm department definitions|Review reasons'),
    values: [4, 9, 6, 3], note: { zh: '各部门离职人数可用于分析构成。', en: 'Use departure counts to show composition.' } },
  { id: 'personnel', match: /员工|人员画像|能力结构|成长记录|employee profile|development|skills/iu,
    groups: labels('业务分析|项目协作|方案设计|执行交付', 'Analysis|Collaboration|Solution design|Delivery'),
    measures: labels('能力|当前评分|目标评分', 'Skill|Current score|Target score'),
    actions: labels('入职培训|参与项目|阶段反馈|能力复盘', 'Onboarding|Project assignment|Feedback|Skills review'),
    values: [86, 77, 90, 82], note: { zh: '结合项目表现与阶段反馈，观察能力发展。', en: 'Review skills development alongside project results and feedback.' } },
  { id: 'organization', match: /组织|人力|人员分布|部门|司龄|职级|organization|workforce|department|headcount/iu,
    groups: labels('产品部|研发部|运营部|客户服务部', 'Product|Engineering|Operations|Customer support'),
    measures: labels('部门|人数|计划人数', 'Department|Headcount|Planned headcount'),
    actions: labels('核对在岗人数|核查部门分布|确认职级构成|复核异常变动', 'Verify headcount|Check teams|Confirm level mix|Review changes'),
    values: [28, 64, 34, 22], note: { zh: '先核对部门人数，再按职级和用工类型查看构成。', en: 'Verify departmental headcount, then review level and employment mix.' } },
  { id: 'project', match: /项目|里程碑|风险和待办|交付|project|milestone|delivery/iu,
    groups: labels('需求确认|方案设计|联调测试|交付验收', 'Requirements|Design|Integration testing|Acceptance'),
    measures: labels('工作项|完成进度|计划进度', 'Work item|Progress|Planned progress'),
    actions: labels('确认范围|完成设计|验证功能|交付评审', 'Confirm scope|Finish design|Validate features|Review delivery'),
    values: [100, 75, 44, 10], note: { zh: '检查临近里程碑的未完成工作，确认责任人与截止日期。', en: 'Review open work near each milestone and confirm owners and due dates.' } },
  { id: 'meeting', match: /会议|行动项|议题|meeting|agenda|follow-up/iu,
    groups: labels('例会|项目协调|方案评审|复盘会议', 'Regular sync|Project coordination|Design review|Retrospective'),
    measures: labels('会议类型|时长（分钟）|计划时长（分钟）', 'Meeting type|Minutes|Planned minutes'),
    actions: labels('确认议题|记录决策|分派行动项|检查完成情况', 'Confirm agenda|Record decisions|Assign actions|Check completion'),
    values: [45, 60, 30, 50], note: { zh: '结合各类会议时长与行动项完成情况，检查会议成效。', en: 'Review time spent by meeting type alongside completion of follow-up actions.' } },
  { id: 'exceptions', match: /异常|告警|高优先级|exception|alert|incident/iu,
    groups: labels('接入失败|处理超时|数据缺失|校验异常', 'Intake failure|Timeout|Missing data|Validation issue'),
    measures: labels('异常类型|本期次数|上期次数', 'Issue type|Current count|Previous count'),
    actions: labels('记录异常|确认影响|分派处理|复核恢复', 'Log issue|Confirm impact|Assign owner|Verify recovery'),
    values: [18, 11, 6, 4], note: { zh: '先处理高优先级异常，再按来源检查重复发生的事项。', en: 'Resolve high-priority issues first, then review recurring issues by source.' } },
  { id: 'regional', match: /区域|地域|省份|门店分布|region|geograph|province/iu,
    groups: labels('上海|北京|广东|浙江', 'Shanghai|Beijing|Guangdong|Zhejiang'),
    measures: labels('地区|本期数值|上期数值', 'Region|Current value|Previous value'),
    actions: labels('核对区域口径|比较地区排名|检查波动|确认差异', 'Confirm region definitions|Compare rankings|Review changes|Verify differences'),
    values: [24, 18, 15, 12], note: { zh: '结合区域排名查看差异，再复核重点地区的变化。', en: 'Compare regional rankings and review changes in the regions of interest.' } },
  { id: 'business', match: /经营|销售|收入|营收|利润|订单|转化|business|sales|revenue|profit|order|conversion/iu,
    groups: labels('线上渠道|直营网点|合作渠道|企业客户', 'Online|Direct stores|Partners|Enterprise'),
    measures: labels('渠道|实际值|计划值', 'Channel|Actual|Plan'),
    actions: labels('汇总订单|核对营收|检查目标差额|跟踪渠道表现', 'Summarize orders|Verify revenue|Check target gaps|Track channels'),
    values: [86, 64, 42, 30], note: { zh: '从本期表现、目标差额和渠道构成三个角度核对经营结果。', en: 'Review current performance, target gaps, and channel mix.' } },
]
const general: Scene = {
  id: 'general', match: /./u, groups: labels('类别 A|类别 B|类别 C|类别 D', 'Category A|Category B|Category C|Category D'),
  measures: labels('类别|实际值|参考值', 'Category|Actual|Reference'),
  actions: labels('核对范围|检查数据|比较结果|确认结论', 'Confirm scope|Check data|Compare results|Verify findings'),
  values: [38, 26, 21, 13], note: { zh: '比较分类与时间变化，并结合明细核对。', en: 'Compare categories and changes over time, then check the details.' },
}

function findScene(doc: WorkbenchDoc, page: Page): Scene {
  const titles = page.blocks.map(block => block.title ?? '')
  return scenes.find(scene => scene.match.test(page.name))
    ?? scenes.find(scene => scene.match.test(doc.name))
    ?? scenes.find(scene => titles.some(title => scene.match.test(title)))
    ?? general
}

function baseDate(index: number): string { return `2026-04-${String(index + 3).padStart(2, '0')}` }

const hiringCounts = [240, 128, 64, 32, 22]
const rateTitle = /率|conversion|progress|completion/iu
const nonAdditiveRate = /(?:离职率|出勤率|转化率|完成率|通过率|合格率|达成率|(?:attrition|turnover|attendance|conversion|completion|pass) rates?)/iu
const categoricalMapping = { category: 'category', value: 'value' }

function metricValue(scene: Scene, title: string, index: number): number {
  const total = scene.values.reduce((sum, value) => sum + value, 0)
  if (scene.id === 'attendance') {
    if (/率|rate/iu.test(title)) return 94
    if (/迟到|缺勤|异常|late|absence|exception/iu.test(title)) return 9
    if (/人数|count|headcount/iu.test(title)) return total
  }
  if (scene.id === 'hiring') {
    if (rateTitle.test(title)) return Math.round(hiringCounts[4] / hiringCounts[0] * 100)
    if (/入职|hires/iu.test(title)) return hiringCounts[4]
  }
  if (scene.id === 'organization' && /人数|headcount/iu.test(title)) return total
  if (scene.id === 'meeting' && /时长|duration/iu.test(title)) return total
  if (/场次|岗位|部门数|open roles|departments|meetings/iu.test(title)) return scene.values.length
  if (/总量|异常数|total|^exceptions$/iu.test(title)) return total
  if (rateTitle.test(title)) return Math.round(total / scene.values.length)
  return scene.values[index % scene.values.length]
}

function sceneSample(block: Block, component: ComponentDefinition, scene: Scene, lang: Lang, index: number): Sample {
  const title = block.title || component.name[lang]
  const [dimension, measure, comparison] = scene.measures[lang]
  const groups = scene.groups[lang]
  const actions = scene.actions[lang]
  const series = [measure, comparison]
  const values = scene.id === 'attrition' && /离职率|(?:attrition|turnover) rate/iu.test(title) ? [4.8, 7.2, 5.4, 3.6]
    : scene.id === 'attendance' && rateTitle.test(title) ? [96, 92, 97, 94] : scene.values
  const groupRows = groups.map((category, slot) => ({ category, value: values[slot], label: category }))
  const periods = scene.id === 'attendance' ? labels('周一|周二|周三|周四|周五', 'Mon|Tue|Wed|Thu|Fri')[lang]
    : lang === 'zh' ? ['1月', '2月', '3月', '4月', '5月', '6月'] : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']
  if (scene.id === 'business' && ['chart.line', 'ui.table', 'ui.filterable-table'].includes(component.id)
    && /销售额趋势|各期销售额明细|sales (?:over time|by period)/iu.test(title)) {
    const [month, sales] = labels('月份|销售额', 'Month|Sales')[lang]
    return { rows: periods.map((period, slot) => ({ [month]: period,
      [sales]: Math.round(scene.values[0] * (0.65 + slot * 0.07 + (slot % 2 === 0 ? 0.08 : 0))),
    })), mapping: { category: month, value: sales } }
  }
  switch (component.id) {
    case 'ui.metric-card': {
      const amount = metricValue(scene, title, index)
      return { rows: [{ label: block.props.label ?? title, value: amount, prior: Math.round(amount * 0.92) }],
        mapping: { label: 'label', value: 'value', detail: 'prior' } }
    }
    case 'ui.table':
    case 'ui.filterable-table':
    case 'ui.pivot-table': {
      if (scene.id === 'attendance' && /异常|明细|exceptions|details/iu.test(title)) {
        const [employee, team, status, day] = labels('员工|部门|考勤状态|日期', 'Employee|Department|Attendance status|Date')[lang]
        const states = labels('迟到|疑似漏打卡|缺勤', 'Late|Missing punch|Absent')[lang]
        return { rows: states.map((value, index) => ({ [employee]: `${employee} ${String.fromCharCode(65 + index)}`, [team]: groups[index],
          [status]: value, [day]: baseDate(index) })), mapping: { label: employee, category: status, detail: day } }
      }
      if (/风险|待办|行动项|待处理|成长记录|risk|action|open items|growth record/iu.test(title)) {
        const [item, state, due] = labels('事项|状态|日期', 'Item|Status|Date')[lang]
        const states = labels('已完成|进行中|待处理|待确认', 'Done|In progress|Pending|To confirm')[lang]
        return { rows: actions.map((action, slot) => ({ [item]: action, [state]: states[slot], [due]: baseDate(slot * 4) })),
          mapping: { label: item, category: state, detail: due } }
      }
      return { rows: groupRows.map(({ category, value }) => ({
        [dimension]: category, [measure]: value, [comparison]: Math.round(value * 1.15),
      })), mapping: { label: dimension, category: dimension, value: measure, detail: comparison } }
    }
    case 'chart.funnel': {
      const stages = scene.id === 'hiring'
        ? (lang === 'zh' ? ['投递', '初筛', '面试', '录用', '入职'] : ['Applied', 'Screened', 'Interview', 'Offer', 'Hired'])
        : actions
      return { rows: stages.map((category, slot) => ({ category, value: hiringCounts[slot] })),
        mapping: { category: 'category', value: 'value' } }
    }
    case 'chart.line':
      return { rows: series.flatMap((name, rank) => periods.map((category, slot) => ({
        category, series: name, value: Math.round(scene.values[0] * (0.65 + slot * 0.07 + (slot % 2 === 0 ? 0.08 : 0) + rank * 0.18)),
      }))), mapping: { category: 'category', value: 'value', series: 'series' } }
    case 'chart.combo': {
      const previous = lang === 'zh' ? '上期' : 'Previous period'
      return { rows: periods.map((category, index) => ({ category, [measure]: scene.values[index % scene.values.length],
        [comparison]: Math.round(scene.values[index % scene.values.length] * 1.15), [previous]: Math.round(scene.values[index % scene.values.length] * 0.88) })),
        mapping: { category: 'category', value: block.props.composition === 'custom' ? [measure, comparison, previous].join(',') : measure,
          ...(block.props.composition !== 'pareto' ? { lineValue: comparison } : {}) } }
    }
    case 'chart.bar':
      if (block.props.sampleSigned === true) return {
        rows: groupRows.map((row, index) => ({ ...row, value: (index % 2 === 0 ? 1 : -1) * row.value })),
        mapping: { category: 'category', value: 'value' },
      }
      return block.props.mode === 'stacked' || block.props.mode === 'percent-stacked' || block.props.mode === 'grouped'
        ? { rows: series.flatMap((name, rank) => groupRows.map(row => ({ ...row, value: Math.round(row.value * (1 - rank * 0.25)), series: name }))),
          mapping: { category: 'category', value: 'value', series: 'series' } }
        : { rows: groupRows, mapping: categoricalMapping }
    case 'chart.pie':
    case 'dsh-context.donut': {
      const mix = scene.id === 'attendance' && /出勤状态|出勤构成|attendance (?:status|mix)/iu.test(title)
        ? labels('正常出勤|迟到|缺勤|待核对', 'On time|Late|Absent|To verify')[lang]
        .map((category, index) => ({ category, label: category, value: [139, 5, 2, 2][index] }))
        : scene.id === 'organization' && /用工|人员类型|employment mix/iu.test(title)
        ? labels('正式员工|实习生|合同员工', 'Employees|Interns|Contract workers')[lang].map((category, slot) => ({
          category, label: category, value: [126, 12, 10][slot],
        }))
        : groupRows
      return { rows: mix, mapping: categoricalMapping }
    }
    case 'chart.radar':
      return { rows: groupRows, mapping: { category: 'category', value: 'value' } }
    case 'chart.heatmap':
      return { rows: Array.from({ length: 20 }, (_, slot) => ({
        time: baseDate(slot), category: groups[slot % groups.length], series: periods[slot % periods.length],
        value: Math.round(scene.values[slot % scene.values.length] * (0.5 + (slot % 5) / 10)),
      })), mapping: { time: 'time', category: 'category', series: 'series', value: 'value' } }
    case 'process.gantt':
      return { rows: actions.map((label, slot) => ({
        label, id: `phase-${slot}`, start: baseDate(slot * 4), end: baseDate(slot * 4 + 6),
        status: ['done', 'active', 'planned', 'planned'][slot], progress: [1, 0.7, 0.35, 0][slot],
      })), mapping: { node: 'id', label: 'label', time: 'start', detail: 'end', group: 'status', value: 'progress' } }
    case 'process.timeline':
    case 'dsh-context.timeline':
      return { rows: actions.map((label, slot) => ({ label, time: baseDate(slot * 4), group: groups[slot] })),
        mapping: { label: 'label', time: 'time', group: 'group' } }
    default: {
      const sample = component.sample()
      if (component.kind !== 'process' || !sample.mapping.label) return sample
      const field = sample.mapping.label
      const names = [...new Set(sample.rows.map(row => row[field]).filter(name => typeof name === 'string' && name !== ''))]
      return { ...sample, rows: sample.rows.map(row => {
        const slot = names.indexOf(row[field])
        return slot === -1 ? row : { ...row, [field]: actions[slot % actions.length] + (slot >= actions.length ? ` ${slot + 1}` : '') }
      }) }
    }
  }
}

export interface DraftPresentation {
  doc: WorkbenchDoc
  sourcePage?: Page
  illustrative: boolean
  substituted: boolean
  nonAdditiveShare?: boolean
}

/**
 * Render a review copy with isolated, scene-aware sample bindings and a readable substitute for obsolete components.
 * @param doc Original revision, including its saved sources and bindings.
 * @param pageIndex Page under review.
 * @param lang Preview language.
 * @returns Presentation data whose illustrative sources must never be persisted.
 */
export function draftPreviewDocument(doc: WorkbenchDoc, pageIndex: number, lang: Lang): DraftPresentation {
  const page = doc.pages[pageIndex]
  if (!page) return { doc, illustrative: false, substituted: false }
  const scene = findScene(doc, page)
  const t = makeT(lang)
  const sources = new Map(doc.dataSources.map(source => [source.id, source]))
  const titlePlan = inferDraftPlanId([doc.name, page.name, ...page.blocks.map(block => block.title ?? '')].join('\n'))
  const titles = draftCardTitles(page.blocks.map(block => {
    const component = registry.get(block.componentId)
    return { ...block, componentNames: component ? [component.name.zh, component.name.en] : [] }
  }), titlePlan, lang)
  const displayPage = { ...page, blocks: page.blocks.map((block, index) => {
    const bound = !block.binding.pending && Boolean(sources.get(block.binding.sourceId)?.rows.length)
    return bound || !registry.get(block.componentId) ? block : { ...block, title: titles[index] }
  }) }
  const samples: DataSource[] = []
  let illustrative = false
  let substituted = false
  let nonAdditiveShare = false
  const blocks = displayPage.blocks.map((block, index) => {
    const component = registry.get(block.componentId)
    if (!component) {
      substituted = true
      return { ...block, componentId: 'ui.text-block', title: block.title || block.componentId,
        props: { text: `${t('draft.unavailableComponent')} (${block.componentId})` }, style: {} }
    }
    const source = sources.get(block.binding.sourceId)
    if (!block.binding.pending && source?.rows.length) return block
    if (component.dataOptional) {
      if (!['ui.text-block', 'ui.annotation'].includes(component.id) || typeof block.props.text === 'string' && block.props.text.trim()) return block
      illustrative = true
      return { ...block, props: { ...block.props, text: scene.note[lang] } }
    }
    const sample = sceneSample(block, component, scene, lang, index)
    if (sample.rows.length === 0) return block
    let sourceId = `draft-preview:${block.id}`
    while (sources.has(sourceId)) sourceId = `_${sourceId}`
    const previewSource: DataSource = { id: sourceId, name: t('draft.sample'), kind: 'inline', rows: sample.rows }
    sources.set(sourceId, previewSource)
    samples.push(previewSource)
    illustrative = true
    const title = block.title ?? ''
    if (['chart.pie', 'dsh-context.donut'].includes(component.id) && nonAdditiveRate.test(title)) nonAdditiveShare = true
    let props = component.id === 'ui.metric-card' && block.props.unit === undefined && rateTitle.test(title)
      ? { ...block.props, unit: '%' } : block.props
    if (component.id === 'chart.combo' && block.props.composition === 'custom') {
      const [measure, comparison, previous] = sample.mapping.value?.split(',') ?? []
      if (measure && comparison && previous) props = { ...props, comboPreviewSeries: [
        { name: measure, kind: 'bar', axis: 'left' }, { name: comparison, kind: 'line', axis: 'left' },
        { name: previous, kind: 'scatter', axis: 'left' },
      ] }
    }
    return { ...block, props, binding: { sourceId, mapping: sample.mapping, transforms: [] } }
  })
  return { sourcePage: displayPage, illustrative, substituted, nonAdditiveShare, doc: {
    ...doc, interactions: [], dataSources: [...doc.dataSources, ...samples],
    pages: doc.pages.map((item, index) => index === pageIndex ? { ...page, blocks } : item),
  } }
}
