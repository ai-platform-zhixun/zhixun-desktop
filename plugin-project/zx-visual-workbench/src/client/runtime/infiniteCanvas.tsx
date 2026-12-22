import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent, ReactElement } from 'react'
import { canvasBounds, constrainComponentSize, DEFAULT_VIEW, fitCanvas, zoomAround } from '../../shared/canvasGeometry'
import type { BlockPosition, BlockRect, CanvasPoint, CanvasSize, CanvasView, ComponentSizeLimits } from '../../shared/canvasGeometry'
import type { Lang } from '../i18n'
import { useElementSize } from './useElementSize'

const COPY = {
  zh: { canvas: '无限画布', controls: '画布视图', zoomOut: '缩小', zoomIn: '放大', fit: '适应画布', reset: '重置视图', move: '移动组件', resize: '调整组件尺寸' },
  en: { canvas: 'Infinite canvas', controls: 'Canvas view', zoomOut: 'Zoom out', zoomIn: 'Zoom in', fit: 'Fit canvas', reset: 'Reset view', move: 'Move component', resize: 'Resize component' },
}

export interface CanvasHandle {
  label: string
  onPointerDown: (event: PointerEvent<HTMLElement>) => void
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void
}

interface InfiniteProps {
  rects: BlockRect[]
  lang: Lang
  onCommit?: (positions: readonly BlockPosition[]) => void
  onSelect?: (id: string) => void
  selectedIds?: readonly string[]
  isLocked?: (id: string) => boolean
  onSelectMany?: (ids: readonly string[]) => void
  sizeLimits: (id: string) => ComponentSizeLimits
  render: (id: string, handle?: CanvasHandle) => ReactElement | undefined
}

type Gesture =
  | { kind: 'pan'; id: number; start: CanvasPoint; view: CanvasView }
  | { kind: 'move'; id: number; start: CanvasPoint; block: BlockRect; scale: number; position?: BlockPosition }
  | { kind: 'resize'; id: number; start: CanvasPoint; block: BlockRect; scale: number; edge: CanvasPoint; position?: BlockPosition }
  | { kind: 'select'; id: number; start: CanvasPoint; bounds?: { x: number; y: number; width: number; height: number } }

const RESIZE_EDGES: Record<string, CanvasPoint> = {
  n: { x: 0, y: -1 }, s: { x: 0, y: 1 }, w: { x: -1, y: 0 }, e: { x: 1, y: 0 },
  nw: { x: -1, y: -1 }, ne: { x: 1, y: -1 }, sw: { x: -1, y: 1 }, se: { x: 1, y: 1 },
}

function resizeRect(block: BlockRect, edge: CanvasPoint, x: number, y: number, limits: ComponentSizeLimits): BlockPosition {
  const { width = block.width, height = block.height } = constrainComponentSize(limits, {
    ...(edge.x ? { width: block.width + x * edge.x } : {}),
    ...(edge.y ? { height: block.height + y * edge.y } : {}),
  }, block)
  return { id: block.id, width, height,
    x: edge.x < 0 ? block.x + block.width - width : block.x,
    y: edge.y < 0 ? block.y + block.height - height : block.y }
}

const XY_KEYS: Record<string, CanvasPoint> = {
  ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
}

const isInteractive = (node: EventTarget | null): boolean =>
  node instanceof Element && node.closest('button, input, select, textarea, a, [contenteditable], [role="button"]') !== null

function home(rects: BlockRect[], size: CanvasSize): CanvasView {
  if (rects.length === 0 || size.width === 0) return DEFAULT_VIEW
  const bounds = canvasBounds(rects)
  const scale = Math.min(1, Math.max(1, size.width - 48) / bounds.width)
  return { x: 24 - bounds.x * scale, y: 24 - bounds.y * scale, scale }
}

