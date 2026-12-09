/**
 * Pure, deterministic layout helpers shared by the process/relation
 * components: org tree placement, layered DAG placement, seeded force and
 * radial graph placement, plus row-reading and time-scale helpers.
 *
 * No DOM access and no unseeded randomness: jittered layouts use
 * `seededRandom` from the registry toolkit, so the node test runner can call
 * these helpers directly and always get the same coordinates.
 */

import { seededRandom, textWidth, truncateToWidth } from '../../../registry/toolkit'

export interface Point {
  x: number
  y: number
}

// ---------------------------------------------------------------------------
// Row and config readers
// ---------------------------------------------------------------------------

/** Reads the first non-empty value across candidate column names. */
export function pickField(row: Record<string, unknown>, candidates: Array<string | undefined>): string {
  for (const key of candidates) {
    if (key === undefined || key === '') continue
    const value = row[key]
    if (value !== undefined && value !== null && String(value) !== '') return String(value)
  }
  return ''
}

/** Reads the first finite number across candidate column names, else `fallback`. */
export function pickNumber(row: Record<string, unknown>, candidates: Array<string | undefined>, fallback = 0): number {
  for (const key of candidates) {
    if (key === undefined || key === '') continue
    const value = Number(row[key])
    if (Number.isFinite(value)) return value
  }
  return fallback
}

/** Config reader: returns `value` when it is a non-empty string, else `fallback`. */
export function optString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value !== '' ? value : fallback
}

/** Config reader: returns `value` when it is a finite number, else `fallback`. */
export function optNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

/** Config reader: strict boolean read with a default. */
export function optBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

export type RowKind = 'node' | 'link'

/**
 * Classifies heterogeneous rows: an explicit `type` of `link`/`edge` marks
 * relation rows; otherwise a row carrying only a target column is a link.
 */
export function rowKind(row: Record<string, unknown>): RowKind {
  const tag = String(row['type'] ?? '').trim().toLowerCase()
  if (tag === 'link' || tag === 'edge') return 'link'
  if (tag === 'node') return 'node'
  return row['target'] !== undefined && row['source'] === undefined ? 'link' : 'node'
}

// ---------------------------------------------------------------------------
// Tidy tree placement (org tree)
// ---------------------------------------------------------------------------

export interface TreeInput {
  id: string
  parent: string
  label: string
  value: number
}

export interface TreeNode {
  id: string
  label: string
  value: number
  /** Own value plus every descendant value. */
  total: number
  depth: number
  parentId: string | null
  children: TreeNode[]
}

export interface TreeForest {
  roots: TreeNode[]
  byId: Map<string, TreeNode>
  maxDepth: number
  total: number
}

/**
 * Builds a parent-linked forest from flat rows.
 *
 * Duplicate ids merge their values; the first non-empty parent wins. Missing,
 * unknown, or self parents make a root. A cycle never recurs forever: an
 * unvisited node is promoted to a root, so every row renders exactly once.
 *
 * @param rows hierarchy rows in first-seen order
 * @returns roots, an id index, and the deepest level present
 */
export function buildTree(rows: TreeInput[]): TreeForest {
  interface Draft {
    id: string
    label: string
    value: number
    parent: string
    children: Draft[]
  }
  const drafts = new Map<string, Draft>()
  const order: Draft[] = []
  for (const row of rows) {
    if (row.id === '') continue
    let draft = drafts.get(row.id)
    if (draft === undefined) {
      draft = { id: row.id, label: row.label === '' ? row.id : row.label, value: 0, parent: row.parent, children: [] }
      drafts.set(row.id, draft)
      order.push(draft)
    }
    draft.value += Number.isFinite(row.value) ? row.value : 0
    if (draft.parent === '') draft.parent = row.parent
  }
  const rootDrafts: Draft[] = []
  for (const draft of order) {
    const parent = draft.parent !== '' && draft.parent !== draft.id ? drafts.get(draft.parent) : undefined
    if (parent === undefined) rootDrafts.push(draft)
    else parent.children.push(draft)
  }
  const visited = new Set<Draft>()
  let maxDepth = 0
  const convert = (draft: Draft, depth: number, parentId: string | null): TreeNode => {
    visited.add(draft)
    const node: TreeNode = { id: draft.id, label: draft.label, value: draft.value, total: 0, depth, parentId, children: [] }
    for (const child of draft.children) {
      if (!visited.has(child)) node.children.push(convert(child, depth + 1, draft.id))
    }
    node.total = node.value + node.children.reduce((acc, child) => acc + child.total, 0)
    maxDepth = Math.max(maxDepth, depth)
    return node
  }
  const roots: TreeNode[] = []
  for (const draft of rootDrafts) {
    if (!visited.has(draft)) roots.push(convert(draft, 0, null))
  }
  for (const draft of order) {
    if (!visited.has(draft)) roots.push(convert(draft, 0, null))
  }
  const byId = new Map<string, TreeNode>()
  const index = (node: TreeNode): void => {
    byId.set(node.id, node)
    for (const child of node.children) index(child)
  }
  for (const root of roots) index(root)
  return { roots, byId, maxDepth, total: roots.reduce((acc, root) => acc + root.total, 0) }
}

