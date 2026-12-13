import { useEffect, useRef, type ReactElement } from 'react'
import { makeT, type Lang } from '../i18n'

interface DraftAction {
  label: string
  execute: () => void
  disabled?: boolean
  current?: boolean
}

export function DraftActions({ label, trigger, actions, disabled, align = 'end' }: {
  label: string
  trigger: string
  actions: readonly DraftAction[]
  disabled?: boolean
  align?: 'start' | 'end'
}): ReactElement {
  const disclosure = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    function dismiss(event: PointerEvent) {
      const menu = disclosure.current
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [])
  function close() {
    const menu = disclosure.current
    if (!menu?.open) return
    menu.open = false
    menu.querySelector('summary')?.focus()
  }
  return <details className="vw-draft-actions-menu" data-align={align} ref={disclosure}
    onKeyDown={event => {
      if (event.key !== 'Escape' || !disclosure.current?.open) return
      event.stopPropagation()
      close()
    }}>
    <summary aria-label={label} title={label} aria-disabled={disabled || undefined}
      onClick={event => { if (disabled) event.preventDefault() }}>
      <span aria-hidden="true">{trigger}</span>
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </summary>
    <div className="vw-draft-actions-list" role="group" aria-label={label}>
      {actions.map(action => <button key={action.label} type="button" disabled={action.disabled}
        aria-pressed={action.current} onClick={() => { close(); action.execute() }}>
        <span>{action.label}</span>
        {action.current && <span aria-hidden="true">✓</span>}
      </button>)}
    </div>
  </details>
}

export function DraftZoom({ lang, scale, view, disabled, onFit, onZoom }: {
  lang: Lang
  scale: number
  view: 'width' | 'page' | number
  disabled?: boolean
  onFit: (view: 'width' | 'page' | 1) => void
  onZoom: (factor: number) => void
}): ReactElement {
  const t = makeT(lang)
  const percent = scale > 0 ? `${Math.round(scale * 100)}%` : '—'
  return <DraftActions label={t('draft.viewTools')} trigger={percent} disabled={disabled || !scale} actions={[
    { label: t('draft.fitWidth'), execute: () => onFit('width'), current: view === 'width' },
    { label: t('draft.fitPage'), execute: () => onFit('page'), current: view === 'page' },
    { label: t('draft.resetZoom'), execute: () => onFit(1), current: view === 1 },
    { label: t('draft.zoomIn'), execute: () => onZoom(1.25), disabled: scale >= 3 },
    { label: t('draft.zoomOut'), execute: () => onZoom(0.8), disabled: scale <= 0.16 },
  ]} />
}
