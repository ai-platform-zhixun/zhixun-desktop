import { useEffect, useRef, useState } from 'react'
import type { WorktableKey } from './locales'

const storage = 'dsh.worktable.order.v1'
const changed = 'dsh-worktable:order'
type Entry = { id: string; name: WorktableKey; icon: React.ReactNode }
type Translate = (key: WorktableKey) => string
let current: string[] | undefined
function read() {
  if (!current) {
    try {
      const data: unknown = JSON.parse(localStorage.getItem(storage) || '[]')
      if (Array.isArray(data)) current = Array.from(new Set(data.filter(id => typeof id === 'string' && id.length < 100 && !id.startsWith('zx-office/'))))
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
  const ids = [...new Set([...order, ...base.map(item => item.id)])]
  const items = ids.flatMap(id => base.filter(item => item.id === id))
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
  return { items, move }
}

export function Arrange({ model, t, close }: { model: ReturnType<typeof useOrder>; t: Translate; close(): void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const drag = useRef('')
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  const { items, move } = model
  return <dialog className="dsh-wt_orderDialog" ref={dialog} aria-label={t('published.manage')} onCancel={close}>
    <div><strong>{t('published.manage')}</strong><button title={t('published.done')} onClick={close}>✓</button></div>
    <small>{t('published.hint')}</small>
    {items.map(({ id, name, icon }, index) => <div key={id} draggable onDragStart={e => {
      drag.current = id
      e.dataTransfer.setData('text/plain', id)
    }} onDragEnd={() => { drag.current = '' }} onDragOver={e => e.preventDefault()}
      onDrop={e => { e.preventDefault(); move(drag.current, id); drag.current = '' }}>
      <span aria-hidden>⠿</span>{icon}<span className="dsh-wt_itemName">{t(name)}</span>
      <button title={t('published.top') + t(name)} disabled={!index} onClick={() => move(id, items[0].id)}>⤒</button>
      <button title={t('published.up') + t(name)} disabled={!index} onClick={() => move(id, items[index - 1].id)}>↑</button>
      <button title={t('published.down') + t(name)} disabled={index === items.length - 1} onClick={() => move(id, items[index + 1].id)}>↓</button>
    </div>)}
    <div><button onClick={() => write([])}>{t('published.reset')}</button><button onClick={close}>{t('published.done')}</button></div>
  </dialog>
}
