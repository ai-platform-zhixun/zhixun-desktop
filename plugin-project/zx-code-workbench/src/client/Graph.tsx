import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { CallGraph } from '../shared/contracts.ts'

type Point = { x: number; y: number }
const width = 196
const height = 60
const column = width + 76
const row = height + 20
const origin = { x: 0, y: 0 }

/** Keep a single copy of each symbol, even when a cycle reaches it from both directions. */
function arrange(graph: CallGraph, vertical: boolean) {
  const rank = new Map([[graph.focusUid, 0]])
  let frontier = [graph.focusUid]
  while (frontier.length) {
    const next: string[] = []
    for (const uid of frontier) {
      for (const { sourceUid, targetUid } of graph.edges) {
        const other = uid === sourceUid ? targetUid : uid === targetUid ? sourceUid : undefined
        if (!other || rank.has(other)) continue
        const level = rank.get(uid)!
        rank.set(other, (Math.abs(level) + 1) * (Math.sign(level) || (uid === sourceUid ? 1 : -1)))
        next.push(other)
      }
    }
    frontier = next
  }
  const columns = new Map<number, string[]>()
  for (const [uid, position] of rank) {
    if (!columns.has(position)) columns.set(position, [])
    columns.get(position)!.push(uid)
  }
  const extent = vertical ? 1 : 2
  const left = Math.max(-extent, Math.min(...columns.keys()))
  const right = Math.min(extent, Math.max(...columns.keys()))
  const shift = (left + right) / 2
  const positions = new Map<string, Point>()
  for (const [position, uids] of columns) {
    uids.forEach((uid, index) => {
      const across = index - Math.floor(uids.length / 2)
      positions.set(uid, vertical
        ? { x: across * (width + 22), y: (position - shift) * 118 }
        : { x: (position - shift) * column, y: (index - (uids.length - 1) / 2) * row })
    })
  }
  return positions
}

function curve(from: Point, to: Point, vertical: boolean) {
  if (vertical && from.y !== to.y) {
    const sign = Math.sign(to.y - from.y)
    const middle = (from.y + to.y) / 2
    return 'M' + from.x + ',' + (from.y + sign * height / 2) + ' C' + from.x + ',' + middle +
      ' ' + to.x + ',' + middle + ' ' + to.x + ',' + (to.y - sign * (height / 2 + 3))
  }
  const sign = Math.sign(to.x - from.x) || 1
  const a = from.x + sign * width / 2
  const b = to.x + (from.x === to.x ? 1 : -sign) * (width / 2 + 3)
  const y = from.y === to.y && from.x === to.x ? 13 : 0
  const bend = sign * (from.x === to.x ? 46 : 38)
  const start = from.y - y
  const end = to.y + y
  return 'M' + a + ',' + start + ' C' + (a + bend) + ',' + start + ' ' +
    (b + (from.x === to.x ? bend : -bend)) + ',' + end + ' ' + b + ',' + end
}

/** Render the verified graph with keyboard-accessible nodes and caller-to-callee arrows. */
export function Graph({ graph, onFocus }: { graph: CallGraph; onFocus(uid: string): void }) {
  const [zoom, setZoom] = useState(100)
  const [offset, setOffset] = useState(origin)
  const drag = useRef<(Point & { pointer: number }) | null>(null)
  const arrow = useId()
  const viewport = useRef<HTMLDivElement>(null)
  const [available, setAvailable] = useState(800)
  useEffect(() => {
    const observer = new ResizeObserver(entries => setAvailable(entries[0].contentRect.width))
    if (viewport.current) observer.observe(viewport.current)
    return () => observer.disconnect()
  }, [])
  const vertical = available < 600
  const positions = useMemo(() => arrange(graph, vertical), [graph, vertical])
  const scale = zoom / 100 * (vertical ? 1 : Math.min(1, available / (width + column * 2 + 20)))
  const points = Array.from(positions.values())
  const limitX = Math.max(...points.map(point => Math.abs(point.x))) * scale + width
  const limitY = Math.max(...points.map(point => Math.abs(point.y))) * scale + row
  const x = Math.max(-limitX, Math.min(limitX, offset.x))
  const y = Math.max(-limitY, Math.min(limitY, offset.y))
  return <div className="ck-graph">
    <div className="ck-graph-count">
      <span>{graph.nodes.length} 个符号 · {graph.edges.length} 条调用</span>
      <div className="ck-zoom">
        <button type="button" aria-label="缩小图谱" disabled={zoom <= 40} onClick={() => setZoom(zoom - 20)}>−</button>
        <button type="button" aria-label="重置图谱比例" title="重置比例并居中"
          onClick={() => { setZoom(100); setOffset(origin) }}>{zoom}%</button>
        <button type="button" aria-label="放大图谱" disabled={zoom >= 200} onClick={() => setZoom(zoom + 20)}>+</button>
      </div>
    </div>
    <div className="ck-map-scroll" ref={viewport} onPointerDown={event => {
      if (event.button !== 0 || !event.isPrimary || (event.target as Element).closest('button')) return
      event.currentTarget.setPointerCapture(event.pointerId)
      drag.current = { pointer: event.pointerId, x: event.clientX - x, y: event.clientY - y }
    }} onPointerMove={event => {
      if (drag.current?.pointer !== event.pointerId) return
      setOffset({ x: event.clientX - drag.current.x, y: event.clientY - drag.current.y })
    }} onLostPointerCapture={() => { drag.current = null }}>
      <div className="ck-map" style={{ transform: 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')' }}>
        <svg aria-hidden="true" width="1" height="1">
          <defs>
            <marker id={arrow} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0 1 L7 4 L0 7 Z" fill="currentColor" />
            </marker>
          </defs>
          {graph.edges.map(({ sourceUid, targetUid }) => {
            const from = positions.get(sourceUid)
            const to = positions.get(targetUid)
            return from && to && <path key={JSON.stringify([sourceUid, targetUid])}
              d={curve(from, to, vertical)} fill="none" stroke="currentColor" strokeWidth="1.45" markerEnd={'url(#' + arrow + ')'} />
          })}
        </svg>
        {graph.nodes.map(node => {
          const point = positions.get(node.uid)
          if (!point) return null
          const file = node.relativePath.split('/').pop()
          return <button key={node.uid} type="button" aria-current={node.uid === graph.focusUid}
            aria-label={node.name} title={node.name + '\n' + node.relativePath + ':' + node.startLine}
            style={{ width, height, left: point.x - width / 2, top: point.y - height / 2 }}
            onFocus={event => {
              if (event.currentTarget.matches(':focus-visible')) setOffset({ x: -point.x * scale, y: -point.y * scale })
            }} onClick={() => onFocus(node.uid)}>
            <span>{node.name}</span><small>{file}:{node.startLine}</small>
          </button>
        })}
      </div>
    </div>
    <p className="ck-muted ck-graph-foot">{graph.edges.length
      ? '箭头从调用方指向被调用方。拖动画布平移，点选符号查看它的静态调用。'
      : '当前范围未解析到静态调用。可切换方向或查看源码。'}
      {(graph.partial || graph.truncated) && ' 当前只显示部分关系。可减少层数或切换方向。'}
    </p>
  </div>
}
