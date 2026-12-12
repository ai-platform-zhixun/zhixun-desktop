/** Atomically apply a validated set of changes to a working document. */
import { acceptsProperty, canvasResult, parseCanvasActions, type CanvasAction, type CanvasComponent, type CanvasContext, type CanvasResult } from './canvasActions.ts'
import { appendOrigin, componentSizeLimits, constrainComponentSize, sceneRects } from './canvasGeometry.ts'
import { arrangeCanvas, asFreeform } from './canvasLayout.ts'
import { datasetSnapshot } from './datasetSnapshot.ts'
import { previewDatasetChange } from './datasetBinding.ts'
import { queryBlock } from './datasetQuery.ts'
import { getDraftComponentGuidance } from './draftComponentGuidance.ts'
import { isRecord } from './schema.ts'
import type { Interaction } from './events'
import type { Block, Page, TransformOp, WorkbenchDoc } from './types'

function requireQuery(doc: WorkbenchDoc, block: Block) {
  const result = queryBlock(doc, block)
  if (!['ok', 'empty'].includes(result.status)) throw new Error(result.diagnostics[0] || '请先确认卡片的数据集和字段。')
  return result
}

function sorted(doc: WorkbenchDoc, block: Block, action: Extract<CanvasAction, { type: 'sort' }>): Block {
  const query = requireQuery(doc, block)
  let field = action.field ?? query.mapping.value
  if (!field || field.includes(',')) throw new Error('请指定一个排序字段。')
  const steps = block.binding.transforms
  field = query.snapshot.metrics.find(item => item.label === field)?.metricId
    ?? query.snapshot.fields.find(item => item.label === field)?.fieldId ?? field
  const format = steps.find(step => step.op === 'format' && step.as === field)
  if (format?.op === 'format') field = format.field
  const snapshot = query.snapshot
  if (!query.fields.includes(field) && !(query.status === 'empty'
    && (snapshot.fields.some(f => f.fieldId === field) || steps.some(step => 'as' in step && step.as === field)))) {
    throw new Error(`当前结果没有「${field}」字段，请确认排序口径。`)
  }
  const transforms: TransformOp[] = steps.filter(step => step.op !== 'sort')
  const cutoff = transforms.findIndex(step => step.op === 'limit' || step.op === 'format')
  const sort: TransformOp = { op: 'sort', field, order: action.order }
  transforms.splice(cutoff < 0 ? transforms.length : cutoff, 0, sort)
  const next = { ...block, binding: { ...block.binding, transforms } }
  requireQuery(doc, next)
  return next
}

function withMetric(doc: WorkbenchDoc, block: Block, metricId: string): Block {
  const { snapshot } = requireQuery(doc, block)
  const current = snapshot.mapping.value
  const metric = snapshot.metrics.find(entry => entry.metricId === metricId)
  const ratio = snapshot.transforms.find(step => step.op === 'ratioOfSums')
  if (!current || current.includes(',') || block.binding.pending || !metric && ratio?.numerator !== metricId) {
    throw new Error('请选择当前数据集已有的指标。')
  }
  if (metric?.operation === 'ratioOfSums' && block.componentId === 'chart.pie') {
    throw new Error('各组比率分母不同，请改用柱状图。')
  }
  const transforms: TransformOp[] = []
  for (const step of block.binding.transforms) {
    if (step.op === 'aggregate' || step.op === 'ratio' || step.op === 'ratioOfSums') continue
    if (step.op === 'format' && step.field === current) continue
    transforms.push(step.op === 'sort' && step.field === current ? { ...step, field: metricId } : step)
  }
  if (!metric) {
    const index = transforms.findIndex(step => step.op === 'sort' || step.op === 'limit')
    transforms.splice(index < 0 ? transforms.length : index, 0, {
      op: 'aggregate', fn: 'sum', groupField: snapshot.mapping.category ?? '', valueField: metricId,
    })
  }
  const binding = { ...block.binding, mapping: { ...snapshot.mapping, value: metricId }, transforms }
  const next = { ...block, binding }
  requireQuery(doc, next)
  return next
}

