import { isRecord } from '../shared/schema'
import type { DraftExample } from '../shared/types'
import { StoreError } from './projects'

type Rows = DraftExample['rows']

/** Match an affirmative formula only when the input names an exact pair of numeric columns. */
function reconcileRate(request: string, rows: Rows, aggregate: Record<string, unknown>) {
  const { method, output, value, groupBy } = aggregate
  if (typeof output !== 'string' || !/(?:率|占比|比例|ratio|rate)/iu.test(output) ||
      !request.includes(output) || typeof groupBy !== 'string' || !rows.length) return aggregate
  const formulas = request.split(/[，,。；;\n]/u).flatMap(clause => {
    const match = clause.trim().match(/^(?:用|按|以|计算方式为)?\s*([^/÷]+?)\s*(?:除以|÷|\/)\s*(.+?)$/u)
    return match?.[1] && match[2] ? [{ numerator: match[1], denominator: match[2] }] : []
  })
  const formula = formulas[0]
  if (!formula || formulas.length !== 1 || formula.numerator === formula.denominator) return aggregate
  const { numerator, denominator } = formula
  if (!rows.every(row => typeof row[numerator] === 'number' && typeof row[denominator] === 'number')) return aggregate
  const invalid = (): never => {
    throw new StoreError('invalid-draft-example', '请按「' + groupBy + '」分组，用「' + numerator + '」合计除以「' +
      denominator + '」合计计算「' + output + '」，使用 ratio 并明确百分比单位。')
  }
  if (method === 'ratio') {
    if (value !== numerator || aggregate.denominator !== denominator) invalid()
    return aggregate
  }
  // A precomputed rate can be rounded and expressed as a fraction or percentage.
  // Preserve its scale only if all sample rows agree and no unit is ambiguous.
  if (value !== output || (method !== 'sum' && method !== 'average')) return invalid()
  const scales = [1, 100].filter(scale => rows.every(row => {
    const count = row[numerator]
    const base = row[denominator]
    const shown = row[output]
    return typeof count === 'number' && typeof base === 'number' && base > 0 && typeof shown === 'number'
      && Math.abs(shown - count / base * scale) <= scale * 0.000051
  }))
  if (scales.length !== 1) return invalid()
  return { ...aggregate, method: 'ratio', value: numerator, denominator, percentage: scales[0] === 100 }
}

/**
 * Align the model's field references with the output of an explicitly requested aggregation.
 * A shared additive column may be grouped on another dimension without duplicating the spec.
 * @param charts Registered view proposals for the current page.
 * @param rows Validated synthetic records.
 * @param request User instructions containing any explicit ratio formula.
 * @returns Proposals with unambiguous bindings resolved, leaving raw records unchanged.
 */
