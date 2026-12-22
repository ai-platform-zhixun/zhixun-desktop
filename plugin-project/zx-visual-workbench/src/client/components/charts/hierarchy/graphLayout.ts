/**
 * Deterministic graph placement for `chart.graph`: seeded force simulation,
 * group-column hierarchy placement, and position normalization. Pure
 * functions only — reproducible and directly testable from the node runner.
 */

import { seededRandom } from '../../../registry/toolkit'
import { LAYOUT_VIEW } from './layout'

/** Fixed force-graph iteration count so layouts reproduce across runs. */
export const FORCE_ITERATIONS = 200

/** Default seed for force-graph position initialization. */
export const FORCE_SEED = 20260401

// ---------------------------------------------------------------------------
// Graph placement
// ---------------------------------------------------------------------------

export interface GraphNodeInput {
  id: string
  label: string
  group: string
  size: number
}

export interface GraphLinkInput {
  source: string
  target: string
  weight: number
}

export interface GraphNodeLayout extends GraphNodeInput {
  index: number
  x: number
  y: number
}

export interface GraphLayout {
  nodes: GraphNodeLayout[]
  /** Links whose both endpoints survived node deduplication, self-loops dropped. */
  links: GraphLinkInput[]
}

/**
 * Places a node/link graph. `force` runs a seeded 200-step deterministic
 * simulation (pairwise repulsion, link springs, mild centering); `hierarchy`
 * stacks nodes into one column per group in first-seen group order.
 *
 * @param nodes node list in first-seen order
 * @param links link list; dangling endpoints and self-loops are dropped
 * @param options layout mode plus force parameters
 * @returns nodes with coordinates in layout units and the kept links
 */
export function layoutGraph(
  nodes: GraphNodeInput[],
  links: GraphLinkInput[],
  options: { mode: 'force' | 'hierarchy'; linkDistance: number; charge: number; seed?: number },
): GraphLayout {
  const known = new Set(nodes.map(node => node.id))
  const kept = links.filter(link => link.source !== link.target && known.has(link.source) && known.has(link.target))
  const positions = options.mode === 'hierarchy'
    ? hierarchyPositions(nodes)
    : forcePositions(nodes, kept, options.linkDistance, options.charge, options.seed ?? FORCE_SEED)
  return {
    nodes: nodes.map((node, index) => ({ ...node, index, x: positions[index][0], y: positions[index][1] })),
    links: kept,
  }
}

function forcePositions(
  nodes: GraphNodeInput[],
  links: GraphLinkInput[],
  linkDistance: number,
  charge: number,
  seed: number,
): Array<[number, number]> {
  const margin = 70
  const width = LAYOUT_VIEW.width
  const height = LAYOUT_VIEW.height
  const rand = seededRandom(seed)
  const px: number[] = []
  const py: number[] = []
  for (let i = 0; i < nodes.length; i += 1) {
    px.push(margin + rand() * (width - 2 * margin))
    py.push(margin + rand() * (height - 2 * margin))
  }
  const index = new Map<string, number>()
  nodes.forEach((node, i) => index.set(node.id, i))
  const edges = links
    .map(link => ({ s: index.get(link.source) ?? -1, t: index.get(link.target) ?? -1, w: Math.max(0.2, link.weight) }))
    .filter(edge => edge.s >= 0 && edge.t >= 0)
  const cx = width / 2
  const cy = height / 2
  for (let step = 0; step < FORCE_ITERATIONS; step += 1) {
    const alpha = 1 - (step / FORCE_ITERATIONS) * 0.95
    const fx = new Array<number>(nodes.length).fill(0)
    const fy = new Array<number>(nodes.length).fill(0)
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const dx = px[i] - px[j]
        const dy = py[i] - py[j]
        const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy))
        const rep = charge / dist
        fx[i] += (dx / dist) * rep
        fy[i] += (dy / dist) * rep
        fx[j] -= (dx / dist) * rep
        fy[j] -= (dy / dist) * rep
      }
    }
    for (const edge of edges) {
      const dx = px[edge.t] - px[edge.s]
      const dy = py[edge.t] - py[edge.s]
      const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy))
      const stretch = (dist - linkDistance) * 0.1 * Math.min(3, edge.w)
      fx[edge.s] += (dx / dist) * stretch
      fy[edge.s] += (dy / dist) * stretch
      fx[edge.t] -= (dx / dist) * stretch
      fy[edge.t] -= (dy / dist) * stretch
    }
    for (let i = 0; i < nodes.length; i += 1) {
      fx[i] += (cx - px[i]) * 0.02
      fy[i] += (cy - py[i]) * 0.02
      px[i] += Math.max(-24, Math.min(24, fx[i] * alpha))
      py[i] += Math.max(-24, Math.min(24, fy[i] * alpha))
    }
  }
  return normalizePositions(px, py, margin)
}

function normalizePositions(px: number[], py: number[], margin: number): Array<[number, number]> {
  if (px.length === 0) return []
  const minX = Math.min(...px)
  const maxX = Math.max(...px)
  const minY = Math.min(...py)
  const maxY = Math.max(...py)
  const spanX = maxX - minX
  const spanY = maxY - minY
  const freeX = LAYOUT_VIEW.width - 2 * margin
  const freeY = LAYOUT_VIEW.height - 2 * margin
  const fitX = spanX > 0 ? freeX / spanX : Number.POSITIVE_INFINITY
  const fitY = spanY > 0 ? freeY / spanY : Number.POSITIVE_INFINITY
  const k = spanX <= 0 && spanY <= 0 ? 1 : Math.min(Math.min(fitX, fitY), 6)
  return px.map((x, i) => [
    margin + (spanX <= 0 ? freeX / 2 : (x - minX) * k),
    margin + (spanY <= 0 ? freeY / 2 : (py[i] - minY) * k),
  ] as [number, number])
}

function hierarchyPositions(nodes: GraphNodeInput[]): Array<[number, number]> {
  const margin = 70
  const width = LAYOUT_VIEW.width
  const height = LAYOUT_VIEW.height
  const groups: string[] = []
  const byGroup = new Map<string, number[]>()
  nodes.forEach((node, i) => {
    const list = byGroup.get(node.group)
    if (list === undefined) {
      byGroup.set(node.group, [i])
      groups.push(node.group)
    } else list.push(i)
  })
  const colCount = Math.max(1, groups.length)
  const colStep = colCount > 1 ? (width - 2 * margin) / (colCount - 1) : 0
  const maxRows = Math.max(1, ...[...byGroup.values()].map(list => list.length))
  const rowStep = (height - 2 * margin) / maxRows
  const out = nodes.map(() => [width / 2, height / 2] as [number, number])
  groups.forEach((group, gi) => {
    const list = byGroup.get(group) ?? []
    const x = colCount > 1 ? margin + gi * colStep : width / 2
    const startY = (height - list.length * rowStep) / 2 + rowStep / 2
    list.forEach((nodeIndex, ri) => {
      out[nodeIndex] = [x, startY + ri * rowStep]
    })
  })
  return out
}
