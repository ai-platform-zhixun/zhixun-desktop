import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent, ReactElement, ReactNode } from 'react'
import { clampSize, DIVIDER_SIZE, dockPlacement, MIN_CANVAS_HEIGHT, MIN_CANVAS_WIDTH, SIZE_LIMITS } from './workspaceLayout'
import type { DockPosition, WorkspaceLayout } from './workspaceLayout'

interface StageProps {
  label: string
  t: (key: string) => string
  layout: WorkspaceLayout
  dockVisible: boolean
  canvas: ReactNode
  dock: ReactNode
  chat?: ReactNode
  chatOpen: boolean
  onCloseChat: () => void
  onClose: () => void
  onLayout: (value: WorkspaceLayout) => void
}

export function WorkspaceStage({ label, t, layout, dockVisible, canvas, dock, chat, chatOpen, onCloseChat, onClose, onLayout }: StageProps): ReactElement {
  const frame = useRef<HTMLDivElement>(null)
  const chatPanel = useRef<HTMLElement>(null)
  const pointer = useRef<{ id: number; start: number; extent: number }>()
  const [space, setSpace] = useState({ width: 0, height: 0 })
  const [moving, setMoving] = useState(false)
  useLayoutEffect(() => {
    if (chatPanel.current) chatPanel.current.inert = !chatOpen
  }, [chatOpen, chat])
  useLayoutEffect(() => {
    const node = frame.current
    if (!node) return
    const observer = new ResizeObserver(() => setSpace({ width: node.clientWidth, height: node.clientHeight }))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  const placement = dockPlacement(layout.position, space.width, space.height)
  const side = placement === 'right'
  const limit = side ? space.width - MIN_CANVAS_WIDTH - DIVIDER_SIZE : space.height - MIN_CANVAS_HEIGHT - DIVIDER_SIZE
  const size = placement === 'overlay' ? 0 : clampSize(side ? layout.width : layout.height, placement, limit)
  const resize = (next: number) => {
    if (placement === 'overlay') return
    const extent = clampSize(next, placement, limit)
    onLayout(side ? { ...layout, width: extent } : { ...layout, height: extent })
  }
  const coordinate = (event: PointerEvent) => side ? event.clientX : event.clientY
  const move = (position: DockPosition) => {
    onLayout({ ...layout, position })
    setMoving(false)
  }
  return (
    <div ref={frame} className="vw-workspace-stage" data-dock={dockVisible ? placement : 'closed'} data-chat-open={chatOpen}
      style={{ '--vw-dock-extent': `${size}px` } as CSSProperties}>
      <div className="vw-workspace-canvas" aria-label={t('workspace.canvas')}>{canvas}</div>
      {dockVisible && placement !== 'overlay' && (
        <div className="vw-dock-separator" role="separator" aria-label={t('workspace.resize')}
          aria-orientation={side ? 'vertical' : 'horizontal'} aria-valuemin={SIZE_LIMITS[placement][0]}
          aria-valuemax={Math.min(SIZE_LIMITS[placement][1], limit)} aria-valuenow={Math.round(size)} tabIndex={0}
          onPointerDown={event => {
            if (event.button !== 0) return
            pointer.current = { id: event.pointerId, start: coordinate(event), extent: size }
            event.currentTarget.setPointerCapture(event.pointerId)
            event.preventDefault()
          }}
          onPointerMove={event => {
            const start = pointer.current
            if (start?.id === event.pointerId) resize(start.extent + start.start - coordinate(event))
          }}
          onLostPointerCapture={() => { pointer.current = undefined }}
          onKeyDown={event => {
            const delta = side
              ? { ArrowLeft: 16, ArrowRight: -16 }[event.key]
              : { ArrowUp: 16, ArrowDown: -16 }[event.key]
            if (delta === undefined) return
            event.preventDefault()
            resize(size + delta)
          }} />
      )}
      <aside className="vw-workspace-dock" aria-label={label} hidden={!dockVisible}>
        <div className="vw-dock-heading" draggable={dockVisible} onDragStart={event => {
          event.dataTransfer.setData('text/plain', 'zx-workbench-dock')
          event.dataTransfer.effectAllowed = 'move'
          setMoving(true)
        }} onDragEnd={() => setMoving(false)}>
          <strong>{label}</strong>
          <select className="vw-select vw-dock-position" aria-label={t('workspace.dockPosition')}
            value={layout.position} onChange={event => move(event.target.value === 'bottom' ? 'bottom' : 'right')}>
            <option value="right">{t('workspace.right')}</option>
            <option value="bottom">{t('workspace.bottom')}</option>
          </select>
          <button type="button" className="vw-btn vw-btn-ghost vw-icon-btn" aria-label={t('workspace.closePanel')} onClick={onClose}>×</button>
        </div>
        <div className="vw-dock-content">{dock}</div>
      </aside>
      {chat && (
        <aside ref={chatPanel} className="vw-chat-overlay" aria-label={t('workspace.chat')} aria-hidden={!chatOpen}
          onKeyDown={event => {
            if (event.key === 'Escape' && !event.defaultPrevented) onCloseChat()
          }}>
          <div className="vw-dock-heading">
            <strong>{t('workspace.chat')}</strong>
            <button type="button" className="vw-btn vw-btn-ghost vw-icon-btn" aria-label={t('workspace.closePanel')} onClick={onCloseChat}>×</button>
          </div>
          <div className="vw-chat-mount">{chat}</div>
        </aside>
      )}
      {moving && (['right', 'bottom'] as const).map(position => (
        <div key={position} className="vw-dock-drop" data-position={position}
          onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'move' }}
          onDrop={event => { event.preventDefault(); move(position) }}>{t(`workspace.${position}`)}</div>
      ))}
    </div>
  )
}