export function resolveDraftAggregations(charts: readonly unknown[], rows: ReadonlyMap<string, Rows>, request = ''): unknown[] {
  const normalized = charts.map(item => {
    if (!isRecord(item) || !isRecord(item.example) || typeof item.example.dataset !== 'string' ||
        !isRecord(item.example.aggregate)) return item
    const aggregate = reconcileRate(request, rows.get(item.example.dataset) ?? [], item.example.aggregate)
    return { ...item, example: { ...item.example, aggregate } }
  })
  const sums = new Set<string>()
  for (const item of normalized) {
    if (!isRecord(item) || !isRecord(item.example)) continue
    const { dataset, aggregate } = item.example
    if (isRecord(aggregate) && aggregate.method === 'sum') sums.add(JSON.stringify([dataset, aggregate.value]))
  }
  return normalized.map(item => {
    if (!isRecord(item) || !isRecord(item.example) || !isRecord(item.example.mapping)) return item
    const { dataset, mapping, aggregate } = item.example
    if (typeof dataset !== 'string') return item
    const records = rows.get(dataset)
    if (item.componentId === 'chart.scatter' && typeof mapping.x === 'string' && typeof mapping.y === 'string') {
      const y = mapping.y
      if (isRecord(aggregate) && aggregate.method === 'ratio' && aggregate.output === y && aggregate.groupBy !== mapping.x) {
        const { value, denominator, percentage } = aggregate
        return { ...item, example: { ...item.example, aggregate: { method: 'row-ratio', value, denominator, percentage, output: y } } }
      }
      if (aggregate === undefined && records?.length && records.every(row => !Object.hasOwn(row, y))) {
        const ratios = new Map<string, Record<string, unknown>>()
        for (const candidate of normalized) {
          if (!isRecord(candidate) || !isRecord(candidate.example) || candidate.example.dataset !== dataset) continue
          const calculation = candidate.example.aggregate
          if (!isRecord(calculation) || calculation.method !== 'ratio' || calculation.output !== y) continue
          const { value, denominator, percentage } = calculation
          ratios.set(JSON.stringify([value, denominator, percentage === true]), { method: 'row-ratio', value, denominator, percentage, output: y })
        }
        if (ratios.size === 1) return { ...item, example: { ...item.example, aggregate: ratios.values().next().value } }
      }
    }
    if (records?.length && item.componentId === 'chart.histogram'
      && Object.keys(records[0] ?? {}).some(key => /区间|分箱|组距|bin.?range/iu.test(key))) {
      throw new StoreError('invalid-draft-example', '直方图需要逐条原始观测值，不能将分箱后的频数再次分箱。')
    }
    const additiveMetric = isRecord(aggregate) && aggregate.method === 'sum' &&
      (aggregate.value === mapping.value || aggregate.output === mapping.value)
    if (records && records.length > 1 && item.componentId === 'ui.metric-card' &&
        (aggregate === undefined || additiveMetric) &&
        typeof item.title === 'string' && /总|合计|累计|total/iu.test(item.title)) {
      const field = additiveMetric ? aggregate.value : mapping.value
      if (typeof field !== 'string' || /率|比例|平均|均值|去重|占比|人数|单价|%|％/u.test(item.title + field)
        || records.some(row => typeof row[field] !== 'number')) {
        throw new StoreError('invalid-draft-example', '总数卡需要一行可核对的总数或可相加的明细列。')
      }
      const output = typeof mapping.value === 'string' ? mapping.value : field
      return { ...item, example: { ...item.example, aggregate: { method: 'total', value: field, output } } }
    }
    // Tables already show every column. A model may repeat physical column names as roles.
    if (item.componentId === 'ui.table' && !aggregate && Object.keys(mapping).length &&
      Object.entries(mapping).every(([key, value]) => key === value && rows.get(dataset)?.some(row => Object.hasOwn(row, key)))) {
      return { ...item, example: { ...item.example, mapping: {} } }
    }
    if (isRecord(aggregate) && typeof aggregate.value === 'string' && mapping.value === aggregate.value
      && mapping.category === aggregate.groupBy && aggregate.output !== aggregate.value && aggregate.output !== aggregate.groupBy) {
      return { ...item, example: { ...item.example, mapping: { ...mapping, value: aggregate.output } } }
    }
    const { category, value } = mapping
    if (aggregate !== undefined || Object.keys(mapping).some(key => key !== 'category' && key !== 'value')
      || typeof category !== 'string' || typeof value !== 'string' || category === value
      || !sums.has(JSON.stringify([dataset, value]))) return item
    if (!records || new Set(records.map(row => row[category])).size === records.length) return item
    return { ...item, example: { ...item.example, aggregate: { method: 'sum', groupBy: category, value, output: value } } }
  })
}