function configured(block: Block, component: CanvasComponent, key: string, value: unknown, style = false): Block {
  if (!acceptsProperty(style ? component.styleSchema : component.propsSchema, key, value)) {
    throw new Error(`${component.name.zh}不支持这项配置或数值超出范围，请检查「${key}」。`)
  }
  const field = style ? 'style' : 'props'
  return { ...block, [field]: { ...block[field], [key]: value } }
}

function checkRank(doc: WorkbenchDoc, block: Block): void {
  const { mapping } = requireQuery(doc, block)
  if (block.componentId !== 'chart.bar' || !mapping.category || !mapping.value || mapping.series || mapping.value.includes(',')) {
    throw new Error('请选中有一个分类和一个数值的柱状图，再设置排名高亮。')
  }
}

function supportsSelection(component: CanvasComponent): boolean {
  return component.events.some(event => event.type === 'selection' && /\bcategory\b/.test(event.payload))
}

function hasPath(links: readonly Interaction[], from: string, to: string): boolean {
  const seen = new Set([from])
  for (const id of seen) {
    if (id === to) return true
    for (const link of links) if (link.enabled && (link.source === id || link.source === '*')) seen.add(link.target)
  }
  return false
}

function linkCards(doc: WorkbenchDoc, source: Block, component: CanvasComponent, target: Block,
  action: Extract<CanvasAction, { type: 'link' | 'unlink' }>, allocate: () => string): Interaction[] {
  const matches = (link: Interaction) => link.source === source.id && link.target === target.id
    && link.event === 'selection' && link.action.kind === 'filter' && link.action.valueFrom === 'category'
    && (!action.targetField || link.action.field === action.targetField)
  if (action.type === 'unlink') {
    if (!doc.interactions.some(matches)) throw new Error('这两张卡片之间没有对应的筛选联动。')
    return doc.interactions.filter(link => !matches(link))
  }
  if (!supportsSelection(component)) throw new Error('来源图不支持按分类点选。')
  if (hasPath(doc.interactions, target.id, source.id)) throw new Error('不能筛选自身或创建循环联动。')
  const origin = requireQuery(doc, source)
  const destination = requireQuery(doc, target)
  const field = action.field ?? origin.mapping.category
  const toField = action.targetField ?? field
  const from = origin.snapshot.fields.find(item => item.fieldId === field)
  const to = destination.snapshot.fields.find(item => item.fieldId === toField)
  if (!field || field !== origin.mapping.category || !from || !to || !toField || toField.startsWith('__')) {
    throw new Error('请确认来源的分类字段和目标数据集中的接收字段。')
  }
  if (from.type !== to.type) throw new Error('两个字段类型不同，无法传递筛选值。')
  const existing = doc.interactions.find(matches)
  if (existing && existing.action.kind === 'filter' && existing.action.field !== toField) {
    throw new Error('已有不同的筛选联动，请先确认接收字段。')
  }
  const rule: Interaction = {
    id: existing?.id ?? allocate(), source: source.id, target: target.id, event: 'selection', enabled: true,
    action: { kind: 'filter', field: toField, valueFrom: 'category' },
  }
  return existing ? doc.interactions.map(link => link === existing ? rule : link) : [...doc.interactions, rule]
}