/**
 * Collects ids whose children are hidden at `depth` or deeper. Used to seed
 * the render-side collapse state from the `collapseDepth` config.
 *
 * @param forest tree to inspect
 * @param depth first level that starts collapsed
 * @returns ids of nodes that start with their subtree hidden
 */
export function collapsedByDepth(forest: TreeForest, depth: number): Set<string> {
  const limit = Math.max(0, Math.trunc(depth))
  const out = new Set<string>()
  const walk = (node: TreeNode, level: number): void => {
    if (node.children.length > 0 && level >= limit) {
      out.add(node.id)
      return
    }
    for (const child of node.children) walk(child, level + 1)
  }
  for (const root of forest.roots) walk(root, 0)
  return out
}

export interface TreeSlot {
  id: string
  label: string
  value: number
  total: number
  depth: number
  parentId: string | null
  childIds: string[]
  /** True when children exist but are hidden by the collapse state. */
  collapsed: boolean
  /** Depth axis coordinate in level units. */
  depthPos: number
  /** Cross axis coordinate in leaf-slot units. */
  slotPos: number
}

export interface TreePlacement {
  nodes: TreeSlot[]
  leafCount: number
  depthCount: number
}

/**
 * Places a forest as a tidy tree: leaves take consecutive cross-axis slots in
 * traversal order and each expanded parent centers over its children. A node
 * in `collapsed` keeps one slot and hides its subtree.
 *
 * @param forest tree to place
 * @param collapsed ids whose subtrees are hidden
 * @returns flat placement plus slot and level counts
 */
export function layoutTree(forest: TreeForest, collapsed: Set<string>): TreePlacement {
  const nodes: TreeSlot[] = []
  let slot = 0
  const place = (node: TreeNode, depth: number, parentId: string | null): number => {
    const childIds = node.children.map(child => child.id)
    const hidden = node.children.length > 0 && collapsed.has(node.id)
    let slotPos: number
    if (hidden || node.children.length === 0) {
      slotPos = slot
      slot += 1
    } else {
      const placed = node.children.map(child => place(child, depth + 1, node.id))
      slotPos = (placed[0] + placed[placed.length - 1]) / 2
    }
    nodes.push({
      id: node.id,
      label: node.label,
      value: node.value,
      total: node.total,
      depth,
      parentId,
      childIds,
      collapsed: hidden,
      depthPos: depth,
      slotPos,
    })
    return slotPos
  }
  for (const root of forest.roots) place(root, 0, null)
  return {
    nodes,
    leafCount: Math.max(1, slot),
    depthCount: nodes.reduce((acc, node) => Math.max(acc, node.depthPos + 1), 1),
  }
}

// ---------------------------------------------------------------------------
// Layered DAG placement (flow chart, dependency graph, lineage)
// ---------------------------------------------------------------------------

export interface LayeredNodePlacement {
  id: string
  /** Column along the direction axis. */
  layer: number
  /** Position inside the layer in first-seen input order. */
  index: number
  /** Node count of the layer, for centering. */
  count: number
}

export interface LayeredPlacement {
  nodes: LayeredNodePlacement[]
  layers: string[][]
}

/**
 * Assigns every node a layer by longest path from a source using Kahn order,
 * then orders nodes inside a layer by first-seen input order. Links closing a
 * cycle never loop: a still-unplaced node joins the layer after its placed
 * predecessors, or layer 0 when none is placed yet.
 *
 * @param nodeIds node ids in first-seen order
 * @param links directed edges; edges to unknown or identical ids are ignored
 * @returns per-node layer/index/count plus the layer columns
 */
