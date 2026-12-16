import { useEffect, useId, useRef } from 'react'
import type { ReactElement, ReactNode } from 'react'

export function GalleryDetails({ title, description, closeLabel, children, actions, onClose, closeDisabled = false }: {
  title: string
  description: string
  closeLabel: string
  children: ReactNode
  actions?: ReactNode
  onClose: () => void
  closeDisabled?: boolean
}): ReactElement {
  const node = useRef<HTMLDialogElement>(null)
  const label = useId()
  useEffect(() => {
    const dialog = node.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => { dialog?.close() }
  }, [])
  const close = () => {
    if (closeDisabled) return
    node.current?.close()
    onClose()
  }
  return (
    <dialog ref={node} className="vw-gallery-details" aria-labelledby={label} onCancel={event => {
      event.preventDefault()
      close()
    }}>
      <div className="vw-gallery-details-frame">
        <header>
          <div>
            <h2 id={label}>{title}</h2>
            <p>{description}</p>
          </div>
          <button type="button" className="vw-gallery-button" aria-label={closeLabel} title={closeLabel} autoFocus disabled={closeDisabled} onClick={close}>×</button>
        </header>
        <div className="vw-gallery-details-scroll" tabIndex={0} role="region" aria-labelledby={label}>
          {children}
        </div>
        {actions && <footer className="vw-gallery-template-action vw-gallery-preview-actions">{actions}</footer>}
      </div>
    </dialog>
  )
}
