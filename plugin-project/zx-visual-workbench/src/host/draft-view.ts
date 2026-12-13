import { isRecord } from '../shared/schema'
import { allowsWorkbenchComponent } from '../shared/workbenchScope'
import { StoreError } from './projects'
import { requiredText } from './session-artifacts'
import type { CatalogComponent } from './session-workbench'

const calculationMethods = ['total', 'sum', 'average', 'ratio']

export class DraftAreaError extends StoreError {
  constructor(code: string, readonly areaId: string, message: string) {
    super(code, `[${areaId}] ${message}`)
  }
}

export function compileDraftViews(views: unknown, registry: readonly CatalogComponent[]): Record<string, unknown>[] {
  if (!Array.isArray(views) || !views.length || views.length > 24) throw new StoreError('bad-request', '请提交 1 至 24 个区域表达。')
  return views.map((view: unknown) => {
    if (!isRecord(view)) throw new StoreError('bad-request', '区域表达应为对象。')
    const componentId = requiredText(view.componentId, '组件 ID')
    const component = registry.find(item => item.id === componentId && allowsWorkbenchComponent(item.id))
    if (!component) throw new StoreError('unknown-component', `组件 ${componentId} 未注册。`)
    const title = view.title === undefined ? component.name.zh : requiredText(view.title, '组件名称')
    const fail = (message: string): never => {
      if (typeof view.areaId === 'string') throw new DraftAreaError('invalid-draft-example', view.areaId, `「${title}」${message}`)
      throw new StoreError('invalid-draft-example', `「${title}」${message}`)
    }
    const variant = component.draftVariants?.find(item => item.id === view.variant)
    const usage = variant?.guidance.usage ?? component.draftGuidance?.usage
    const fields = component.fields.filter(field => !usage?.hiddenFields?.includes(field.key))
    const needed = (field: typeof fields[number]) => field.required || usage?.requiredForVariant?.includes(field.key)
    const dataset = requiredText(view.dataset, '示意数据 ID')
    const column = (key: string) => view[key] === undefined ? undefined : requiredText(view[key], '列名')
    const dimension = column('dimension')
    const measure = column('measure')
    const series = column('series')
    const calculation = view.calculation
    const props: Record<string, string> = {}
    const properties = component.propsSchema?.type === 'object' ? component.propsSchema.properties : undefined
    if (properties?.label?.type === 'string' && fields.some(field => field.role === 'value') && !dimension) props.label = title
    if (view.unit !== undefined && properties?.unit?.type === 'string') props.unit = requiredText(view.unit, '显示单位')
    let aggregate: Record<string, unknown> | undefined
    let output = measure
    if (calculation !== undefined) {
      if (!isRecord(calculation) || typeof calculation.method !== 'string' || !calculationMethods.includes(calculation.method) || !measure) {
        return fail('需要有效的数值列和计算方法。')
      }
      const { method, denominator, percentage, order } = calculation
      const total = method === 'total'
      if (series || (total ? dimension : !dimension)) return fail('汇总需明确唯一的分组列。总计省略分组。多维汇总请提交完整组件配置。')
      if (method === 'ratio' && (typeof denominator !== 'string' || denominator === measure || !denominator.trim())) {
        return fail('请明确与分子不同的分母列。')
      }
      if (method !== 'ratio' && (denominator !== undefined || percentage !== undefined)) return fail('仅比率计算可以指定分母或百分比。')
      output = calculation.result === undefined ? title : requiredText(calculation.result, '指标名称')
      if (output === dimension) output = `${output}数值`
      aggregate = { method, value: measure, output, ...(!total && { groupBy: dimension }), ...(method === 'ratio' && { denominator, percentage }), ...(order && { order }) }
    }
    const mapping: Record<string, string> = {}
    const values = fields.filter(field => field.role === 'value' && needed(field))
    const dimensions = fields.filter(field => ['category', 'time', 'label'].includes(field.role))
    const dimensionField = dimensions.find(needed) ?? dimensions.find(field => field.role === 'category' || field.role === 'label')
    if (values.length > 1) return fail('有多个不同的数值角色，请用完整组件配置指定各列。')
    if (values[0] && output) mapping[values[0].key] = output
    if (dimensionField && dimension) mapping[dimensionField.key] = dimension
    const seriesField = fields.find(field => field.role === 'series')
    if (seriesField && series) mapping[seriesField.key] = series
    if ((measure && !values.length) || (dimension && !dimensionField) || (series && !seriesField) ||
      fields.some(field => needed(field) && !Object.hasOwn(mapping, field.key))) {
      return fail('选择的列不能完整覆盖组件角色，请补齐表达列或提交完整组件配置。')
    }
    return { areaId: view.areaId, componentId, title, variant: view.variant, columns: view.columns, rows: view.rows, role: view.role,
      props, example: { dataset, mapping, ...(aggregate && { aggregate }) } }
  })
}
