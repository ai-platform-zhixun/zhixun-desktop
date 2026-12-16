import { useEffect, useRef, useState } from 'react'
import type { CallGraph } from '../shared/contracts.ts'

/** Render verified calls as an interactive diagram with caller-to-callee arrows. */
export function Graph({ graph, onFocus }: { graph: CallGraph; onFocus(uid: string): void }) {
  const [scale, zoom] = useState(1)
  const canvas = useRef<HTMLCanvasElement>(null)
  const elements = useRef(new Map<string, HTMLButtonElement>())
  const visible = graph.nodes.slice(0, 25)
  const others = visible.filter(node => node.uid !== graph.focusUid)
  const focus = visible.find(node => node.uid === graph.focusUid)
  function put(uid: string, button: HTMLButtonElement | null) {
    if (button) elements.current.set(uid, button)
    else elements.current.delete(uid)
  }
  useEffect(() => {
    const element = canvas.current
    const pane = element?.parentElement
    if (!element || !pane) return
    const draw = () => {
      const context = element.getContext('2d')
      if (!context) return
      const ratio = window.devicePixelRatio || 1
      const bounds = pane.getBoundingClientRect()
      element.width = pane.offsetWidth * ratio
      element.height = pane.offsetHeight * ratio
      context.scale(ratio, ratio)
      const styles = getComputedStyle(pane)
      context.strokeStyle = styles.getPropertyValue('--ck-edge').trim()
      context.fillStyle = context.strokeStyle
      context.lineWidth = 1.2
      const positions = new Map(Array.from(elements.current, ([id, button]) => {
        const box = button.getBoundingClientRect()
        return [id, {
          x: (box.left - bounds.left + box.width / 2) / scale,
          y: (box.top - bounds.top + box.height / 2) / scale,
          w: box.width / 2 / scale,
          h: box.height / 2 / scale,
        }]
      }))
      for (const edge of graph.edges) {
        const from = positions.get(edge.sourceUid)
        const target = positions.get(edge.targetUid)
        if (!from || !target || from === target) continue
        const dx = target.x - from.x
        const dy = target.y - from.y
        const distance = Math.max(Math.abs(dx) / (target.w + 3), Math.abs(dy) / (target.h + 3))
        if (distance < 1) continue
        const x = target.x - dx / distance
        const y = target.y - dy / distance
        const angle = Math.atan2(dy, dx)
        context.beginPath()
        context.moveTo(from.x, from.y)
        context.lineTo(x, y)
        context.stroke()
        context.beginPath()
        context.moveTo(x, y)
        context.lineTo(x - 7 * Math.cos(angle - 0.45), y - 7 * Math.sin(angle - 0.45))
        context.lineTo(x - 7 * Math.cos(angle + 0.45), y - 7 * Math.sin(angle + 0.45))
        context.closePath()
        context.fill()
      }
    }
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(pane)
    const scheme = matchMedia('(prefers-color-scheme: dark)')
    scheme.addEventListener('change', draw)
    const theme = new MutationObserver(draw)
    theme.observe(document.documentElement, { attributes: true })
    return () => { observer.disconnect(); scheme.removeEventListener('change', draw); theme.disconnect() }
  }, [graph, scale])
  if (!focus) return null
  return <div className="ck-graph">
    <div className="ck-graph-count">
      <span>{graph.nodes.length} 个符号 · {graph.edges.length} 条调用</span>
      <div className="ck-zoom">
        <button type="button" aria-label="缩小图谱" disabled={scale <= 0.8} onClick={() => zoom(Math.max(0.8, scale - 0.2))}>−</button>
        <button type="button" aria-label="重置图谱比例" onClick={() => zoom(1)}>{Math.round(scale * 100)}%</button>
        <button type="button" aria-label="放大图谱" disabled={scale >= 1.6} onClick={() => zoom(Math.min(1.6, scale + 0.2))}>+</button>
      </div>
    </div>
    {!others.length && <p className="ck-muted">当前范围未解析到直接调用。</p>}
    <div className="ck-map-scroll">
      <div className="ck-map" style={{ transform: 'scale(' + scale + ')' }}>
        <canvas ref={canvas} aria-hidden="true" />
        <div className="ck-center"><button ref={button => put(focus.uid, button)} type="button" aria-current="true"
          title={focus.relativePath} onClick={() => onFocus(focus.uid)}>{focus.name}</button></div>
        <div className="ck-nodes">
          {others.map(node => <button ref={button => put(node.uid, button)} key={node.uid} type="button"
            title={node.relativePath} onClick={() => onFocus(node.uid)}>{node.name}</button>)}
        </div>
      </div>
    </div>
    {(graph.nodes.length > visible.length || graph.partial || graph.truncated) &&
      <p className="ck-muted">当前视图只显示部分关系。可减少层数或切换方向。</p>}
  </div>
}