export function layeredLayout(nodeIds: string[], links: Array<{ source: string; target: string }>): LayeredPlacement {
  const present = new Set(nodeIds)
  const incoming = new Map<string, string[]>()
  const outgoing = new Map<string, string[]>()
  const indegree = new Map<string, number>()
  for (const id of nodeIds) {
    incoming.set(id, [])
    outgoing.set(id, [])
    indegree.set(id, 0)
  }
  for (const link of links) {
    if (!present.has(link.source) || !present.has(link.target) || link.source === link.target) continue
    const from = outgoing.get(link.source)
    const to = incoming.get(link.target)
    if (from !== undefined) from.push(link.target)
    if (to !== undefined) to.push(link.source)
    indegree.set(link.target, (indegree.get(link.target) ?? 0) + 1)
  }
  const layerOf = new Map<string, number>()
  const queue: string[] = nodeIds.filter(id => (indegree.get(id) ?? 0) === 0)
  for (let head = 0; head < queue.length; head += 1) {
    const id = queue[head]
    layerOf.set(id, layerOf.get(id) ?? 0)
    for (const next of outgoing.get(id) ?? []) {
      layerOf.set(next, Math.max(layerOf.get(next) ?? 0, (layerOf.get(id) ?? 0) + 1))
      const left = (indegree.get(next) ?? 0) - 1
      indegree.set(next, left)
      if (left === 0) queue.push(next)
    }
  }
  for (const id of nodeIds) {
    if (layerOf.has(id)) continue
    let layer = 0
    for (const prev of incoming.get(id) ?? []) layer = Math.max(layer, (layerOf.get(prev) ?? -1) + 1)
    layerOf.set(id, layer)
    for (const next of outgoing.get(id) ?? []) layerOf.set(next, Math.max(layerOf.get(next) ?? 0, layer + 1))
  }
  const layers: string[][] = []
  for (const id of nodeIds) {
    const layer = layerOf.get(id) ?? 0
    layers[layer] ??= []
    layers[layer]?.push(id)
  }
  const nodes: LayeredNodePlacement[] = []
  layers.forEach((column, layer) => {
    column.forEach((id, index) => nodes.push({ id, layer, index, count: column.length }))
  })
  return { nodes, layers: layers.map(column => column ?? []) }
}

// ---------------------------------------------------------------------------
// Seeded force and radial graph placement
// ---------------------------------------------------------------------------

export interface ForceEdge {
  source: string
  target: string
  weight: number
}

export interface ForceOptions {
  seed: number
  iterations: number
  width: number
  height: number
  /** Spring rest length between linked nodes. */
  linkDistance: number
  /** Multiplier on spring attraction; the `linkStrength` config feeds this. */
  linkStrength: number
  /** Inset from the virtual canvas edges so node markers stay inside the view. */
  margin?: number
}

/**
 * Deterministic Fruchterman-Reingold placement: seeded circle start, a fixed
 * iteration count, pairwise repulsion, weighted springs, and a temperature
 * that shrinks toward zero. The same input always yields the same coordinates.
 *
 * @param nodeIds node ids in first-seen order
 * @param edges weighted relations between known node ids
 * @param options seeded force parameters
 * @returns node id → virtual canvas coordinate
 */
