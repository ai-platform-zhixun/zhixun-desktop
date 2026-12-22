/** Resolve explicit canvas requests locally. Unrecognized requests may use the same executor through the model tool. */
import type { Block, Page } from './types'
import { canvasResult, type CanvasAction, type CanvasContext, type CanvasOption, type CanvasResult } from './canvasActions.ts'
import { executeCanvasActions } from './canvasExecutor.ts'
import { sceneRects } from './canvasGeometry.ts'
import { inspectCanvas } from './canvasLayout.ts'
import { queryBlock } from './datasetQuery.ts'
import { isRecord } from './schema.ts'

export { executeCanvasActions, validateCanvasLink } from './canvasExecutor.ts'
export { retargetCanvasActions } from './canvasActions.ts'
export type { CanvasAction, CanvasComponent, CanvasContext, CanvasOption, CanvasResult } from './canvasActions'

const colors: Record<string, string> = { 红: '#dc2626', 蓝: '#2563eb', 绿: '#16a34a', 黄: '#eab308', 橙: '#ea580c', 紫: '#9333ea', 黑: '#000000', 白: '#ffffff' }
const charts: Record<string, string> = { 折线: 'chart.line', 线: 'chart.line', 面积: 'chart.line', 柱状: 'chart.bar', 柱: 'chart.bar', 条形: 'chart.bar', 饼: 'chart.pie', 环形: 'chart.pie' }
const numberOf = (s: string) => s === '两' ? 2 : Number(s) || '零一二三四五六七八九十'.indexOf(s)
const ids = (blocks: readonly Block[]) => blocks.map(block => block.id)
const chart = (block: Block) => block.componentId.startsWith('chart.')
const table = (block: Block) => block.componentId === 'ui.table'
const isPosition = /([上下左右])(?:面|边|方|侧|图|部|排|端)|最([上下左右])/
const isPrior = /刚才|上次|上一(?:张|个|轮)|之前那/
const commands = /横过来|竖过来|改成|换成|排序|从高到低|从低到高|降序|升序|标红|标题|删除|移除/

function position(page: Page, blocks: Block[], text: string, count?: number): Block[] {
  const match = text.match(isPosition)
  if (!match) return blocks
  const side = match[1] ?? match[2]
  const rects = sceneRects(page).filter(rect => blocks.some(block => rect.id === block.id))
  const key = (rect: typeof rects[number]) => side === '上' ? rect.y : side === '下' ? -rect.y : side === '左' ? rect.x : -rect.x
  rects.sort((a, b) => key(a) - key(b))
  const targets = count ? rects.slice(0, count) : rects.filter(rect => key(rect) === key(rects[0]))
  return blocks.filter(block => targets.some(item => item.id === block.id))
}

function ask(ctx: CanvasContext, page: Page, text: string, candidates: Block[]): CanvasResult {
  const rects = sceneRects(page)
  const options = candidates.map(block => {
    const rect = rects.find(item => item.id === block.id)!
    const label = `${block.title || block.componentId}（左 ${rect.x}，上 ${rect.y}）`
    return { label, text: text.replace(isPrior, '选中'), targetIds: [block.id] }
  })
  return { ...canvasResult(ctx, 'ask', '请选择这次要处理的卡片。'), options }
}

