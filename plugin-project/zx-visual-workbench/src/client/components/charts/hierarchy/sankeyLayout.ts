/**
 * Deterministic sankey placement for `chart.sankey`: flow aggregation, BFS
 * level assignment, barycenter column ordering, and ribbon offset stacking.
 * Pure functions only — reproducible and directly testable from the node runner.
 */

import { LAYOUT_VIEW } from './layout'

// ---------------------------------------------------------------------------
// Sankey flows
// ---------------------------------------------------------------------------

export interface SankeyLinkInput {
  source: string
  target: string
  value: number
}

export interface SankeyNodeLayout {
  id: string
  label: string
  /** Node value: outgoing total, falling back to the incoming total for sinks. */
  value: number
  level: number
  inValue: number
  outValue: number
  x: number
  y: number
  w: number
  h: number
}

export interface SankeyFlowLayout {
  source: string
  target: string
  value: number
  /** Ribbon thickness in layout units. */
  width: number
  /** Ribbon centerline endpoints: right edge of the source node to left edge of the target node. */
  x1: number
  y1: number
  x2: number
  y2: number
}

export interface SankeyLayout {
  nodes: SankeyNodeLayout[]
  flows: SankeyFlowLayout[]
  levelCount: number
  /** Sum of the outgoing values of the level-0 nodes. */
  total: number
}

/**
 * Builds a sankey layout: duplicate flows aggregate, nodes without incoming
 * flows start at level 0 and BFS assigns the remaining levels, two deterministic
 * barycenter sweeps order each column, and node heights scale so the tallest
 * column fits the canvas. Ribbons carry one offset slot per flow on each node.
 *
 * @param links source/target/value rows in first-seen order
 * @param options level count to display and node bar width, both in layout units
 * @returns node and ribbon geometry; nodes beyond the level cap are dropped
 */
