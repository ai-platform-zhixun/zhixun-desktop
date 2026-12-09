/**
 * Pure, deterministic layout algorithms shared by the hierarchy charts:
 * hierarchy building, tidy tree placement, squarified treemap, and sunburst
 * ring angles. Graph and sankey placement live in `graphLayout.ts` and
 * `sankeyLayout.ts`.
 *
 * No DOM access and no unseeded randomness: every coordinate a `prepare`
 * produces is reproducible, and the node test runner can import these helpers
 * directly.
 */

import { textWidth, truncateToWidth } from '../../../registry/toolkit'

/** Virtual canvas every layout is computed in; renderers fit it into width/height. */
export const LAYOUT_VIEW = { width: 1000, height: 620 }

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface FitTransform {
  /** Uniform scale factor of the virtual canvas. */
  k: number
  /** Letterbox offset of the scaled canvas inside the render box. */
  ox: number
  oy: number
}

/** Fits the virtual canvas uniformly into a render box, centered with letterboxing. */
export function fitScale(width: number, height: number): FitTransform {
  const k = Math.min(width > 0 ? width / LAYOUT_VIEW.width : 1, height > 0 ? height / LAYOUT_VIEW.height : 1)
  const safe = Number.isFinite(k) && k > 0 ? k : 1
  return { k: safe, ox: (width - LAYOUT_VIEW.width * safe) / 2, oy: (height - LAYOUT_VIEW.height * safe) / 2 }
}

// ---------------------------------------------------------------------------
// Hierarchy building (tree and sunburst)
// ---------------------------------------------------------------------------

export interface HierarchyInput {
  id: string
  parent: string
  label: string
  value: number
}

export interface HierarchyNode {
  id: string
  label: string
  /** Own value of this node. */
  value: number
  /** Own value plus every descendant's own value. */
  total: number
  depth: number
  parentId: string | null
  children: HierarchyNode[]
}

export interface HierarchyForest {
  roots: HierarchyNode[]
  /** Deepest depth present in the forest. */
  maxDepth: number
  /** Sum of all root totals. */
  total: number
}

interface Draft {
  id: string
  label: string
  value: number
  parent: string
  children: Draft[]
}

/**
 * Builds a forest from flat `{ id, parent, label, value }` rows.
 *
 * Duplicate ids merge their values; the first non-empty parent wins. Rows whose
 * parent is missing, empty, or self-referential become roots. Cycles cannot
 * recurse forever: an unvisited node is promoted to a root, so every row still
 * renders exactly once.
 *
 * @param rows hierarchy rows in first-seen order
 * @returns forest of root nodes plus depth and value totals
 */
export function buildHierarchy(rows: HierarchyInput[]): HierarchyForest {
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
  const roots: Draft[] = []
  for (const draft of order) {
    const parent = draft.parent !== '' && draft.parent !== draft.id ? drafts.get(draft.parent) : undefined
    if (parent === undefined) roots.push(draft)
    else parent.children.push(draft)
  }
  const visited = new Set<Draft>()
  let maxDepth = 0
  const convert = (draft: Draft, depth: number, parentId: string | null): HierarchyNode => {
    visited.add(draft)
    const node: HierarchyNode = { id: draft.id, label: draft.label, value: draft.value, total: 0, depth, parentId, children: [] }
    for (const child of draft.children) {
      if (!visited.has(child)) node.children.push(convert(child, depth + 1, draft.id))
    }
    node.total = node.value + node.children.reduce((acc, child) => acc + child.total, 0)
    maxDepth = Math.max(maxDepth, depth)
    return node
  }
  const out: HierarchyNode[] = []
  for (const draft of roots) {
    if (!visited.has(draft)) out.push(convert(draft, 0, null))
  }
  for (const draft of order) {
    if (!visited.has(draft)) out.push(convert(draft, 0, null))
  }
  return { roots: out, maxDepth, total: out.reduce((acc, root) => acc + root.total, 0) }
}

// ---------------------------------------------------------------------------
// Tidy tree placement
// ---------------------------------------------------------------------------

export interface TreeNodeLayout {
  id: string
  label: string
  value: number
  total: number
  depth: number
  parentId: string | null
  childIds: string[]
  /** True when children exist but are hidden by the depth limit. */
  collapsed: boolean
  /** Depth axis position (level units). */
  x: number
  /** Leaf-order axis position (slot units). */
  y: number
}

export interface TreeLayout {
  nodes: TreeNodeLayout[]
  leafCount: number
  depthCount: number
}

