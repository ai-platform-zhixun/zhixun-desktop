import { useEffect, useRef, useState } from 'react'
import type { WorktableKey } from './locales'

export const shortcuts = ['docs', 'sheets', 'slides', 'templates'] as const
const storage = 'dsh.worktable.order.v1'
const changed = 'dsh-worktable:order'
const idFor = (page: string) => 'zx-office/' + page
type Entry = { id: string; name: WorktableKey; icon: React.ReactNode }
type Translate = (key: WorktableKey) => string
export const destinations: Entry[] = shortcuts.map((page, i) => ({
  id: idFor(page), name: ('published.' + page) as WorktableKey,
  icon: <span aria-hidden className="dsh-wt_pinIcon" style={{ background: ['#326adc','#13815c','#cb512c','#6650bb'][i] }}>{['W','X','P','▦'][i]}</span>,
}))
let current: string[] | undefined
function read() {
  if (!current) {
    try {
      const data: unknown = JSON.parse(localStorage.getItem(storage) || '[]')
      if (Array.isArray(data)) current = Array.from(new Set(data.filter(id => typeof id === 'string' && id.length < 100)))
    } catch { /* Memory-only mode when storage is disabled. */ }
  }
  return current ||= []
}
function write(order: string[]) {
  current = order
  try { localStorage.setItem(storage, JSON.stringify(order)) } catch { /* Keep the live order. */ }
  window.dispatchEvent(new Event(changed))
}
export function useOrder(base: Entry[]) {
  const [order, setOrder] = useState(read)
  const enabled = base.some(item => item.id === 'zx-office')
  const available = enabled ? destinations : []
  const ids = [...new Set([...order, ...base.map(item => item.id)])]
  const items = ids.flatMap(id => [...base, ...available].filter(item => item.id === id))
  function pin(id: string) {
    if (!available.some(item => item.id === id)) return
    write(order.includes(id) ? ids.filter(v => v !== id) : [id, ...ids])
  }
  function move(from: string, to: string) {
    const visible = items.map(item => item.id)
    if (!visible.includes(from) || !visible.includes(to) || from === to) return
    const index = visible.indexOf(to)
    visible.splice(visible.indexOf(from), 1)
    visible.splice(index, 0, from)
    write([...visible, ...ids.filter(id => !visible.includes(id))])
  }
  useEffect(() => {
    const sync = () => setOrder(read())
    window.addEventListener(changed, sync)
    sync()
    return () => window.removeEventListener(changed, sync)
  }, [])
  useEffect(() => {
    // Both rail and expanded lists may be mounted. Handle each request once.
    const request = (e: Event) => {
      if (!(e instanceof CustomEvent) || !enabled || e.defaultPrevented) return
      const page = e.detail?.page
      if (!shortcuts.includes(page)) return
      e.preventDefault()
      const id = idFor(page)
      if (e.detail.toggle) pin(id)
      e.detail.pinned = read().includes(id)
    }
    window.addEventListener('zx-office:shortcut', request)
    return () => window.removeEventListener('zx-office:shortcut', request)
  })
  return { items, available, pin, move }
}

export function Arrange({ model, t, close }: { model: ReturnType<typeof useOrder>; t: Translate; close(): void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const drag = useRef('')
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  const { items, available, pin, move } = model
  const free = available.filter(v => !items.some(item => item.id === v.id))
  return <dialog className="dsh-wt_orderDialog" ref={dialog} aria-label={t('published.manage')} onCancel={close}>
    <div><strong>{t('published.manage')}</strong><button title={t('published.done')} onClick={close}>✓</button></div>
    <small>{t('published.hint')}</small>
    {items.map(({ id, name, icon }, index) => <div key={id} draggable onDragStart={e => {
      drag.current = id
      e.dataTransfer.setData('text/plain', id)
    }} onDragEnd={() => { drag.current = '' }} onDragOver={e => e.preventDefault()}
      onDrop={e => { e.preventDefault(); move(drag.current, id); drag.current = '' }}>
      <span aria-hidden>⠿</span>{icon}<span className="dsh-wt_itemName">{t(name)}</span>
      {available.some(item => item.id === id) && <button title={t('published.unpin') + t(name)} onClick={() => pin(id)}>−</button>}
      <button title={t('published.top') + t(name)} disabled={!index} onClick={() => move(id, items[0].id)}>⤒</button>
      <button title={t('published.up') + t(name)} disabled={!index} onClick={() => move(id, items[index - 1].id)}>↑</button>
      <button title={t('published.down') + t(name)} disabled={index === items.length - 1} onClick={() => move(id, items[index + 1].id)}>↓</button>
    </div>)}
    {free.length > 0 && <div>{free.map(item => <button key={item.id} onClick={() => pin(item.id)}>＋{t(item.name)}</button>)}</div>}
    <div><button onClick={() => write([])}>{t('published.reset')}</button><button onClick={close}>{t('published.done')}</button></div>
  </dialog>
}
