import { useId, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import type { WorkbenchDoc } from '../../shared/types'
import type { TemplateScope } from '../../shared/editing'
import { api } from '../api'
import type { TemplateMeta } from '../api'

export function FloatingLibrary({ t, children, onClose, onBack, onApplyTemplate }: {
  t: (key: string) => string
  children: ReactNode
  onClose: () => void
  onBack?: () => void
  onApplyTemplate: (doc: WorkbenchDoc, scope: TemplateScope) => void
}): ReactElement {
  const [templates, setTemplates] = useState<TemplateMeta[]>()
  const [showTemplates, setShowTemplates] = useState(false)
  const [busy, setBusy] = useState<string>()
  const [error, setError] = useState<string>()
  const title = useId()
  const viewTemplates = () => {
    setShowTemplates(true)
    if (templates || busy) return
    setBusy('list')
    setError(undefined)
    void api.listTemplates().then(setTemplates, cause => {
      setError(cause instanceof Error ? cause.message : String(cause))
    }).finally(() => setBusy(undefined))
  }
  const insert = (item: TemplateMeta) => {
    setBusy(item.id)
    setError(undefined)
    void api.seedTemplate(item.id).then(doc => onApplyTemplate(doc, item.kind ?? 'workbench'), cause => {
      setError(cause instanceof Error ? cause.message : String(cause))
    }).finally(() => setBusy(undefined))
  }
  return (
    <aside role="region" aria-labelledby={title} className="vw-floating-library"
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.stopPropagation()
          onClose()
        }
      }}>
      <div className="vw-dock-heading vw-library-heading">
        <strong id={title}>{t('workspace.library')}</strong>
        <div className="vw-workspace-tools">
          {onBack && <button type="button" className="vw-btn vw-btn-ghost" onClick={onBack}>{t('workspace.backToLibrary')}</button>}
          <button type="button" className="vw-btn vw-btn-ghost vw-icon-btn"
            aria-label={t('workspace.closeLibrary')} title={t('workspace.closeLibrary')} onClick={onClose}>‹</button>
        </div>
      </div>
      {!onBack && <div className="vw-library-switch">
        <button type="button" className="vw-btn vw-btn-ghost" aria-pressed={!showTemplates} onClick={() => setShowTemplates(false)}>{t('workspace.components')}</button>
        <button type="button" className="vw-btn vw-btn-ghost" aria-pressed={showTemplates} onClick={viewTemplates}>{t('workspace.templates')}</button>
      </div>}
      <div className="vw-library-body">
        {(!showTemplates || onBack) ? children : (
          <div className="vw-library-templates">
            {error && <div role="alert">{error}</div>}
            {busy === 'list' && <div role="status">{t('workspace.loadingTemplates')}</div>}
            {templates?.length === 0 && <div>{t('common.empty')}</div>}
            {templates?.map(item => (
              <div key={item.id} className="vw-library-template">
                <div><strong>{item.name}</strong>{item.description && <p>{item.description}</p>}</div>
                <button type="button" className="vw-btn vw-btn-ghost" disabled={busy !== undefined}
                  onClick={() => insert(item)} aria-label={`${t('catalog.addToCanvas')} · ${item.name}`}>{t('catalog.addToCanvas')}</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  )
}