/**
 * Simplified tidy tree placement: leaves take consecutive slots in traversal
 * order, each parent centers over its first and last child, and every level
 * shares one position on the depth axis. A node sitting at `maxDepth` keeps its
 * slot but collapses its subtree.
 *
 * @param forest hierarchy to place
 * @param maxDepth deepest visible level; deeper subtrees collapse
 * @returns flat placement list plus slot and level counts
 */
export function layoutTree(forest: HierarchyForest, maxDepth: number): TreeLayout {
  const limit = Math.max(0, Math.trunc(maxDepth))
  const nodes: TreeNodeLayout[] = []
  let slot = 0
  const place = (node: HierarchyNode, depth: number, parentId: string | null): number => {
    const childIds = node.children.map(child => child.id)
    const collapsed = depth >= limit && node.children.length > 0
    let y: number
    if (collapsed || node.children.length === 0) {
      y = slot
      slot += 1
    } else {
      const placed = node.children.map(child => place(child, depth + 1, node.id))
      y = (placed[0] + placed[placed.length - 1]) / 2
    }
    nodes.push({
      id: node.id,
      label: node.label,
      value: node.value,
      total: node.total,
      depth,
      parentId,
      childIds,
      collapsed,
      x: depth,
      y,
    })
    return y
  }
  for (const root of forest.roots) place(root, 0, null)
  return {
    nodes,
    leafCount: slot,
    depthCount: nodes.reduce((acc, node) => Math.max(acc, node.x + 1), 0),
  }
}

// ---------------------------------------------------------------------------
// Squarified treemap
// ---------------------------------------------------------------------------

export interface TreemapItem {
  key: string
  value: number
}

export interface TreemapRect extends TreemapItem, Rect {}

/**
 * Squarified treemap (Bruls, Huizing, van Wijk): tiles `items` inside `rect`
 * with near-square rectangles. Items sort by descending value with input order
 * as tie-break, so placement is deterministic.
 *
 * @param items keyed values; non-positive values are skipped
 * @param rect target rectangle in layout units
 * @returns one rectangle per positive item, keyed like the input
 */
export function squarify(items: TreemapItem[], rect: Rect): TreemapRect[] {
  const positive = items.filter(item => item.value > 0 && Number.isFinite(item.value))
  const total = positive.reduce((acc, item) => acc + item.value, 0)
  if (total <= 0 || rect.w <= 0 || rect.h <= 0) return []
  const scale = (rect.w * rect.h) / total
  const queue = positive
    .map((item, index) => ({ item, index, area: item.value * scale }))
    .sort((a, b) => b.area - a.area || a.index - b.index)
  const out: TreemapRect[] = []
  let x = rect.x
  let y = rect.y
  let w = rect.w
  let h = rect.h
  while (queue.length > 0) {
    const side = Math.min(w, h)
    const row: { item: TreemapItem; index: number; area: number }[] = []
    let best = Number.POSITIVE_INFINITY
    while (queue.length > 0) {
      const areas = [...row.map(entry => entry.area), queue[0].area]
      const ratio = rowWorst(areas, side)
      if (row.length === 0 || ratio <= best) {
        row.push(queue[0])
        queue.shift()
        best = ratio
      } else break
    }
    const rowArea = row.reduce((acc, entry) => acc + entry.area, 0)
    const thickness = side > 0 ? rowArea / side : 0
    if (w >= h) {
      let cy = y
      for (const entry of row) {
        const ih = thickness > 0 ? entry.area / thickness : 0
        out.push({ key: entry.item.key, value: entry.item.value, x, y: cy, w: thickness, h: ih })
        cy += ih
      }
      x += thickness
      w = Math.max(0, w - thickness)
    } else {
      let cx = x
      for (const entry of row) {
        const iw = thickness > 0 ? entry.area / thickness : 0
        out.push({ key: entry.item.key, value: entry.item.value, x: cx, y, w: iw, h: thickness })
        cx += iw
      }
      y += thickness
      h = Math.max(0, h - thickness)
    }
  }
  return out
}

/** Worst aspect ratio of a squarify row given the free side length. */
function rowWorst(areas: number[], side: number): number {
  const rowArea = areas.reduce((acc, area) => acc + area, 0)
  const max = Math.max(...areas)
  const min = Math.min(...areas)
  if (rowArea <= 0 || side <= 0 || min <= 0) return Number.POSITIVE_INFINITY
  return Math.max((side * side * max) / (rowArea * rowArea), (rowArea * rowArea) / (side * side * min))
}

// ---------------------------------------------------------------------------
// Block label planning (treemap and other rect-tiling charts)
// ---------------------------------------------------------------------------

/** One rendered text line: anchor-start box `[x, y - 0.85·font, width, 1.05·font]`. */
export interface BlockTextLine {
  text: string
  fontSize: number
  x: number
  /** Baseline y. */
  y: number
  /** Rendered width after truncation. */
  width: number
}