export function forceLayout(nodeIds: string[], edges: ForceEdge[], options: ForceOptions): Map<string, Point> {
  const out = new Map<string, Point>()
  const n = nodeIds.length
  if (n === 0) return out
  const width = options.width > 0 ? options.width : 1000
  const height = options.height > 0 ? options.height : 620
  const cx = width / 2
  const cy = height / 2
  if (n === 1) {
    out.set(nodeIds[0], { x: cx, y: cy })
    return out
  }
  const random = seededRandom(options.seed)
  const xs: number[] = []
  const ys: number[] = []
  const ring = Math.min(width, height) * 0.36
  for (let i = 0; i < n; i += 1) {
    const angle = (2 * Math.PI * i) / n + random() * 0.3
    const radius = ring * (0.55 + random() * 0.45)
    xs.push(cx + radius * Math.cos(angle))
    ys.push(cy + radius * Math.sin(angle))
  }
  const indexById = new Map(nodeIds.map((id, index) => [id, index]))
  const springs = edges
    .map(edge => ({ a: indexById.get(edge.source), b: indexById.get(edge.target), weight: edge.weight }))
    .filter((spring): spring is { a: number; b: number; weight: number } =>
      spring.a !== undefined && spring.b !== undefined && spring.a !== spring.b)
  const k = Math.sqrt((width * height) / n)
  const iterations = Math.max(1, Math.trunc(options.iterations))
  const margin = Math.max(0, options.margin ?? 12)
  let temperature = Math.min(width, height) * 0.12
  for (let step = 0; step < iterations; step += 1) {
    const dx = new Array<number>(n).fill(0)
    const dy = new Array<number>(n).fill(0)
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        let ux = xs[i] - xs[j]
        let uy = ys[i] - ys[j]
        let dist = Math.hypot(ux, uy)
        if (dist < 0.01) {
          ux = (i - j) * 0.01 + 0.01
          uy = 0.01
          dist = Math.hypot(ux, uy)
        }
        const force = (k * k) / dist
        const fx = (ux / dist) * force
        const fy = (uy / dist) * force
        dx[i] += fx
        dy[i] += fy
        dx[j] -= fx
        dy[j] -= fy
      }
    }
    for (const spring of springs) {
      const ux = xs[spring.b] - xs[spring.a]
      const uy = ys[spring.b] - ys[spring.a]
      const dist = Math.max(0.01, Math.hypot(ux, uy))
      const rest = options.linkDistance * (0.8 + Math.min(9, spring.weight) * 0.05)
      const force = (dist - rest) * (0.22 + Math.min(9, spring.weight) * 0.05) * options.linkStrength
      const fx = (ux / dist) * force
      const fy = (uy / dist) * force
      dx[spring.a] += fx
      dy[spring.a] += fy
      dx[spring.b] -= fx
      dy[spring.b] -= fy
    }
    for (let i = 0; i < n; i += 1) {
      dx[i] += (cx - xs[i]) * 0.02
      dy[i] += (cy - ys[i]) * 0.02
      const disp = Math.hypot(dx[i], dy[i])
      const limited = Math.min(disp, temperature)
      if (disp > 1e-4) {
        xs[i] += (dx[i] / disp) * limited
        ys[i] += (dy[i] / disp) * limited
      }
      xs[i] = Math.min(width - margin, Math.max(margin, xs[i]))
      ys[i] = Math.min(height - margin, Math.max(margin, ys[i]))
    }
    temperature *= 0.955
  }
  nodeIds.forEach((id, index) => out.set(id, { x: xs[index], y: ys[index] }))
  return out
}

/**
 * Radial placement: the center node sits in the middle, every other node joins
 * the ring named by its group (first-seen group order), and ids spread evenly
 * on their ring in input order.
 *
 * @param nodeIds node ids in first-seen order
 * @param groupOf group key of a node
 * @param centerId id to place at the middle
 * @param width virtual canvas width
 * @param height virtual canvas height
 * @returns node id → virtual canvas coordinate
 */
export function radialLayout(
  nodeIds: string[],
  groupOf: (id: string) => string,
  centerId: string,
  width: number,
  height: number,
): Map<string, Point> {
  const out = new Map<string, Point>()
  const cx = width / 2
  const cy = height / 2
  const rings = new Map<string, string[]>()
  for (const id of nodeIds) {
    if (id === centerId) continue
    const key = groupOf(id)
    const bucket = rings.get(key)
    if (bucket === undefined) rings.set(key, [id])
    else bucket.push(id)
  }
  const ringKeys = [...rings.keys()]
  const maxRing = Math.max(1, ringKeys.length)
  const maxRadius = Math.min(width, height) * 0.42
  out.set(centerId, { x: cx, y: cy })
  ringKeys.forEach((key, ringIndex) => {
    const ids = rings.get(key) ?? []
    const radius = ((ringIndex + 1) / maxRing) * maxRadius
    ids.forEach((id, index) => {
      const angle = (2 * Math.PI * index) / Math.max(1, ids.length) - Math.PI / 2
      out.set(id, { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) })
    })
  })
  return out
}

// ---------------------------------------------------------------------------
// Deterministic node-box placement (relation network, collaboration graph)
// ---------------------------------------------------------------------------

/** One node box to place: label text, an optional second line, and a weight. */
export interface NodeBoxItem {
  id: string
  label: string
  group: string
  size: number
  /** Optional second text line rendered under the label. */
  sub?: string
}