function compatible(doc: WorkbenchDoc, origin: Block, component: CanvasComponent, adding: boolean): Block {
  const query = requireQuery(doc, origin)
  const mapping = query.mapping
  if (component.id === 'chart.pie' && (query.snapshot.transforms.some(step => step.op === 'ratioOfSums')
    || /(?:率|比例)$/.test(mapping.value ?? ''))) {
    throw new Error('各分类的比率使用不同分母，不能合成一个饼图。建议用柱状图比较；如需占比，请另选可加总的件数。')
  }
  if (component.id !== 'ui.table' && !component.fields.length) throw new Error('目标组件没有兼容的数据角色。')
  for (const role of component.fields) {
    const field = mapping[role.key]
    if ((role.required && !field) || (field?.includes(',') && !role.multiple)) {
      throw new Error(`请先确认${component.name.zh}的「${role.key}」字段。`)
    }
  }
  if (!adding) {
    for (const link of doc.interactions.filter(rule => rule.source === origin.id)) {
      const nextEvent = component.events.find(event => event.type === link.event)
      const key = 'valueFrom' in link.action ? link.action.valueFrom : link.action.kind === 'drilldown' ? link.action.dimensionFrom : ''
      if (!nextEvent || key && !nextEvent.payload.includes(key.split('.')[0])) throw new Error('目标组件不支持当前联动，请先调整规则。')
    }
  }
  const props = Object.fromEntries(Object.entries(origin.props).filter(([key, value]) => acceptsProperty(component.propsSchema, key, value)))
  const style = Object.fromEntries(Object.entries(origin.style).filter(([key, value]) => acceptsProperty(component.styleSchema, key, value)))
  const result = { ...origin, componentId: component.id, props, style }
  if (adding && component.id === 'ui.table') {
    const label = mapping.category ?? mapping.label
    const transforms = origin.binding.transforms.filter(step => step.op === 'filter' || step.op === 'timeRange')
    result.binding = { ...origin.binding, mapping: label ? { label } : {}, transforms }
    if (origin.binding.pending && origin.draftExample) result.draftExample = { ...origin.draftExample, mapping: result.binding.mapping }
  }
  return result
}

function replacePage(doc: WorkbenchDoc, page: Page) {
  return { ...doc, pages: doc.pages.map(item => item.id === page.id ? page : item) }
}

function register(components: readonly CanvasComponent[], id: string): CanvasComponent {
  const component = components.find(item => item.id === id)
  if (!component) throw new Error('目标组件未注册，请重新选择。')
  return component
}

function resolve(page: Page, id: string) {
  const block = page.blocks.find(item => item.id === id)
  if (!block) throw new Error('目标不在当前页，请重新选择。')
  return block
}

