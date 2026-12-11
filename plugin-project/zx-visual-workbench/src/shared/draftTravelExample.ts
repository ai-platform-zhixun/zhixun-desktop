import type { Block, DraftExample } from './types'
import type { LocalText } from './schema'

type Lang = keyof LocalText

const departments = { zh: ['销售部', '交付部', '运维部'], en: ['Sales', 'Delivery', 'Operations'] }
const destinations = { zh: ['上海', '北京', '成都', '深圳'], en: ['Shanghai', 'Beijing', 'Chengdu', 'Shenzhen'] }
const provinces = { zh: ['上海', '北京', '四川', '广东'], en: ['Shanghai', 'Beijing', 'Sichuan', 'Guangdong'] }
const reasons = { zh: ['客户拜访', '项目交付', '现场运维'], en: ['Client visit', 'Project delivery', 'On-site support'] }
const categories = { zh: ['交通', '住宿', '餐补'], en: ['Transport', 'Lodging', 'Meals'] }
const fields = {
  zh: ['出差月份', '部门', '目的地', '出差事由', '次数', '天数', '费用（元）', '分类', '节点标识', '上级标识'],
  en: ['Travel month', 'Department', 'Destination', 'Trip purpose', 'Trips', 'Days', 'Expenses (CNY)', 'Category', 'Node id', 'Parent id'],
} as const

const journeys = [0, 1, 2, 3, 0, 1, 3, 0, 2, 3, 0, 0].map((city, index) => {
  const days = 2 + index % 4
  return {
    month: 1 + Math.floor(index / 2), department: index % 3, city, reason: index % 3, days,
    costs: [620 + 160 * (index % 5), (days - 1) * (320 + 45 * (index % 3)), days * 120],
  }
}).map(journey => ({ ...journey, expense: journey.costs.reduce((total, amount) => total + amount, 0) }))

const COST = /费用|金额|花费|支出|报销|expense|cost|spending|amount|cny|fare/iu
const TRIPS = /次数|趟|人次|行程|频次|trip|count/iu
const DAYS = /天数|时长|days|duration/iu

/** Reject model examples that replace the requested travel measure with unrelated values. */
export function travelExampleMatchesGoal(example: DraftExample, title: string, countOnly: boolean): boolean {
  const columns = Object.values(example.mapping).flatMap(value => value?.split(/[,，、;；]/u) ?? [])
  const values = columns.filter(column => example.rows.some(row => typeof row[column] === 'number'))
  if (DAYS.test(title)) return values.some(column => DAYS.test(column))
  if (COST.test(title)) return values.some(column => COST.test(column))
  if (TRIPS.test(title) || countOnly) return values.some(column => TRIPS.test(column))
  return values.some(column => COST.test(column) || TRIPS.test(column) || DAYS.test(column))
}