/** Axis-aligned node box in render pixels; `font` is the label size it was built for. */
export interface NodeBox {
  x: number
  y: number
  w: number
  h: number
  font: number
}

export interface NodeBoxOptions {
  width: number
  height: number
  mode: 'force' | 'radial' | 'columns'
  seed: number
  iterations: number
  linkStrength: number
  /** Reserve a load-bar strip under the label inside every box. */
  bar?: boolean
  /** Minimum gap between boxes in layout pixels. */
  gap?: number
}

interface SizedBox {
  id: string
  group: string
  w: number
  h: number
  font: number
}

/** 5px text padding per side plus the 3px group color bar, per the zc-node box. */
const BOX_PAD_X = 13
const BOX_PAD_Y = 4

function sizeBoxes(items: NodeBoxItem[], font: number, bar: boolean, maxLabel: number): SizedBox[] {
  return items.map(item => {
    const label = truncateToWidth(item.label, maxLabel, font)
    const subFont = Math.max(5, font - 1)
    const sub = item.sub === undefined ? '' : truncateToWidth(item.sub, maxLabel, subFont)
    const text = Math.max(textWidth(label, font), sub === '' ? 0 : textWidth(sub, subFont))
    return {
      id: item.id,
      group: item.group,
      w: Math.max(20, Math.ceil(text) + BOX_PAD_X),
      h: Math.ceil(font + BOX_PAD_Y + (sub === '' ? 0 : subFont + 3) + (bar ? 5 : 0)),
      font,
    }
  })
}

function clampCenter(value: number, size: number, extent: number): number {
  const low = Math.min(size / 2 + 1, extent / 2)
  const high = Math.max(extent - size / 2 - 1, extent / 2)
  return Math.min(high, Math.max(low, value))
}

function centerIdOf(sized: SizedBox[], links: ForceEdge[]): string {
  const degree = new Map<string, number>()
  for (const link of links) {
    degree.set(link.source, (degree.get(link.source) ?? 0) + link.weight)
    degree.set(link.target, (degree.get(link.target) ?? 0) + link.weight)
  }
  let best = sized[0]?.id ?? ''
  let bestScore = -1
  for (const box of sized) {
    const score = degree.get(box.id) ?? 0
    if (score > bestScore) {
      bestScore = score
      best = box.id
    }
  }
  return best
}

/** True when every box is inside the canvas and no two boxes overlap. */
function cleanPacking(boxes: Map<string, NodeBox>, width: number, height: number): boolean {
  const list = [...boxes.values()]
  for (const box of list) {
    if (box.x < -1e-6 || box.y < -1e-6 || box.x + box.w > width + 1e-6 || box.y + box.h > height + 1e-6) return false
  }
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = list[i]
      const b = list[j]
      const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
      const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
      if (overlapX > 1e-6 && overlapY > 1e-6) return false
    }
  }
  return true
}

/**
 * Scaled grid pack: every box sits centered in its own cell, and the whole
 * grid scales uniformly when it does not fit. Non-overlap and containment hold
 * for any box count and canvas size.
 */
function gridBoxes(sized: SizedBox[], gap: number, width: number, height: number): Map<string, NodeBox> {
  const n = sized.length
  const maxW = Math.max(...sized.map(box => box.w))
  const maxH = Math.max(...sized.map(box => box.h))
  let cols = 1
  let scale = 1
  let score = Number.POSITIVE_INFINITY
  for (let c = 1; c <= n; c += 1) {
    const rows = Math.ceil(n / c)
    const gridW = c * (maxW + gap) - gap
    const gridH = rows * (maxH + gap) - gap
    const fit = Math.min(1, width / gridW, height / gridH)
    const aspect = Math.abs(gridW / width - gridH / height)
    const candidate = fit >= 1 ? aspect : 2 + (1 - fit) + aspect * 0.1
    if (candidate < score) {
      score = candidate
      cols = c
      scale = fit
    }
  }
  const rows = Math.ceil(n / cols)
  const cellW = (maxW + gap) * scale
  const cellH = (maxH + gap) * scale
  const ox = (width - (cols * cellW - gap * scale)) / 2
  const oy = (height - (rows * cellH - gap * scale)) / 2
  const out = new Map<string, NodeBox>()
  sized.forEach((box, i) => {
    const col = i % cols
    const row = Math.floor(i / cols)
    const w = box.w * scale
    const h = box.h * scale
    out.set(box.id, {
      x: ox + col * cellW + (cellW - gap * scale - w) / 2,
      y: oy + row * cellH + (cellH - gap * scale - h) / 2,
      w,
      h,
      font: Math.max(5, box.font * scale),
    })
  })
  return out
}