/** Returns the untouched input document on every rejection. Edits contain a candidate only, never a saved version. */
export function executeCanvasActions(raw: unknown, ctx: CanvasContext): CanvasResult {
  try {
    const actions = parseCanvasActions(raw)
    let doc = ctx.doc
    const initial = doc.pages.find(item => item.id === ctx.pageId)
    if (!initial) throw new Error('当前页已变化，请重新选择。')
    let page = initial
    const occupied = new Set([...doc.pages.flatMap(entry => entry.blocks.map(block => block.id)), ...doc.interactions.map(rule => rule.id)])
    let serial = 1
    const allocate = () => {
      while (occupied.has(`canvas-${serial}`)) serial++
      const id = `canvas-${serial++}`
      occupied.add(id)
      return id
    }
    const affected = new Set<string>()
    const inserted = new Set<string>()
    const summaries = new Set<string>()
    let preview = false
    let lastAdded: string | undefined
    function touch(id: string) {
      if (!inserted.has(id) && ctx.selectedIds?.length && !ctx.selectedIds.includes(id)) throw new Error('请先选择全部操作对象，或明确扩大选区。')
      if (ctx.protectedIds?.includes(id)) throw new Error('这次修改会影响要求保留的卡片。')
      affected.add(id)
      if (affected.size > 24) throw new Error('一次最多修改 24 张卡片，请缩小选区。')
    }
    for (const action of actions) {
      if (action.type === 'layout') {
        for (const id of action.ids) { resolve(page, id); touch(id) }
        page = arrangeCanvas(page, action.ids)
        doc = replacePage(doc, page)
        preview = true
        summaries.add(`重新排列 ${action.ids.length} 张卡片`)
        continue
      }
      const block = resolve(page, action.id === '@added' && lastAdded ? lastAdded : action.id)
      const component = register(ctx.components, block.componentId)
      const name = block.title || component.name.zh
      let next = block
      touch(block.id)
      switch (action.type) {
        case 'title':
          next = { ...block, title: action.title.trim() }
          break
        case 'direction':
          next = configured(block, component, 'orientation', action.direction)
          break
        case 'sort':
          next = sorted(doc, block, action)
          break
        case 'metric': {
          next = withMetric(doc, block, action.metricId)
          page = { ...page, draftContext: { ...page.draftContext, confirmedFocus: action.metricId } }
          summaries.add(`「${name}」改用指标「${action.metricId}」`)
          preview = true
          break
        }
        case 'bind': {
          const source = doc.dataSources.find(item => item.id === action.sourceId)
          if (!source) throw new Error('请从作品中选择可用的数据集。')
          const filter = ctx.filters?.[block.id]
          const [trial] = previewDatasetChange(doc, [block], source, { filters: () => isRecord(filter) ? filter : {} })
          if (trial.issues.length) throw new Error(trial.issues.join('，'))
          next = { ...block, binding: trial.binding }
          summaries.add(`「${name}」改用${source.name}，${trial.before} → ${trial.after}`)
          preview = true
          break
        }
        case 'highlight':
          if (action.count) checkRank(doc, block)
          next = configured(configured(block, component, 'highlightTop', action.count), component, 'highlightColor', action.color)
          break
        case 'prop': case 'style':
          if (action.key === 'highlightTop' && action.value) checkRank(doc, block)
          next = configured(block, component, action.key, action.value, action.type === 'style')
          break
        case 'resize': {
          page = asFreeform(page)
          const current = resolve(page, block.id)
          const limits = componentSizeLimits(block.componentId, block.props)
          const size = constrainComponentSize(limits, action, sceneRects(page).find(rect => rect.id === block.id))
          if (size.width !== action.width || size.height !== action.height) throw new Error('宽高超出组件尺寸限制。')
          next = { ...current, ...size }
          break
        }
        case 'switch': case 'add': {
          const to = register(ctx.components, action.componentId)
          const adding = action.type === 'add'
          const adapted = compatible(doc, block, to, adding)
          doc = { ...doc, dependencies: { ...doc.dependencies, [to.id]: to.version } }
          if (adding) {
            lastAdded = allocate()
            inserted.add(lastAdded)
            touch(lastAdded)
            const { preferredColumns: w, preferredRows: h } = getDraftComponentGuidance(to.id, adapted.props).geometry
            const title = action.title ?? (to.id === 'ui.table' ? `${name}明细` : to.name.zh)
            const added: Block = { id: lastAdded, title, componentId: to.id, props: adapted.props, style: adapted.style,
              ...appendOrigin(sceneRects(page)), w, h, binding: adapted.binding,
              ...(adapted.draftExample && { draftExample: adapted.draftExample }) }
            page = { ...page, blocks: [...page.blocks, added] }
            summaries.add(`新增「${title}」`)
          } else {
            const rect = sceneRects(page).find(item => item.id === block.id)!
            const size = constrainComponentSize(componentSizeLimits(to.id, adapted.props), rect)
            if (rect.width !== size.width || rect.height !== size.height) throw new Error('当前尺寸不适合目标组件，请先调整卡片尺寸。')
            next = { ...adapted, ...(action.title && { title: action.title }) }
            summaries.add(`将「${name}」换为${to.name.zh}`)
          }
          preview = true
          break
        }
        case 'remove': {
          const related = doc.interactions.filter(rule => rule.source === block.id || rule.target === block.id)
          for (const rule of related) {
            const other = rule.source === block.id ? rule.target : rule.source
            if (other === '*') throw new Error('请先解除全页联动。')
            const peer = resolve(page, other)
            touch(peer.id)
            summaries.add(`移除与「${peer.title || peer.id}」的联动`)
          }
          const travel = page.draftContext?.travel
          if (travel?.mapId === block.id || travel?.rankingId === block.id) throw new Error('此卡片仍由页面的出行分析引用，请先解除关联。')
          page = asFreeform(page)
          page = { ...page, blocks: page.blocks.filter(item => item.id !== block.id) }
          doc = { ...doc, interactions: doc.interactions.filter(rule => !related.includes(rule)) }
          summaries.add(`删除「${name}」`)
          preview = true
          break
        }
        case 'link': case 'unlink': {
          const target = resolve(page, action.targetId === '@added' && lastAdded ? lastAdded : action.targetId)
          touch(target.id)
          const interactions = linkCards(doc, block, component, target, action, allocate)
          doc = { ...doc, interactions }
          const label = action.type === 'link' ? '点选' : '解除'
          const field = action.field ?? datasetSnapshot(doc, block).mapping.category
          summaries.add(`${label}「${name}」的${field ?? '分类'} → 筛选「${target.title || target.id}」`)
          preview = true
          break
        }
      }
      if (next !== block) page = { ...page, blocks: page.blocks.map(item => item.id === next.id ? next : item) }
      doc = replacePage(doc, page)
    }
    if (actions.some(action => action.type === 'bind' || action.type === 'switch' || action.type === 'metric')) {
      for (const link of doc.interactions) {
        if (!link.enabled || !affected.has(link.source) && !affected.has(link.target)) continue
        const issue = validateCanvasLink(doc, link, ctx.components)
        if (issue) throw new Error(issue)
      }
    }
    if (JSON.stringify(page) === JSON.stringify(initial) && JSON.stringify(doc.interactions) === JSON.stringify(ctx.doc.interactions)) {
      return canvasResult(ctx, 'review', '当前设置已符合要求。', [...affected])
    }
    const message = preview ? `请预览并确认${[...summaries].join('，')}。` : `已调整 ${affected.size} 张卡片，尚未保存。`
    return { ...canvasResult(ctx, 'edit', message, [...affected]), doc, preview, actions }
  } catch (error) {
    return canvasResult(ctx, 'error', error instanceof Error ? error.message : '本轮操作未能完成，原稿已保留。')
  }
}