function evidence(ctx: CanvasContext, block: Block, text: string): CanvasResult {
  const filter = ctx.filters?.[block.id]
  const result = queryBlock(ctx.doc, block, isRecord(filter) ? filter : {})
  const explain = canvasResult(ctx, 'explain', '已打开计算依据和有效记录。', [block.id])
  if (!['ok', 'empty'].includes(result.status)) return { ...explain, message: result.diagnostics[0] || '查询失败，请核对数据集。' }
  if (result.snapshot.status === 'sample') return { ...explain, message: '效果示意，仅供排版。请选择正式数据集后再核对业务结论。' }
  if (result.status === 'empty') return { ...explain, message: '当前筛选范围没有记录。' }
  const compact = text.replace(/\s/g, '')
  const ratio = result.snapshot.transforms.find(step => step.op === 'ratioOfSums')
  if (ratio && (compact.includes(ratio.numerator) || compact.includes(ratio.as))) {
    const { datasetId, version } = result.snapshot
    explain.focus = { blockId: block.id, datasetId, version,
      metric: compact.includes(ratio.as) ? ratio.as : ratio.numerator }
  }
  if (ratio && explain.focus?.metric === ratio.numerator && /最差|最多|最高|按.+看/.test(compact)) {
    const largest = result.evidence.filter(row => row.numerator !== null).sort((a, b) => Number(b.numerator) - Number(a.numerator))[0]
    if (largest) return { ...canvasResult(ctx, 'review', `按${ratio.numerator}看，${largest.category}最多，合计 ${largest.numerator}。${result.snapshot.name} · ${result.snapshot.version}`, [block.id]), focus: explain.focus }
  }
  const percent = compact.match(/(\d+(?:\.\d+)?)[%％]/)
  const subject = compact.replace(/\d+(?:\.\d+)?[%％]/g, '')
  const named = (category: string) => {
    const label = category.replace(/\s/g, '')
    if (!label) return false
    return /^\d+$/.test(label) ? subject.match(/\d+/g)?.includes(label) : subject.includes(label)
  }
  const group = ratio?.groupField || result.mapping.category
  const categoryName = group && ratio ? [...new Set(result.snapshot.rows.map(row => String(row[group] ?? '')))]
    .filter(named).sort((a, b) => b.length - a.length)[0] : undefined
  let item = result.evidence.find(row => categoryName ? row.category === categoryName : row.category && named(row.category))
  if (categoryName && !item) return { ...explain, message: '当前筛选范围没有该分组，请核对筛选条件。' }
  if (percent && ratio) {
    const digits = percent[1].split('.')[1]?.length ?? 0
    const matches = (item ? [item] : result.evidence).filter(row => row.value !== null && Number((row.value * 100).toFixed(Math.min(12, digits))) === Number(percent[1]))
    if (matches.length !== 1) return { ...explain, message: matches.length
      ? '有多个分组符合该百分比，请指定分组。' : '当前筛选范围没有匹配该百分比的记录。' }
    item = matches[0]
  }
  if (!item && /哪.+最差|最高|按.+看$/.test(text)) {
    item = result.evidence.filter(row => row.value !== null).sort((a, b) => Number(b.value) - Number(a.value))[0]
  }
  if (!item && result.evidence.length === 1) item = result.evidence[0]
  if (item) {
    explain.category = item.category
    const math = ratio && item.value !== null && item.denominator !== null && item.numerator !== null
      ? `${item.numerator} ÷ ${item.denominator} = ${(item.value * 100).toFixed(2)}%` : item.issue || String(item.value ?? '不可计算')
    explain.message = `${item.category ?? ''}${item.metric}为 ${math}，共 ${item.count} 条记录。${result.snapshot.name} · ${result.snapshot.version}`
  } else {
    const field = result.mapping.category
    const value = result.mapping.value
    if (field && value && /哪.+最差|最高|按.+看$/.test(text)) {
      const top = result.rows.filter(row => row[value] != null && Number.isFinite(Number(row[value])))
        .sort((a, b) => Number(b[value]) - Number(a[value]))[0]
      if (top) return { ...explain, category: String(top[field]),
        message: `${top[field]}的${value}最高，为 ${top[value]}。${result.snapshot.name} · ${result.snapshot.version}` }
    }
    const category = field && result.rows.find(row => row[field] != null && compact.includes(String(row[field]).replace(/\s/g, '')))?.[field]
    if (category != null) explain.category = String(category)
  }
  return explain
}

function review(ctx: CanvasContext, page: Page): CanvasResult {
  const issues = inspectCanvas(page)
  const options: CanvasOption[] = []
  if (issues.length) options.push({ label: '预览优化布局', text: '优化布局', targetIds: [] })
  const source = page.blocks.find(block => chart(block) && (!ctx.selectedIds?.length || ctx.selectedIds.includes(block.id)))
  if (source) {
    const detail = page.blocks.find(item => table(item) && item.binding.sourceId === source.binding.sourceId)
    if (!detail || !ctx.doc.interactions.some(rule => rule.enabled && rule.source === source.id && rule.target === detail.id)) {
      const label = detail ? '点图筛选已有明细' : '补明细并联动'
      options.push({ label, text: label, targetIds: detail ? [source.id, detail.id] : [source.id] })
      issues.push(`可为「${source.title || source.id}」设置${label}`)
    }
  }
  return { ...canvasResult(ctx, 'review', issues.length ? issues.join('。') + '。' : '未发现明显重叠或尺寸问题。'), options }
}