/** One column per group, stacked and centered: the bipartite/columnar look. */
function columnBoxes(sized: SizedBox[], gap: number, width: number, height: number): Map<string, NodeBox> {
  const columns: SizedBox[][] = []
  const columnIndex = new Map<string, number>()
  for (const box of sized) {
    let index = columnIndex.get(box.group)
    if (index === undefined) {
      index = columns.length
      columnIndex.set(box.group, index)
      columns.push([])
    }
    columns[index]?.push(box)
  }
  const colW = columns.map(col => Math.max(...col.map(box => box.w)))
  const colH = columns.map(col => col.reduce((acc, box) => acc + box.h, 0) + gap * Math.max(0, col.length - 1))
  const totalW = colW.reduce((acc, w) => acc + w, 0) + gap * Math.max(0, columns.length - 1)
  const totalH = Math.max(1, ...colH)
  const scale = Math.min(1, width / Math.max(1, totalW), height / totalH)
  const out = new Map<string, NodeBox>()
  let x = (width - totalW * scale) / 2
  columns.forEach((col, ci) => {
    const stackH = (colH[ci] ?? 0) * scale
    let y = (height - stackH) / 2
    for (const box of col) {
      const w = box.w * scale
      const h = box.h * scale
      out.set(box.id, {
        x: x + ((colW[ci] ?? 0) * scale - w) / 2,
        y,
        w,
        h,
        font: Math.max(5, box.font * scale),
      })
      y += h + gap * scale
    }
    x += (colW[ci] ?? 0) * scale + gap * scale
  })
  return out
}

/**
 * Seeded force or radial start (reusing `forceLayout`/`radialLayout`) followed
 * by fixed-count box separation passes, so boxes push each other apart along
 * the smaller penetration axis and stay clamped inside the canvas.
 */
function relaxBoxes(
  sized: SizedBox[],
  links: ForceEdge[],
  options: NodeBoxOptions,
  gap: number,
  width: number,
  height: number,
): Map<string, NodeBox> {
  const ids = sized.map(box => box.id)
  const index = new Map(sized.map((box, i) => [box.id, i]))
  const groupOf = (id: string): string => sized[index.get(id) ?? 0]?.group ?? ''
  const starts = options.mode === 'radial'
    ? radialLayout(ids, groupOf, centerIdOf(sized, links), width, height)
    : forceLayout(ids, links, {
      seed: options.seed,
      iterations: Math.max(1, Math.trunc(options.iterations)),
      width,
      height,
      linkDistance: Math.min(width, height) * 0.28,
      linkStrength: options.linkStrength,
      margin: 6,
    })
  const xs = sized.map(box => starts.get(box.id)?.x ?? width / 2)
  const ys = sized.map(box => starts.get(box.id)?.y ?? height / 2)
  for (let pass = 0; pass < 60; pass += 1) {
    for (let i = 0; i < sized.length; i += 1) {
      for (let j = i + 1; j < sized.length; j += 1) {
        const dx = xs[i] - xs[j]
        const dy = ys[i] - ys[j]
        const pushX = (sized[i].w + sized[j].w) / 2 + gap - Math.abs(dx)
        const pushY = (sized[i].h + sized[j].h) / 2 + gap - Math.abs(dy)
        if (pushX <= 0 || pushY <= 0) continue
        const dirX = dx > 0 || (dx === 0 && i < j) ? 1 : -1
        const dirY = dy > 0 || (dy === 0 && i < j) ? 1 : -1
        if (pushX < pushY) {
          xs[i] += (dirX * pushX) / 2
          xs[j] -= (dirX * pushX) / 2
        } else {
          ys[i] += (dirY * pushY) / 2
          ys[j] -= (dirY * pushY) / 2
        }
      }
    }
    for (let i = 0; i < sized.length; i += 1) {
      xs[i] = clampCenter(xs[i], sized[i].w, width)
      ys[i] = clampCenter(ys[i], sized[i].h, height)
    }
  }
  const out = new Map<string, NodeBox>()
  sized.forEach((box, i) => {
    out.set(box.id, { x: xs[i] - box.w / 2, y: ys[i] - box.h / 2, w: box.w, h: box.h, font: box.font })
  })
  return out
}