export function layoutSankey(links: SankeyLinkInput[], options: { levels: number; nodeWidth?: number }): SankeyLayout {
  const maxLevels = Math.max(2, Math.trunc(options.levels))
  const nodeWidth = Math.max(4, options.nodeWidth ?? 16)
  const flowMap = new Map<string, SankeyLinkInput>()
  const order: string[] = []
  const seen = new Set<string>()
  const touch = (id: string): void => {
    if (id !== '' && !seen.has(id)) {
      seen.add(id)
      order.push(id)
    }
  }
  for (const link of links) {
    if (link.source === '' || link.target === '' || link.source === link.target) continue
    const value = Number.isFinite(link.value) ? Math.max(0, link.value) : 0
    if (value <= 0) continue
    touch(link.source)
    touch(link.target)
    const key = `${link.source}\u0000${link.target}`
    const flow = flowMap.get(key)
    if (flow === undefined) flowMap.set(key, { source: link.source, target: link.target, value })
    else flow.value += value
  }
  const flows = [...flowMap.values()]
  if (flows.length === 0) return { nodes: [], flows: [], levelCount: 0, total: 0 }
  const inFlows = new Map<string, SankeyLinkInput[]>()
  const outFlows = new Map<string, SankeyLinkInput[]>()
  for (const flow of flows) {
    const into = inFlows.get(flow.target)
    if (into === undefined) inFlows.set(flow.target, [flow])
    else into.push(flow)
    const out = outFlows.get(flow.source)
    if (out === undefined) outFlows.set(flow.source, [flow])
    else out.push(flow)
  }
  const level = new Map<string, number>()
  const assignLevels = (seeds: string[]): void => {
    // A disconnected cycle has no root. Anchor one node before walking it so
    // a back edge cannot leave the first column empty.
    const queue: string[] = []
    for (const seed of seeds) {
      if (level.has(seed)) continue
      level.set(seed, 0)
      queue.push(seed)
    }
    let head = 0
    while (head < queue.length) {
      const id = queue[head]
      head += 1
      for (const flow of outFlows.get(id) ?? []) {
        if (!level.has(flow.target)) {
          level.set(flow.target, (level.get(id) ?? 0) + 1)
          queue.push(flow.target)
        }
      }
    }
  }
  assignLevels(order.filter(id => (inFlows.get(id) ?? []).length === 0))
  for (const id of order) if (!level.has(id)) assignLevels([id])
  const visible = order.filter(id => (level.get(id) ?? 0) < maxLevels)
  const visibleSet = new Set(visible)
  const visibleFlows = flows.filter(flow => visibleSet.has(flow.source) && visibleSet.has(flow.target))
  const columns: string[][] = []
  for (const id of visible) {
    const lv = level.get(id) ?? 0
    const column = columns[lv]
    if (column === undefined) columns[lv] = [id]
    else column.push(id)
  }
  const inSum = new Map<string, number>()
  const outSum = new Map<string, number>()
  for (const flow of visibleFlows) {
    outSum.set(flow.source, (outSum.get(flow.source) ?? 0) + flow.value)
    inSum.set(flow.target, (inSum.get(flow.target) ?? 0) + flow.value)
  }
  const valueOf = (id: string): number => {
    const out = outSum.get(id) ?? 0
    return out > 0 ? out : (inSum.get(id) ?? 0)
  }
  const position = new Map<string, number>()
  const reindex = (): void => {
    for (const column of columns) column.forEach((id, i) => position.set(id, i))
  }
  reindex()
  const barycenter = (id: string, side: 'in' | 'out'): number => {
    const list = (side === 'in' ? inFlows.get(id) : outFlows.get(id)) ?? []
    const keys = list
      .map(flow => (side === 'in' ? flow.source : flow.target))
      .filter(other => position.has(other))
      .map(other => position.get(other) ?? 0)
    return keys.length === 0 ? Number.NaN : keys.reduce((acc, key) => acc + key, 0) / keys.length
  }
  const sortColumn = (column: string[], side: 'in' | 'out'): void => {
    column.sort((a, b) => {
      const ba = barycenter(a, side)
      const bb = barycenter(b, side)
      const na = Number.isNaN(ba) ? (position.get(a) ?? 0) : ba
      const nb = Number.isNaN(bb) ? (position.get(b) ?? 0) : bb
      return na - nb || (position.get(a) ?? 0) - (position.get(b) ?? 0)
    })
  }
  for (let pass = 0; pass < 2; pass += 1) {
    for (let lv = 1; lv < columns.length; lv += 1) sortColumn(columns[lv] ?? [], 'in')
    reindex()
    for (let lv = columns.length - 2; lv >= 0; lv -= 1) sortColumn(columns[lv] ?? [], 'out')
    reindex()
  }
  const gap = 16
  const marginY = 40
  const freeY = LAYOUT_VIEW.height - 2 * marginY
  let scale = Number.POSITIVE_INFINITY
  for (const column of columns) {
    const total = column.reduce((acc, id) => acc + valueOf(id), 0)
    const available = freeY - gap * Math.max(0, column.length - 1)
    if (total > 0 && available > 0) scale = Math.min(scale, available / total)
  }
  if (!Number.isFinite(scale) || scale <= 0) scale = 0.1
  const levelCount = columns.length
  const colStep = levelCount > 1 ? (LAYOUT_VIEW.width - 2 * 70 - nodeWidth) / (levelCount - 1) : 0
  const nodes: SankeyNodeLayout[] = []
  const byId = new Map<string, SankeyNodeLayout>()
  columns.forEach((column, lv) => {
    const used = column.reduce((acc, id) => acc + valueOf(id) * scale, 0) + gap * Math.max(0, column.length - 1)
    let cursor = marginY + Math.max(0, (freeY - used) / 2)
    for (const id of column) {
      const value = valueOf(id)
      const h = Math.max(2, value * scale)
      const node: SankeyNodeLayout = {
        id,
        label: id,
        value,
        level: lv,
        inValue: inSum.get(id) ?? 0,
        outValue: outSum.get(id) ?? 0,
        x: 70 + lv * colStep,
        y: cursor,
        w: nodeWidth,
        h,
      }
      cursor += h + gap
      nodes.push(node)
      byId.set(id, node)
    }
  })
  const total = nodes.filter(node => node.level === 0).reduce((acc, node) => acc + node.outValue, 0)
  const pairKey = (flow: SankeyLinkInput): string => `${flow.source}\u0000${flow.target}`
  const flowLayouts: SankeyFlowLayout[] = []
  const byPair = new Map<string, SankeyFlowLayout>()
  for (const flow of visibleFlows) {
    const source = byId.get(flow.source)
    const target = byId.get(flow.target)
    if (source === undefined || target === undefined) continue
    const entry: SankeyFlowLayout = {
      source: flow.source,
      target: flow.target,
      value: flow.value,
      width: Math.max(1, flow.value * scale),
      x1: source.x + nodeWidth,
      y1: source.y,
      x2: target.x,
      y2: target.y,
    }
    byPair.set(pairKey(flow), entry)
    flowLayouts.push(entry)
  }
  const sortedOut = new Map<string, SankeyLinkInput[]>()
  const sortedIn = new Map<string, SankeyLinkInput[]>()
  for (const flow of visibleFlows) {
    const out = sortedOut.get(flow.source)
    if (out === undefined) sortedOut.set(flow.source, [flow])
    else out.push(flow)
    const into = sortedIn.get(flow.target)
    if (into === undefined) sortedIn.set(flow.target, [flow])
    else into.push(flow)
  }
  // One offset slot per flow, ordered by the far endpoint so ribbons fan out
  // without crossing at the node edge. Sinks with more incoming than outgoing
  // compress the slots into the node height while keeping ribbon widths.
  const stack = (grouped: Map<string, SankeyLinkInput[]>, side: 'out' | 'in'): void => {
    for (const [id, list] of grouped) {
      const node = byId.get(id)
      if (node === undefined) continue
      list.sort((a, b) => {
        const otherA = byId.get(side === 'out' ? a.target : a.source)?.y ?? 0
        const otherB = byId.get(side === 'out' ? b.target : b.source)?.y ?? 0
        return otherA - otherB || pairKey(a).localeCompare(pairKey(b))
      })
      const ribbonTotal = list.reduce((acc, flow) => acc + flow.value * scale, 0)
      const squeeze = ribbonTotal > node.h && ribbonTotal > 0 ? node.h / ribbonTotal : 1
      let cursor = node.y
      for (const flow of list) {
        const entry = byPair.get(pairKey(flow))
        if (entry === undefined) continue
        const slot = entry.width * squeeze
        const mid = cursor + slot / 2
        if (side === 'out') entry.y1 = mid
        else entry.y2 = mid
        cursor += slot
      }
    }
  }
  stack(sortedOut, 'out')
  stack(sortedIn, 'in')
  return { nodes, flows: flowLayouts, levelCount, total }
}