export function InfiniteCanvas({ rects, lang, onCommit, onSelect, selectedIds = [], isLocked, onSelectMany, render, sizeLimits }: InfiniteProps): ReactElement {
  const copy = COPY[lang]
  const [frame, size] = useElementSize()
  const [view, setView] = useState(DEFAULT_VIEW)
  const [move, setMove] = useState<BlockPosition>()
  const [space, setSpace] = useState(false)
  const [panning, setPanning] = useState(false)
  const [marquee, setMarquee] = useState<Extract<Gesture, { kind: 'select' }>['bounds']>()
  const gesture = useRef<Gesture>()
  const heldSpace = useRef(false)
  const touched = useRef(false)
  const placedWidth = useRef(0)

  useEffect(() => {
    if (placedWidth.current === size.width || touched.current || rects.length === 0 || size.width === 0) return
    placedWidth.current = size.width
    setView(home(rects, size))
  }, [rects, size])

  useEffect(() => {
    const viewport = frame.current
    if (viewport === null) return
    const wheel = (event: WheelEvent) => {
      if (event.deltaY === 0 || gesture.current !== undefined) return
      const target = event.target
      const inBlock = target instanceof Element && target.closest('[data-canvas-block], [data-canvas-controls]') !== null
      if (inBlock && !event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      const box = viewport.getBoundingClientRect()
      const point = { x: event.clientX - box.left, y: event.clientY - box.top }
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? box.height : 1)
      touched.current = true
      setView(previous => zoomAround(previous, point, previous.scale * Math.exp(-delta / 650)))
    }
    const down = (event: globalThis.KeyboardEvent) => {
      if (event.code !== 'Space' || isInteractive(event.target)) return
      const focused = event.target instanceof Node && viewport.contains(event.target)
      if (!focused && !(event.target === document.body && viewport.matches(':hover'))) return
      event.preventDefault()
      heldSpace.current = true
      setSpace(true)
    }
    const release = (event?: globalThis.KeyboardEvent) => {
      if (event && event.code !== 'Space') return
      heldSpace.current = false
      setSpace(false)
    }
    const blur = () => release()
    viewport.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', release)
    window.addEventListener('blur', blur)
    return () => {
      viewport.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', release)
      window.removeEventListener('blur', blur)
    }
  }, [frame])

  const changeView = (action: 'in' | 'out' | 'fit' | 'reset') => {
    touched.current = true
    if (action === 'fit') setView(fitCanvas(rects, size))
    else if (action === 'reset') setView(home(rects, size))
    else {
      const center = { x: size.width / 2, y: size.height / 2 }
      setView(previous => zoomAround(previous, center, previous.scale * (action === 'in' ? 1.25 : 0.8)))
    }
  }

  const commit = (position: BlockPosition) => {
    const anchor = rects.find(block => block.id === position.id)
    if (anchor && position.x === anchor.x && position.y === anchor.y &&
      (position.width ?? anchor.width) === anchor.width && (position.height ?? anchor.height) === anchor.height) return
    const movingGroup = anchor && position.width === undefined && selectedIds.includes(position.id)
    onCommit?.(rects.map(({ id, x, y }) => id === position.id ? position
      : movingGroup && selectedIds.includes(id) && !isLocked?.(id) ? { id, x: x + position.x - anchor.x, y: y + position.y - anchor.y } : { id, x, y }))
  }
  const capture = (event: PointerEvent<HTMLElement>, next: Gesture) => {
    const viewport = frame.current
    if (viewport === null || gesture.current !== undefined) return
    event.preventDefault()
    event.stopPropagation()
    gesture.current = next
    viewport.setPointerCapture(event.pointerId)
    if (next.kind === 'pan') {
      viewport.focus({ preventScroll: true })
      setPanning(true)
    }
  }
  const pointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const node = event.target
    const inControls = node instanceof Element && node.closest('[data-canvas-controls]') !== null
    if (inControls) return
    const blank = node === event.currentTarget || node instanceof Element && node.hasAttribute('data-canvas-background')
    if (event.button === 0 && event.shiftKey && onSelectMany) {
      if (blank) {
        const frameBox = event.currentTarget.getBoundingClientRect()
        capture(event, { kind: 'select', id: event.pointerId, start: { x: event.clientX - frameBox.left, y: event.clientY - frameBox.top } })
      } else if (node instanceof Element) {
        const blockId = node.closest<HTMLElement>('[data-canvas-block]')?.dataset.canvasBlock
        if (blockId) {
          event.preventDefault()
          event.stopPropagation()
          onSelectMany(selectedIds.includes(blockId) ? selectedIds.filter(id => id !== blockId) : [...selectedIds, blockId])
        }
      }
      return
    }
    if (event.button !== 1 && !(event.button === 0 && (heldSpace.current || blank))) return
    capture(event, { kind: 'pan', id: event.pointerId, start: { x: event.clientX, y: event.clientY }, view })
  }
  const pointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const active = gesture.current
    if (active?.id !== event.pointerId) return
    if (active.kind === 'select') {
      const frameBox = event.currentTarget.getBoundingClientRect()
      const x = event.clientX - frameBox.left
      const y = event.clientY - frameBox.top
      active.bounds = { x: Math.min(x, active.start.x), y: Math.min(y, active.start.y), width: Math.abs(x - active.start.x), height: Math.abs(y - active.start.y) }
      setMarquee(active.bounds)
      return
    }
    const x = event.clientX - active.start.x
    const y = event.clientY - active.start.y
    if (active.kind === 'pan') {
      if (x || y) touched.current = true
      setView({ ...active.view, x: active.view.x + x, y: active.view.y + y })
    } else if (active.position !== undefined || Math.hypot(x, y) >= 4) {
      const position = active.kind === 'resize' ? resizeRect(active.block, active.edge, x / active.scale, y / active.scale, sizeLimits(active.block.id))
        : { id: active.block.id, x: Math.round(active.block.x + x / active.scale), y: Math.round(active.block.y + y / active.scale) }
      active.position = position
      setMove(position)
    }
  }
  const pointerEnd = (event: PointerEvent<HTMLDivElement>, save: boolean) => {
    const active = gesture.current
    if (active?.id !== event.pointerId) return
    gesture.current = undefined
    if (active.kind === 'pan') setPanning(false)
    else if (active.kind === 'select') {
      const box = active.bounds
      if (save && box) onSelectMany?.(rects.filter(rect => {
        const x = view.x + rect.x * view.scale
        const y = view.y + rect.y * view.scale
        return x <= box.x + box.width && y <= box.y + box.height && x + rect.width * view.scale >= box.x && y + rect.height * view.scale >= box.y
      }).map(rect => rect.id))
      setMarquee(undefined)
    }
    else {
      if (save && active.position) commit(active.position)
      if (save && !selectedIds.includes(active.block.id)) onSelect?.(active.block.id)
      setMove(undefined)
    }
  }
  const viewportKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.currentTarget !== event.target) return
    const shift = XY_KEYS[event.key]
    if (shift) {
      event.preventDefault()
      touched.current = true
      setView(previous => ({ ...previous, x: previous.x - shift.x * 36, y: previous.y - shift.y * 36 }))
    } else if (event.key === '+' || event.key === '=' || event.key === '-' || event.key === '0') {
      event.preventDefault()
      changeView(event.key === '0' ? 'reset' : event.key === '-' ? 'out' : 'in')
    }
  }
  const handle = (block: BlockRect): CanvasHandle => ({
    label: copy.move,
    onPointerDown(event) {
      if (event.button !== 0 || isInteractive(event.target) && !(event.target as Element).closest('[data-canvas-grip]')) return
      capture(event, { kind: 'move', id: event.pointerId, start: { x: event.clientX, y: event.clientY }, block, scale: view.scale })
    },
    onKeyDown(event) {
      const direction = XY_KEYS[event.key]
      if (!direction) return
      event.preventDefault()
      event.stopPropagation()
      const step = event.shiftKey ? 48 : 12
      commit({ id: block.id, x: block.x + direction.x * step, y: block.y + direction.y * step })
      onSelect?.(block.id)
    },
  })
  return (
    <div ref={frame} className="zx-infinite-viewport" role="region" aria-label={copy.canvas} tabIndex={0}
      data-pan-ready={space} data-panning={panning} onKeyDown={viewportKeys}
      onPointerDownCapture={pointerDown} onPointerMove={pointerMove}
      onPointerUp={event => pointerEnd(event, true)}
      onPointerCancel={event => pointerEnd(event, false)}
      onLostPointerCapture={event => pointerEnd(event, false)}>
      <div className="zx-infinite-background" data-canvas-background="" aria-hidden="true"
        style={{ backgroundPosition: `${view.x}px ${view.y}px`, backgroundSize: `${18 * view.scale}px ${18 * view.scale}px` }} />
      <div className="zx-infinite-scene" style={{ transform: `translate(${view.x}px,${view.y}px) scale(${view.scale})` }}>
        {rects.map(rect => {
          const limits = sizeLimits(rect.id)
          const canEdit = onCommit && !isLocked?.(rect.id)
          const anchor = move && rects.find(item => item.id === move.id)
          const position = move?.id === rect.id ? move : move && anchor && move.width === undefined &&
            selectedIds.includes(move.id) && selectedIds.includes(rect.id) && !isLocked?.(rect.id)
            ? { ...rect, x: rect.x + move.x - anchor.x, y: rect.y + move.y - anchor.y } : rect
          return (
            <div className="zx-infinite-card" key={rect.id} data-canvas-block={rect.id} data-moving={move?.id === rect.id}
              style={{ left: position.x, top: position.y, width: position.width ?? rect.width, height: position.height ?? rect.height }}>
              {render(rect.id, canEdit ? handle(rect) : undefined)}
              {canEdit && Object.entries(RESIZE_EDGES).map(([edge, direction]) => <button key={edge} type="button"
                data-canvas-resize={edge} className="zx-infinite-resize" aria-label={copy.resize} tabIndex={edge === 'se' ? 0 : -1}
                title={`${copy.resize} · ${limits.minWidth}–${limits.maxWidth} × ${limits.minHeight}–${limits.maxHeight} px`}
                onPointerDown={event => {
                  if (event.button === 0) capture(event, { kind: 'resize', id: event.pointerId,
                    start: { x: event.clientX, y: event.clientY }, block: rect, scale: view.scale, edge: direction })
                }} onKeyDown={event => {
                  const shift = XY_KEYS[event.key]
                  if (!shift) return
                  event.preventDefault()
                  commit(resizeRect(rect, direction, shift.x * 12, shift.y * 12, limits))
                  onSelect?.(rect.id)
                }} />)}
            </div>
          )
        })}
      </div>
      {marquee && <div aria-hidden="true" className="zx-infinite-marquee" style={{ left: marquee.x, top: marquee.y, width: marquee.width, height: marquee.height }} />}
      <div className="zx-infinite-controls" data-canvas-controls="" role="group" aria-label={copy.controls}>
        <button type="button" aria-label={copy.zoomOut} title={copy.zoomOut} onClick={() => changeView('out')}>−</button>
        <output className="zx-infinite-percent">{Math.round(view.scale * 100)}%</output>
        <button type="button" aria-label={copy.zoomIn} title={copy.zoomIn} onClick={() => changeView('in')}>+</button>
        <button type="button" aria-label={copy.fit} title={copy.fit} onClick={() => changeView('fit')}>⌗</button>
        <button type="button" aria-label={copy.reset} title={copy.reset} onClick={() => changeView('reset')}>↺</button>
      </div>
    </div>
  )
}

export function StaticCanvas({ rects, render, fixedFrame }: Pick<InfiniteProps, 'rects' | 'render'> & {
  fixedFrame?: { width: number; height: number }
}): ReactElement {
  const [frame, size] = useElementSize()
  const bounds = fixedFrame ? { x:0, y:0, ...fixedFrame } : canvasBounds(rects)
  const scale = bounds.width > 0 && size.width > 0 ? Math.min(1, size.width / bounds.width) : 1
  return (
    <div ref={frame} className="zx-static-canvas" style={{ height: bounds.height * scale }}>
      <div className="zx-infinite-scene" style={{ transform: `scale(${scale}) translate(${-bounds.x}px,${-bounds.y}px)` }}>
        {rects.map(rect => (
          <div className="zx-infinite-card" key={rect.id} style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}>
            {render(rect.id)}
          </div>
        ))}
      </div>
    </div>
  )
}