/**
 * Deterministic node-box placement. Every returned box lies inside the
 * `width`×`height` canvas and no two boxes overlap: `force` and `radial` place
 * boxes by seeded layout plus fixed separation passes and fall back to a
 * scaled grid pack when that arrangement is not clean, while `columns` packs
 * one column per group. The same input always yields the same boxes.
 *
 * @param items node boxes in first-seen order
 * @param links weighted relations between known node ids
 * @param options canvas size, mode, and seeded force parameters
 * @returns node id → box rectangle with its label font size
 */
export function nodeBoxLayout(items: NodeBoxItem[], links: ForceEdge[], options: NodeBoxOptions): Map<string, NodeBox> {
  const width = Math.max(1, options.width)
  const height = Math.max(1, options.height)
  const gap = Math.max(1, options.gap ?? 4)
  const bar = options.bar === true
  const font = Math.max(6, Math.min(10, Math.floor(Math.min(width / 22, height / 10))))
  const sized = sizeBoxes(items, font, bar, Math.max(12, width * 0.34 - 14))
  if (sized.length === 0) return new Map()
  if (options.mode === 'columns') return columnBoxes(sized, gap, width, height)
  const relaxed = relaxBoxes(sized, links, options, gap, width, height)
  return cleanPacking(relaxed, width, height) ? relaxed : gridBoxes(sized, gap, width, height)
}

// ---------------------------------------------------------------------------
// Time scale and edge paths
// ---------------------------------------------------------------------------

export interface TimeTick {
  ts: number
  label: string
}

/**
 * Date ticks covering [minTs, maxTs] on whole-day steps. Labels switch from
 * `MM-DD` to `YYYY-MM-DD` to `YYYY-MM` as the covered span grows.
 *
 * @param minTs earliest timestamp in milliseconds
 * @param maxTs latest timestamp in milliseconds
 * @param count target tick count
 * @returns ascending ticks; empty when the range is not finite
 */
export function timeTicks(minTs: number, maxTs: number, count = 6): TimeTick[] {
  if (!Number.isFinite(minTs) || !Number.isFinite(maxTs) || maxTs < minTs) return []
  const spanDays = Math.max(1e-6, (maxTs - minTs) / 86400000)
  const step = niceDayStep(spanDays / Math.max(2, count)) * 86400000
  const start = Math.ceil(minTs / step) * step
  const ticks: TimeTick[] = []
  for (let ts = start; ts <= maxTs + step * 0.001 && ticks.length < 24; ts += step) {
    ticks.push({ ts, label: formatTimeLabel(ts, spanDays) })
  }
  return ticks
}

function niceDayStep(rawDays: number): number {
  const steps = [1, 2, 7, 14, 30, 60, 90, 180, 365, 730]
  for (const step of steps) {
    if (rawDays <= step) return step
  }
  return 365 * Math.ceil(rawDays / 365)
}

/** Formats a timestamp for an axis label given the span it covers. */
export function formatTimeLabel(ts: number, spanDays: number): string {
  const iso = new Date(ts).toISOString()
  if (spanDays > 400) return iso.slice(0, 7)
  if (spanDays > 2) return iso.slice(5, 10)
  return iso.slice(5, 16).replace('T', ' ')
}

/** Horizontal cubic bezier between two points, for lineage flow lines. */
export function flowCurve(x1: number, y1: number, x2: number, y2: number): string {
  const mx = (x1 + x2) / 2
  return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`
}

/**
 * Orthogonal elbow path between two points. `LR` exits and enters
 * horizontally; `TD` exits and enters vertically.
 */
export function elbowPath(x1: number, y1: number, x2: number, y2: number, direction: 'LR' | 'TD'): string {
  if (direction === 'LR') {
    const mx = (x1 + x2) / 2
    return `M ${x1} ${y1} L ${mx} ${y1} L ${mx} ${y2} L ${x2} ${y2}`
  }
  const my = (y1 + y2) / 2
  return `M ${x1} ${y1} L ${x1} ${my} L ${x2} ${my} L ${x2} ${y2}`
}

/** Shortens text with an ellipsis so SVG labels never overflow their slot. */
export function truncateLabel(text: string, maxChars: number): string {
  const limit = Math.max(1, Math.trunc(maxChars))
  return text.length <= limit ? text : `${text.slice(0, limit - 1)}…`
}