function layout(ctx: CanvasContext, page: Page, text: string): CanvasResult {
  const excluded = new Set(ctx.protectedIds)
  for (const clause of text.split(/[,，。；]/u)) {
    if (!/别动|保留|保持|不要动|不动/.test(clause)) continue
    const amount = clause.match(/([一二三四五六七八九十两\d]+)张/)
    if (isPosition.test(clause)) {
      for (const block of position(page, page.blocks, clause, amount ? numberOf(amount[1]) : undefined)) excluded.add(block.id)
    }
    for (const block of page.blocks) if (block.title && clause.includes(block.title)) excluded.add(block.id)
  }
  const selectedIds = /整页|全页|所有|全部/.test(text) ? [] : ctx.selectedIds
  const moving = page.blocks.filter(block => !excluded.has(block.id) && (!selectedIds?.length || selectedIds.includes(block.id)))
  if (!moving.length) return canvasResult(ctx, 'review', '范围内没有可移动的卡片。')
  return executeCanvasActions([{ type: 'layout', ids: ids(moving) }], { ...ctx, selectedIds, protectedIds: [...excluded] })
}

function resolveCommand(text: string, ctx: CanvasContext): CanvasResult {
  const page = ctx.doc.pages.find(entry => entry.id === ctx.pageId)
  if (!page) return canvasResult(ctx, 'error', '当前页面已变化。')
  const noChange = () => canvasResult(ctx, 'review', '已保留当前画布。')
  const unknown = () => canvasResult(ctx, 'unhandled', '')
  const input = text.trim().replace(/[。！!]+$/, '')
  const consult = /建议|还能怎么|怎么优化|检查|评审|有什么问题|帮我看看/.test(input)
  if (consult) {
    const result = review(ctx, page)
    if (/只检查|别操作|别改|先不|不要改|不要操作/.test(input)) delete result.options
    return result
  }
  if (/(?:先|暂时)?(?:别|不要|不用|不必)(?:操作|改|执行|调整|删|换|加|排序|设置|移除|标|横|竖)|先不(?:改|动|做)|暂缓|只问|只看看|暂不/.test(input)) return noChange()
  if (/^(?:请|帮我)?(?:撤销|撤回|回退|取消上一步)(?:刚才|上一轮|上一步|刚才的修改|整轮|一下)?$/.test(input)) return canvasResult(ctx, 'undo', '撤销上一轮。')
  if (/^(?:请|帮我)?(?:重做|恢复上一步|恢复上一轮)$/.test(input)) return canvasResult(ctx, 'redo', '重做上一轮。')
  if (/优化(?:一下)?(?:布局|排版|[,，]|$)|(?:全页|整页)理一下|重新(?:排列|布局|排版)|整理(?:一下)?(?:页面|布局|画布)/.test(input)) return layout(ctx, page, input)
  const selected = page.blocks.filter(item => ctx.selectedIds?.includes(item.id))
  const recent = page.blocks.filter(item => ctx.recentIds?.includes(item.id))
  if (selected.length !== (ctx.selectedIds?.length ?? 0)) return canvasResult(ctx, 'error', '选区已失效，请重新选择。')
  const correction = /^(?:不[，,对]|弄错|改错|不是)/.test(input) && isPosition.test(input)
  const title = input.match(/(?:标题(?:给我)?(?:改(?:成|为)|换(?:成|为)|设为|叫|写成)|改名(?:为|叫|成)|重命名为)\s*[「“"']?([^」”"'\n，,。]+)[」”"']?/)
  const scope = (title ? input.replace(title[0], '') : input)
    .replace(/[,，](?:其他|其余|别的|数字|数据|下表|表格|明细表?|总计)(?:都)?(?:不变|别动|不动|保留|保持原样)/g, '')
  const restore = /恢复|还原|撤销/.test(scope) && /颜色|色|高亮/.test(scope)
  const horizontal = /横(?:过来|向|版|着|过|放)|水平/.test(scope)
  const vertical = /竖(?:起来|过来|向|版|着|放)|纵向|垂直/.test(scope)
  const order = /从(?:高到低|大到小)|降序|由高到低|倒序|按.+排名/.test(scope) ? 'desc'
    : /从(?:低到高|小到大)|升序|由低到高|正序/.test(scope) ? 'asc' : undefined
  const rank = scope.match(/(?:最高(?:的)?|最大(?:的)?|前|[Tt][Oo][Pp]\s*)([一二三四五六七八九十两\d]+)(?:根|个|名|条|位)?/)
  const color = scope.match(/#[0-9a-fA-F]{6}|[红蓝绿黄橙紫黑白](?=色|$|，|,|其他|其余)/)?.[0]
  const remove = /删除|删掉|移除|去掉/.test(scope) && !/联动(?!源)|筛选/.test(scope)
  const add = /(?:新增|添加|加上|补(?:一张|个)?|加(?:个|一张|一个)?)(?:[^，,]{0,8})(?:表格?|明细|图)/.test(scope)
  const change = /换(?:成|为)|改(?:成|为)|切换到|变成|换个|替换为|用.+图(?:表达|展示)/.test(scope)
  const graph = [...scope.matchAll(/(折线|线|面积|柱状|柱|条形|饼|环形)图/g)].at(-1)
  const detail = /明细|批次表|表格|数据表|的表|下表/.test(scope)
  const link = /联动|(?:点击?|选中?).{0,20}(?:筛|看|过滤)/.test(scope) && !remove
  const explain = /为什么|怎么(?:算|来|得到)|哪里来|从哪|计算依据|查看依据|核数|哪.+最差|按.+看$/.test(scope) && !link
  const resize = scope.match(/(拉宽|拉高|加宽|增高|缩短|宽度?|高度?)(?:改为|改成|设为|增加|到|加)?\s*(\d+)/)
  if (!resize && /拉宽|拉高|加宽|增高|缩短/.test(scope)) return unknown()
  const bind = /(?:更换|切换|绑定|改用|换用).{0,12}数据集|数据集(?:切换|换|改)/.test(scope)
  const metric = scope.match(/(?:指标|口径)(?:切换到|换成|改为|改成|换为|用)\s*[「“"']?([^」”"'，,。]+)/)?.[1]
  const targetType = graph ? charts[graph[1]] : detail ? 'ui.table' : undefined
  const componentId = (change || add) && !bind ? targetType : undefined
  if (/^怎么|如何|能否|可以.+吗|如果|要不要|是否/.test(input) && !explain) return review(ctx, page)
  if (explain && /哪.+最差/.test(scope) && !/率|件数/.test(scope)) {
    const main = selected.find(chart) ?? recent.find(chart) ?? page.blocks.find(chart)
    if (main) {
      const snapshot = queryBlock(ctx.doc, main).snapshot
      if (snapshot.status === 'sample') return evidence(ctx, main, scope)
      const metric = snapshot.transforms.find(step => step.op === 'ratioOfSums')
      const focus = ctx.focus?.blockId === main.id && ctx.focus.datasetId === snapshot.datasetId && ctx.focus.version === snapshot.version
        ? ctx.focus.metric : page.draftContext?.confirmedFocus
      if (metric && [metric.as, metric.numerator].includes(focus ?? '')) {
        return evidence(ctx, main, `按${focus}看`)
      }
      if (metric) return { ...canvasResult(ctx, 'ask', '按哪项指标比较？'), options: [metric.as, metric.numerator]
        .map(key => ({ label: key, text: `按${key}看`, targetIds: [main.id] })) }
    }
  }
  const selectionOnly = /(?:改|选|看|就是|只动).*(?:那张|那幅|这张|那一个|的图)$/.test(scope)
  const chartOnly = (link || explain || add || order || correction || selectionOnly || rank || horizontal || vertical || metric || change && graph)
    && !(detail && !link && !add && !change && !explain)
  let candidates = page.blocks.filter(item => chartOnly ? chart(item) : detail && !componentId ? table(item) : true)
  if (explain) {
    const explicitlyNamed = page.blocks.filter(block => block.title && scope.includes(block.title))
    if (explicitlyNamed.length) candidates = explicitlyNamed
    else if (/总计|总体|合计/.test(scope)) candidates = page.blocks.filter(item => item.componentId === 'ui.metric-card')
    else if (selected.length === 1 && !/哪.+最差/.test(scope) && !isPosition.test(scope)) candidates = selected
  }
  if ((horizontal || vertical || rank) && !componentId) candidates = candidates.filter(item => item.componentId === 'chart.bar')
  const named = candidates.filter(block => block.title && scope.includes(block.title))
  if (named.length && !order && !add) candidates = named
  if (remove && /联动源/.test(scope)) candidates = candidates.filter(item => ctx.doc.interactions.some(rule => rule.source === item.id))
  if (restore && !selected.length) {
    const marked = candidates.filter(block => block.props.highlightTop)
    if (marked.length) candidates = marked
  }
  if (isPosition.test(scope)) candidates = position(page, candidates, scope)
  const chosen = candidates.filter(block => selected.includes(block))
  const prior = candidates.filter(block => recent.includes(block))
  if (correction && !commands.test(scope) && candidates.length === 1) {
    return canvasResult(ctx, 'correct', '将上一轮修改移到指定卡片。', ids(candidates))
  }
  if (!selectionOnly && !correction && isPrior.test(scope) && selected.length && prior.length && prior.some(item => !selected.includes(item))) {
    return ask(ctx, page, input, [...new Set([...chosen, ...prior])])
  }
  if (chosen.length) candidates = chosen
  else if (prior.length && (!named.length || isPrior.test(scope))) candidates = prior
  if (!title && !restore && !horizontal && !vertical && !order && !rank && !color && !remove && !componentId && !link && !explain
    && !selectionOnly && !resize && !bind && !metric) {
    if (/只改标题|改一下标题/.test(input)) return canvasResult(ctx, 'ask', '请告诉我新的标题。')
    return unknown()
  }
  if (candidates.length === 0) return canvasResult(ctx, 'error', '本页没有兼容的目标，请确认卡片和字段。')
  if (candidates.length > 1 && (!chosen.length || explain || link || add || selectionOnly)) return ask(ctx, page, input, candidates)
  if (!chosen.length && selected.length && !selectionOnly && !explain) return ask(ctx, page, input, candidates)
  if (selectionOnly && !commands.test(scope)) return canvasResult(ctx, 'select', '已选中目标卡片。', ids(candidates))
  if (restore) return canvasResult(ctx, 'restoreColor', '恢复之前的颜色，保留其他修改。', ids(candidates))
  if (explain) return evidence(ctx, candidates[0], scope)
  const actions: CanvasAction[] = []
  for (const block of candidates) {
    const id = block.id
    if (title) actions.push({ type: 'title', id, title: title[1] })
    if (remove) actions.push({ type: 'remove', id })
    if (metric) {
      const catalog = queryBlock(ctx.doc, block).snapshot.metrics
      const metricId = catalog.find(item => item.label === metric)?.metricId ?? metric
      actions.push({ type: 'metric', id, metricId })
    }
    if (bind) {
      const source = ctx.doc.dataSources.filter(item => scope.includes(item.name))
      if (source.length !== 1) return canvasResult(ctx, 'ask', '请指定要使用的数据集。')
      actions.push({ type: 'bind', id, sourceId: source[0].id })
    }
    if (componentId && !add && componentId !== block.componentId) actions.push({ type: 'switch', id, componentId })
    if (!add && componentId === 'chart.line' && graph?.[1] === '面积') actions.push({ type: 'prop', id, key: 'area', value: true })
    if (!add && componentId === 'chart.pie') actions.push({ type: 'prop', id, key: 'mode', value: graph?.[1] === '环形' ? 'donut' : 'pie' })
    if (!add && (horizontal || vertical || componentId && graph?.[1] === '条形')) actions.push({ type: 'direction', id, direction: vertical ? 'vertical' : 'horizontal' })
    if (order) {
      const field = scope.match(/按([^，,]{1,30}?)(?:从高到低|从低到高|降序|升序|排名|从大到小|从小到大)/)?.[1]
      actions.push({ type: 'sort', id, order, ...(field && { field }) })
    }
    if (rank && (color || /高亮|突出/.test(scope))) {
      actions.push({ type: 'highlight', id, count: numberOf(rank[1]), color: color ? colors[color] ?? color : colors.红 })
    } else if (color && /改|换|标|设|变|用/.test(scope)) {
      actions.push({ type: 'style', id, key: 'accent', value: colors[color] ?? color })
      if (block.componentId === 'chart.bar') actions.push({ type: 'prop', id, key: 'colorMode', value: 'accent' })
    }
    if (resize) {
      const key = resize[1].includes('宽') ? 'width' : 'height'
      const size = sceneRects(page).find(item => item.id === id)![key]
      const delta = Number(resize[2])
      const value = /拉宽|拉高|加宽|增高|增加/.test(resize[0]) && !/到/.test(resize[0]) ? size + delta : resize[1] === '缩短' ? size - delta : delta
      actions.push({ type: 'resize', id, [key]: value })
    }
    if (add || link) {
      const same = page.blocks.filter(item => table(item) && item.binding.sourceId === block.binding.sourceId && !item.binding.pending)
      const tables = same.length ? same : page.blocks.filter(table)
      const scoped = tables.filter(item => selected.includes(item))
      const targets = scoped.length ? scoped : position(page, tables, scope.split(/筛|看|过滤/).at(-1) ?? '')
      if (targets.length > 1 && link) {
        return { ...canvasResult(ctx, 'ask', '请选择要联动的明细表。'), options: targets.map(item =>
          ({ label: item.title || item.id, text: input, targetIds: [id, item.id] })) }
      }
      const target = targets[0]
      if (add && (componentId !== 'ui.table' || !same.length)) {
        if (!componentId) return unknown()
        actions.push({ type: 'add', id, componentId })
        if (graph?.[1] === '条形' || horizontal || vertical) {
          actions.push({ type: 'direction', id: '@added', direction: vertical ? 'vertical' : 'horizontal' })
        }
        if (graph?.[1] === '面积') actions.push({ type: 'prop', id: '@added', key: 'area', value: true })
        if (graph?.[1] === '饼') actions.push({ type: 'prop', id: '@added', key: 'mode', value: 'pie' })
      } else if (add && !link) return canvasResult(ctx, 'review', '已有同源明细表，可直接点图筛选明细。')
      if (link) {
        if (!target && !add) return { ...canvasResult(ctx, 'ask', '本页没有明细表，是否添加并联动？'),
          options: [{ label: '补明细并联动', text: '补明细并联动', targetIds: [id] }] }
        const targetId = add && !same.length ? '@added' : target!.id
        const snapshot = queryBlock(ctx.doc, block).snapshot
        const header = scope.split(/筛|看|过滤/)[0]
        const field = snapshot.fields.find(item => header.includes(item.label) && item.label.length > 1)?.fieldId
        actions.push({ type: /解除|清除|取消|删除|移除/.test(scope) ? 'unlink' : 'link', id, targetId, ...(field && { field }) })
      }
    }
  }
  if (!actions.length) return unknown()
  const expanded = new Set(ctx.selectedIds)
  for (const action of actions) {
    if (action.type === 'link' || action.type === 'unlink') { expanded.add(action.id); expanded.add(action.targetId) }
    if (action.type === 'remove') {
      expanded.add(action.id)
      for (const rule of ctx.doc.interactions) if (rule.source === action.id || rule.target === action.id) {
        expanded.add(rule.source)
        expanded.add(rule.target)
      }
    }
  }
  return executeCanvasActions(actions, { ...ctx, selectedIds: [...expanded] })
}

/** Resolve this utterance against a single page of the captured working copy. */
export function runCanvasCommand(text: string, context: CanvasContext): CanvasResult {
  try {
    return resolveCommand(text, context)
  } catch (error) {
    return canvasResult(context, 'error', error instanceof Error ? error.message : '本次请求无法执行，原稿已保留。')
  }
}
