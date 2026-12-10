import type { ReactElement, ReactNode } from 'react'

/** Renders the shared layout for a work, template, or component card. */
export function GalleryCardContent({ title, heading: Heading = 'h2', kind, preview, description, detailLabel, detailInHeader = false, selection, onOpen }: {
  title: string
  heading?: 'h2' | 'h3'
  kind?: string
  preview: ReactNode
  description?: string
  detailLabel: string
  detailInHeader?: boolean
  selection?: { checked: boolean; label: string; onChange: () => void }
  onOpen: () => void
}): ReactElement {
  const detail = (
    <button type="button" className="vw-gallery-button vw-gallery-card-detail" aria-haspopup="dialog" onClick={onOpen}>
      {detailLabel}{!detailInHeader && <span aria-hidden="true">›</span>}
    </button>
  )
  return (
    <>
      <header className="vw-gallery-card-heading" data-detail-in-header={detailInHeader}>
        {selection && <input type="checkbox" checked={selection.checked} aria-label={selection.label} onChange={selection.onChange} />}
        <Heading title={title}>{title}</Heading>
        {detailInHeader && detail}
      </header>
      {preview}
      {!detailInHeader && <footer className="vw-gallery-card-footer">
        {(kind || description) && <p title={description}>
          {kind && <><span className="vw-gallery-kind">{kind}</span>{' '}</>}
          {description}
        </p>}
        {detail}
      </footer>}
    </>
  )
}