/** Derive the chart from the same illustrative records that feed the detail table. */
export function aggregateDraftRows(rows: Rows | undefined, spec: unknown, title: string): Rows | undefined {
  if (spec === undefined) return rows
  const invalid = (): never => {
    throw new StoreError('invalid-draft-example',
      `「${title}」无法从示意明细计算。请检查 groupBy、value、output 和数值列；计算比率时提供 denominator，确保每组分母大于零。`)
  }
  if (!rows?.length || !isRecord(spec)) return invalid()
  const { groupBy, value, output, method, denominator, percentage, order } = spec
  if (method === 'row-ratio') {
    if (typeof value !== 'string' || typeof denominator !== 'string' || typeof output !== 'string' ||
        !output.trim() || output.length > 48 || ['__proto__', 'constructor', 'prototype'].includes(output) ||
        output === value || output === denominator || groupBy !== undefined || order !== undefined ||
        percentage !== undefined && typeof percentage !== 'boolean') return invalid()
    return rows.map(row => {
      const numerator = row[value]
      const base = row[denominator]
      if (typeof numerator !== 'number' || typeof base !== 'number' || base <= 0) return invalid()
      const result = numerator / base * (percentage ? 100 : 1)
      if (!Number.isFinite(result)) return invalid()
      return { ...row, [output]: result }
    })
  }
  // Grouping across funnel stages would count the same person repeatedly.
  const stage = Object.keys(rows[0] ?? {}).find(key => /^(?:阶段|环节|步骤|stage)$/iu.test(key) && key !== groupBy)
  if (stage && (method === 'sum' || method === 'total') && typeof value === 'string') {
    const stages = [...new Set(rows.map(row => row[stage]))]
    const scoped = stages.filter(s => typeof s === 'string' && s.length > 1 && title.includes(s))
    if (scoped.length === 1) rows = rows.filter(row => row[stage] === scoped[0])
    else if (stages.length > 1 && /人数|用户数|客户数/u.test(value)) {
      throw new StoreError('invalid-draft-example', '跨环节相加会重复计人。请在图标题中明确要比较的一个环节。')
    }
  }
  if (method === 'total' && typeof value === 'string' && rows.every(r => typeof r[value] === 'number')) {
    const sum = rows.reduce((n, row) => n + Number(row[value]), 0)
    if (!Number.isFinite(sum)) return invalid()
    const resultField = typeof output === 'string' ? output : value
    if (!resultField.trim() || resultField.length > 48 || ['__proto__', 'constructor', 'prototype'].includes(resultField)) return invalid()
    return [{ [resultField]: sum }]
  }
  const grouped = typeof groupBy === 'string'
  const countRows = method === 'count'
  if ((!grouped && (groupBy !== undefined || method === 'sum')) || (countRows ? value !== undefined : typeof value !== 'string') || typeof output !== 'string' ||
    !output.trim() || output.length > 48 || output === groupBy || ['__proto__', 'constructor', 'prototype'].includes(output) ||
    !['count', 'sum', 'average', 'ratio'].includes(String(method)) || method === 'ratio' && typeof denominator !== 'string' ||
    order !== undefined && order !== 'asc' && order !== 'desc' ||
    percentage !== undefined && (typeof percentage !== 'boolean' || method !== 'ratio')) return invalid()

  const groups = new Map<string | number, { sum: number; count: number; denominator: number }>()
  for (const row of rows) {
    const group = grouped ? row[groupBy] : 0
    const measure = typeof value === 'string' ? row[value] : 1
    const weight = method === 'ratio' && typeof denominator === 'string' ? row[denominator] : 0
    if (group === '' || typeof group !== 'number' && typeof group !== 'string' || typeof measure !== 'number' ||
      typeof weight !== 'number' || weight < 0) return invalid()
    const totals = groups.get(group) ?? { sum: 0, count: 0, denominator: 0 }
    totals.sum += measure
    totals.count++
    totals.denominator += weight
    groups.set(group, totals)
  }
  const totals = [...groups].map(([group, { sum, count, denominator }]) => {
    if (method === 'ratio' && denominator <= 0) return invalid()
    const measure = method === 'ratio' ? sum / denominator * (percentage ? 100 : 1) : method === 'average' ? sum / count : sum
    if (!Number.isFinite(measure)) return invalid()
    return { group, measure }
  })
  const top = /(?:前\s*|\btop\s*)([1-9]\d?|[一二三四五六七八九十])(?![\d一二三四五六七八九十百年月日周季天])/iu.exec(title)
  if (top?.[1] && order !== 'asc') {
    const limit = Number(top[1]) || '一二三四五六七八九十'.indexOf(top[1]) + 1
    totals.sort((a, b) => b.measure - a.measure)
    totals.splice(limit)
  } else if (order) totals.sort((left, right) => order === 'desc' ? right.measure - left.measure : left.measure - right.measure)
  return totals.map(({ group, measure }) => ({ ...(grouped && { [groupBy]: group }), [output]: measure }))
}