/** Return a diagnostic for a rejected manual rule, including changes to a rule with the same ID. */
export function validateCanvasLink(doc: WorkbenchDoc, link: Interaction, components: readonly CanvasComponent[]): string | undefined {
  const page = doc.pages.find(item => item.blocks.some(block => block.id === link.source))
  const source = page?.blocks.find(item => item.id === link.source)
  const target = page?.blocks.find(item => item.id === link.target)
  if (!source || !target) return '请选择本页的来源和目标卡片。'
  const event = components.find(item => item.id === source.componentId)?.events.find(entry => entry.type === link.event)
  if (!event) return '来源卡片不支持该事件。'
  if (hasPath(doc.interactions.filter(item => item.id !== link.id), target.id, source.id)) return '不能筛选自身或创建循环联动。'
  const action = link.action
  if (action.kind === 'refresh') return
  const key = 'valueFrom' in action ? action.valueFrom : action.kind === 'drilldown' ? action.dimensionFrom : action.pageFrom
  if (!key || !event.payload.split(/[^\w]+/).includes(key.split('.')[0])) return '该事件不提供指定的传值字段。'
  if (action.kind !== 'filter') return
  const input = datasetSnapshot(doc, source)
  const output = datasetSnapshot(doc, target)
  const field = key.startsWith('row.') ? key.slice(4) : input.mapping[key] ?? key
  const from = input.fields.find(item => item.fieldId === field)
  const to = output.fields.find(item => item.fieldId === action.field || item.fieldId === output.mapping[action.field])
  if (!from || !to || action.field.startsWith('__')) return '请确认传值和接收字段。'
  if (from.type !== to.type) return '两个字段类型不同，无法传递筛选值。'
}
