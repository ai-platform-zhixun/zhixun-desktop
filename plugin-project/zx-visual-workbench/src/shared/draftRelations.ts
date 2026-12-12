import type { DraftExample } from './types'

const directed = new Set(['process.flow-chart', 'process.dependency-graph', 'chart.graph'])
const hierarchy = new Set(['process.org-tree', 'chart.tree'])
const cell = (row: DraftExample['rows'][number], key: string | undefined) => String(key ? row[key] ?? '' : '').trim()

export function isDraftRelation(componentId: string): boolean {
  return directed.has(componentId) || hierarchy.has(componentId)
}

/** Match the renderer's node and edge rows, accepting equivalent flat adjacency data. */
export function normalizeDraftRelation(example: DraftExample, componentId: string): DraftExample | undefined {
  if (!isDraftRelation(componentId)) return example
  const { rows, mapping } = example
  const nodeKey = mapping.node
  if (!nodeKey) return undefined
  if (hierarchy.has(componentId)) {
    const ids = new Set(rows.map(row => cell(row, nodeKey)).filter(Boolean))
    const parents = rows.map(row => [cell(row, nodeKey), cell(row, mapping.relation)] as const).filter(([, parent]) => parent)
    return ids.size >= 2 && parents.length && parents.every(([id, parent]) => id !== parent && ids.has(id) && ids.has(parent))
      ? example : undefined
  }
  const sourceKey = componentId === 'chart.graph' ? mapping.source : nodeKey
  const targetKey = componentId === 'chart.graph' ? mapping.target : mapping.relation
  if (!sourceKey || !targetKey || sourceKey === targetKey) return undefined
  const nodes = new Map<string, DraftExample['rows'][number]>()
  const links = new Map<string, DraftExample['rows'][number]>()
  for (const row of rows) {
    const tag = cell(row, 'type').toLowerCase()
    const edge = tag === 'link' || tag === 'edge'
    // An explicit link may have its own id, distinct from both endpoint ids.
    const source = edge && sourceKey === nodeKey && cell(row, 'source') || cell(row, sourceKey) || cell(row, 'source')
    const target = cell(row, targetKey) || cell(row, 'target')
    const id = cell(row, nodeKey)
    if (!edge && id && !nodes.has(id)) nodes.set(id, { ...row, type: 'node' })
    if (tag !== 'node' && source && target && source !== target) {
      links.set(JSON.stringify([source, target]), { ...row, [sourceKey]: source, [targetKey]: target, type: 'link' })
    }
  }
  if (nodes.size < 2 || links.size < 1 || nodes.size + links.size > 36) return undefined
  if ([...links.values()].some(row => !nodes.has(cell(row, sourceKey)) || !nodes.has(cell(row, targetKey)))) return undefined
  return { rows: [...nodes.values(), ...links.values()], mapping }
}

const names = (value: string) => value.split(/[,，、]|以及|和|及/u).map(name => name.trim()).filter(Boolean)

function quotedStepLinks(brief: string): DraftExample | undefined {
  const quoted = brief.match(/(?:节点|步骤|环节)(?:叫|为|是|包括|包含)[：:\s]*((?:[「“][^」”\n]{2,24}[」”][、，,\s]*){2,12})/u)
  if (!quoted || quoted.index === undefined) return undefined
  const steps = [...new Set(Array.from(quoted[1].matchAll(/[「“]([^」”]+)[」”]/gu), match => match[1].trim()))]
  const ids = new Map(steps.map((step, index) => [step, `step-${index + 1}`]))
  const resolve = (phrase: string) => {
    const text = phrase.trim().replace(/^[「“]|[」”]$/gu, '')
    if (ids.has(text)) return ids.get(text)
    const matches = steps.filter(step => step.includes(text))
    return text.length >= 2 && matches.length === 1 ? ids.get(matches[0]) : undefined
  }
  const edges = brief.slice(quoted.index + quoted[0].length).split(/[，,。；;\n]/u).flatMap(clause => {
    const pair = clause.trim().match(/^([^，,。]{2,24}?)(?:完成)?(?:之后|后|才)(?:再|才|进入|进行)?([^，,。]{2,24})$/u)
    if (!pair) return []
    const from = resolve(pair[1])
    const to = resolve(pair[2])
    return from && to && from !== to ? [{ type: 'link', id: from, next: to }] : []
  })
  if (!edges.length || new Set(edges.flatMap(edge => [edge.id, edge.next])).size !== ids.size) return undefined
  return { rows: [...Array.from(ids, ([label, id]) => ({ type: 'node', id, label })), ...edges],
    mapping: { node: 'id', label: 'label', relation: 'next' } }
}

/** Use named steps or reporting lines verbatim when their relationships are explicit. */
export function namedDraftRelation(brief: string, componentId: string): DraftExample | undefined {
  if (hierarchy.has(componentId)) {
    const match = brief.match(/(?:给|为)([^，,。；;\n]{2,20}?)(?:画|做|生成|制作)(?:一张|一个|一份)?组织架构图[，,]\s*(?:包含|包括|下设|下辖)([^。；;\n]+)[。]?$/u)
    if (!match) return undefined
    const children = names(match[2])
    if (children.length < 2 || children.length > 12 || children.some(child => child.length > 24)) return undefined
    return { rows: [{ id: 'root', label: match[1], parent: '' },
      ...children.map((label, index) => ({ id: `team-${index + 1}`, label, parent: 'root' }))],
    mapping: { node: 'id', label: 'label', relation: 'parent' } }
  }
  if (!directed.has(componentId) || componentId === 'chart.graph') return undefined
  const chain = brief.match(/(?:^|[，,。]\s*)先(?:完成)?([^，,。；;\n]{2,24}?)[，,]?\s*(?:然后|接着|再)([^，,。；;\n]{2,24}?)[，,]?\s*最后([^，,。；;\n]{2,24})[。]?$/u)
  const ordered = brief.match(/(?:流程图(?:展示|画出|表达)|流程图[，,]\s*(?:展示|画出))([^。；;\n]+?)的(?:先后顺序|流转顺序)[。]?$/u)
  const steps = chain ? chain.slice(1).map(step => step.trim()) : ordered ? names(ordered[1]) : []
  if (steps.length < 2) return quotedStepLinks(brief)
  if (steps.length > 12 || steps.some(step => step.length < 2 || step.length > 24)) return undefined
  return { rows: steps.map((label, index) => ({ id: `step-${index + 1}`, label,
    next: index + 1 < steps.length ? `step-${index + 2}` : '' })), mapping: { node: 'id', label: 'label', relation: 'next' } }
}

export function namedDraftRelationComponent(brief: string): string | undefined {
  if (/(?:同时|另外|此外|附带|再加|还要|(?:图|图表)(?:以及|和|与)[^，,。]{0,18}(?:图|表|卡片|文字))/u.test(brief)) return undefined
  const componentId = /(?:任务|项目)依赖(?:关系)?图/u.test(brief) ? 'process.dependency-graph'
    : /组织架构图/u.test(brief) ? 'process.org-tree'
      : /流程图/u.test(brief) ? 'process.flow-chart' : undefined
  return componentId && namedDraftRelation(brief, componentId) ? componentId : undefined
}