export interface BlockTextOptions {
  label: string
  /** Optional second line (value); dropped when only one line fits. */
  value?: string
  /** Inner padding in px on every side of the block. */
  padding?: number
  labelFont?: number
  valueFont?: number
}

/**
 * Plans the text lines drawn inside one treemap block: at most two lines
 * (label then value), each truncated to the padded block width, every line box
 * kept inside the block. A block too small for a whole label line gets no text
 * at all, so labels never overlap neighboring blocks or each other.
 *
 * @param rect block rectangle in render pixels
 * @param options label, optional value, padding and font sizes
 * @returns zero, one, or two text lines with exact anchor-start boxes
 */
export function planBlockText(rect: Rect, options: BlockTextOptions): BlockTextLine[] {
  const padding = Math.max(0, Math.min(12, options.padding ?? 4))
  const wantLabelFont = options.labelFont ?? 11
  const valueFont = options.valueFont ?? 10
  const innerX = rect.x + padding
  const innerY = rect.y + padding
  const innerW = rect.w - 2 * padding
  const innerH = rect.h - 2 * padding
  if (innerW < 8 || innerH < 7 * 1.05) return []
  let labelFont = wantLabelFont
  while (labelFont > 7 && innerH < labelFont * 1.05) labelFont -= 1
  if (innerH < labelFont * 1.05) return []
  const wantValue = options.value !== undefined && options.value !== ''
  const lineH = (font: number): number => font * 1.25
  const fitsTwo = innerH >= lineH(labelFont) + valueFont * 1.05
  const lines: BlockTextLine[] = []
  const push = (text: string, font: number, top: number): void => {
    const shown = truncateToWidth(text, innerW, font)
    const width = Math.min(innerW, textWidth(shown, font))
    if (width <= 0 || top + font * 1.05 > innerY + innerH + 0.01) return
    lines.push({ text: shown, fontSize: font, x: innerX, y: top + font * 0.85, width })
  }
  push(options.label, labelFont, innerY)
  if (wantValue && fitsTwo) push(options.value ?? '', valueFont, innerY + lineH(labelFont))
  return lines
}

// ---------------------------------------------------------------------------
// Sunburst rings
// ---------------------------------------------------------------------------

export interface SunburstSlice {
  id: string
  label: string
  value: number
  total: number
  depth: number
  parentId: string | null
  /** Degrees clockwise from 12 o'clock. */
  startAngle: number
  endAngle: number
  /** Ring radii as fractions of the outer radius, inner ring first. */
  innerRadius: number
  outerRadius: number
}

/**
 * Assigns sunburst ring geometry: each node occupies an angular span
 * proportional to its subtree total within its parent's span, and one ring per
 * visible depth. `maxDepth` caps the ring count and `innerRadius` keeps the
 * center free for the total label.
 *
 * @param forest hierarchy to sweep
 * @param options ring count cap and center-hole fraction
 * @returns one slice per visible node
 */
export function layoutSunburst(forest: HierarchyForest, options: { maxDepth: number; innerRadius: number }): SunburstSlice[] {
  const maxDepth = Math.max(1, Math.trunc(options.maxDepth))
  const inner = Math.min(0.85, Math.max(0, options.innerRadius))
  const ringCount = Math.min(maxDepth, forest.maxDepth + 1)
  const ring = (1 - inner) / ringCount
  const out: SunburstSlice[] = []
  const place = (node: HierarchyNode, depth: number, parentId: string | null, start: number, span: number): void => {
    if (depth >= ringCount || span <= 0) return
    out.push({
      id: node.id,
      label: node.label,
      value: node.value,
      total: node.total,
      depth,
      parentId,
      startAngle: start,
      endAngle: start + span,
      innerRadius: inner + depth * ring,
      outerRadius: inner + (depth + 1) * ring,
    })
    const childTotal = node.children.reduce((acc, child) => acc + Math.max(0, child.total), 0)
    let cursor = start
    for (const child of node.children) {
      const share = childTotal > 0
        ? (Math.max(0, child.total) / childTotal) * span
        : span / Math.max(1, node.children.length)
      place(child, depth + 1, node.id, cursor, share)
      cursor += share
    }
  }
  const rootTotal = forest.roots.reduce((acc, root) => acc + Math.max(0, root.total), 0)
  let cursor = 0
  for (const root of forest.roots) {
    const span = rootTotal > 0
      ? (Math.max(0, root.total) / rootTotal) * 360
      : 360 / Math.max(1, forest.roots.length)
    place(root, 0, null, cursor, span)
    cursor += span
  }
  return out
}