/** All travel views project the same fictional trips, so totals agree across cards. */
export function travelDraftExample(block: Block, lang: Lang, countOnly: boolean): DraftExample | undefined {
  const [month, department, city, reason, trips, days, cost, category, node, parent] = fields[lang]
  const province = lang === 'zh' ? '目的地省份' : 'Destination province'
  const origin = lang === 'zh' ? '出发城市' : 'Departure city'
  const title = block.title ?? ''
  const measure = /天数|\bdays\b/iu.test(title) ? days
    : countOnly || /次数|人次|频次|\btrip counts?\b/iu.test(title) ? trips : cost
  const rows = journeys.map(row => ({
    [month]: lang === 'zh' ? row.month + '月' : String(row.month).padStart(2, '0'),
    [department]: departments[lang][row.department], [city]: destinations[lang][row.city],
    [province]: provinces[lang][row.city], [origin]: (row.city === 0 ? ['杭州', 'Hangzhou'] : ['上海', 'Shanghai'])[lang === 'zh' ? 0 : 1],
    [reason]: reasons[lang][row.reason], [trips]: 1, [days]: row.days,
    ...(!countOnly || measure === cost ? { [cost]: row.expense } : {}),
  }))
  const sum = (source: readonly DraftExample['rows'][number][], column: string) =>
    source.reduce((total, row) => total + Number(row[column] ?? 0), 0)
  const by = (dimension: string, metrics: readonly string[] = [measure]) => [...new Set(rows.map(row => String(row[dimension])))]
    .map(value => {
      const records = rows.filter(row => row[dimension] === value)
      return { [dimension]: value, ...Object.fromEntries(metrics.map(key => [key, sum(records, key)])) }
    })
  const dimension = /省份|\bprovinces?\b/iu.test(title) ? province : block.componentId === 'chart.map' || /目的地|城市|destination|city/iu.test(title) ? city : /事由|目的|purpose|reason/iu.test(title) ? reason
    : /月份|月度|monthly|month/iu.test(title) ? month : department
  switch (block.componentId) {
    case 'ui.metric-card':
    case 'ui.number-display':
      return { rows: [{ [category]: title || measure, [measure]: sum(rows, measure) }], mapping: { label: category, value: measure } }
    case 'chart.parallel': {
      const measures = countOnly ? [trips, days] : [trips, days, cost]
      return { rows: by(dimension, measures), mapping: { label: dimension, value: measures.join(',') } }
    }
    case 'chart.sunburst': {
      const hierarchy = departments[lang].flatMap((name, index) => [
        { [node]: 'department-' + index, [parent]: '', [category]: name, [measure]: 0 },
        ...destinations[lang].flatMap((destination, cityIndex) => {
          const subtotal = sum(rows.filter(row => row[department] === name && row[city] === destination), measure)
          return subtotal ? [{ [node]: 'destination-' + index + '-' + cityIndex, [parent]: 'department-' + index,
            [category]: destination, [measure]: subtotal }] : []
        }),
      ])
      return { rows: hierarchy, mapping: { node, relation: parent, label: category, value: measure } }
    }
    case 'chart.pie':
    case 'dsh-context.donut':
      if (measure === cost && !/部门|目的地|城市|事由|department|destination|city|purpose/iu.test(title)) {
        return { rows: categories[lang].map((label, index) => ({ [category]: label, [cost]: journeys.reduce((total, row) => total + row.costs[index], 0) })),
          mapping: { category, value: cost } }
      }
      return { rows: by(dimension), mapping: { category: dimension, value: measure } }
    case 'chart.line':
    case 'chart.area':
      return { rows: by(month), mapping: { category: month, value: measure } }
    case 'chart.bar':
    case 'ui.rank-list':
      return { rows: by(dimension), mapping: { category: dimension, label: dimension, value: measure } }
    case 'chart.map': {
      if (dimension === province) return { rows: by(province).map(row => ({ ...row, [province]: provinces.zh[provinces[lang].indexOf(String(row[province]))] })),
        mapping: { category: province, value: measure } }
      const routes = /路线|\broutes?\b/iu.test(title)
      return { rows: by(city).map(row => {
        const target = destinations.zh[destinations[lang].indexOf(String(row[city]))]
        return { ...row, [city]: target, ...(routes ? { type: 'route', source: target === '上海' ? '杭州' : '上海', target } : { type: 'city' }) }
      }), mapping: { category: city, label: city, value: measure } }
    }
    case 'chart.scatter':
    case 'chart.effect-scatter':
      return { rows: countOnly ? by(department, [trips, days]) : rows,
        mapping: { x: countOnly ? trips : days, y: countOnly ? days : cost, label: department } }
    case 'chart.heatmap':
      return { rows, mapping: { category: department, series: city, value: measure } }
    case 'ui.pivot-table':
      return { rows, mapping: { category: department, series: city, value: measure } }
    case 'ui.table':
    case 'ui.sortable-table':
    case 'ui.filterable-table': {
      const location = /路线|route/iu.test(title) ? [origin, city] : [city, province]
      const columns = [department, ...location, reason, trips, ...measure === days ? [days] : !countOnly || measure === cost ? [cost] : []]
      return { rows: rows.map(row => Object.fromEntries([month, ...columns].map(column => [column, row[column]]))),
        mapping: { label: month, detail: columns.join(',') } }
    }
    case 'ui.detail-list':
      return { rows, mapping: { label: city, detail: measure, group: department } }
    default:
      return undefined
  }
}
