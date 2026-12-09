import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import type { Lang } from '../i18n'
import { registry } from '../registry'
import { WorkbenchPage } from '../runtime/WorkbenchPage'
import { VW, kindColor } from '../runtime/BlockFrame'
import { FilterStore } from '../runtime/eventBus'
import { SchemaForm, text } from './SchemaForm'
import type { Page, WorkbenchDoc } from '../../shared/types'
import { duplicateBlock, moveBlock, pageTemplate, removeBlock, replaceSourceRows } from '../../shared/editing'
import type { TemplateScope } from '../../shared/editing'
import { api, ApiError } from '../api'
import type { WorkbenchReceipt } from '../sessionNavigation'
import { WorkspaceStage } from './WorkspaceStage'
import { WorkspaceData } from './WorkspaceData'
import { normalizeLayout, PRESET_PANES, WORKSPACE_PRESETS } from './workspaceLayout'
import type { DockPane, WorkspaceLayout, WorkspacePreset } from './workspaceLayout'
import { componentsForCategory } from './componentCategories'
import {
  BlockPropsPanel, DataBindingPanel, InteractionsPanel, PageSettingsPanel,
  SmallButton, Segmented, TextField,
} from './BuilderPanels'

export interface BuilderPageProps {
  lang: Lang
  t: (key: string) => string
  doc: WorkbenchDoc
  pageId: string
  selectedBlockId?: string
  receipt?: WorkbenchReceipt
  saving?: boolean
  filterStore: FilterStore
  onDocChange: (mutate: (doc: WorkbenchDoc) => WorkbenchDoc) => void
  onPageChange: (pageId: string) => void
  onBlockChange: (blockId: string | undefined) => void
  onAddComponent: (componentId: string) => void
  onReturnToSession?: () => void
  onSave: (fork?: boolean) => Promise<void>
  onOpenLatest: () => Promise<void>
  onOpenLibrary: () => void
  onImport: (file: File) => Promise<void>
  chat?: ReactNode
  generation?: { doc: WorkbenchDoc; onApply: () => void; onDismiss: () => void }
  onUndoGeneration?: () => void
}

type RightPanel = 'props' | 'style' | 'data' | 'events' | 'page'

function TabButton({ label, selected, onClick }: {
  label: string
  selected: boolean
  onClick: () => void
}): ReactElement {
  const [hover, setHover] = useState(false)
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        flex: '1 1 56px', border: 'none', cursor: 'pointer', padding: '8px 2px', fontSize: 11.5, fontFamily: 'inherit',
        background: hover && !selected ? VW.tile : 'transparent',
        color: selected ? VW.blue : hover ? VW.ink : VW.dim,
        borderBottom: selected ? `2px solid ${VW.blue}` : `2px solid ${hover ? VW.borderHover : 'transparent'}`,
        transition: 'background 0.15s ease, color 0.15s ease, border-color 0.15s ease',
      }}
    >
      {label}
    </button>
  )
}

export function BuilderPage(props: BuilderPageProps): ReactElement {
  const { lang, t, doc, pageId, selectedBlockId, onBlockChange, onPageChange } = props
  const [rightPanel, setRightPanel] = useState<RightPanel>('props')
  const [layout, setLayout] = useState<WorkspaceLayout>(() => {
    try { return normalizeLayout(JSON.parse(localStorage.getItem('zx-visual-workbench:layout') ?? 'null')) }
    catch { return normalizeLayout(null) }
  })
  const [preview, setPreview] = useState(layout.preset === 'present')
  const [dockPane, setDockPane] = useState<DockPane | undefined>(() => {
    const pane = PRESET_PANES[layout.preset]
    return pane === 'chat' ? undefined : pane
  })
  const [chatOpen, setChatOpen] = useState(false)
  const chatUsed = useRef(false)
  if (chatOpen) chatUsed.current = true
  const updateLayout = (value: WorkspaceLayout) => {
    setLayout(value)
    try { localStorage.setItem('zx-visual-workbench:layout', JSON.stringify(value)) } catch {}
  }
  const changePreset = (preset: WorkspacePreset) => {
    updateLayout({ ...layout, preset, position: preset === 'audit' ? 'bottom' : 'right' })
    const pane = PRESET_PANES[preset]
    setChatOpen(pane === 'chat' && props.chat !== undefined)
    setDockPane(pane === 'chat' ? undefined : pane)
    setPreview(preset === 'present')
  }
  const [layoutId, setLayoutId] = useState('')
  const [status, setStatus] = useState<{ text: string; error: boolean }>()
  const [revisionConflict, setRevisionConflict] = useState(false)
  const [templateScope, setTemplateScope] = useState<TemplateScope>()
  const [templateName, setTemplateName] = useState('')
  const [savingTemplate, setSavingTemplate] = useState(false)
  const [dataStatus, setDataStatus] = useState<{ text: string; error: boolean }>()
  const layoutComponents = useMemo(() => componentsForCategory(registry.all(), 'layout'), [])
  const page = doc.pages.find(entry => entry.id === pageId)
  const selectedIndex = page?.blocks.findIndex(block => block.id === selectedBlockId) ?? -1
  const selected = page?.blocks[selectedIndex]
  useEffect(() => {
    if (selectedBlockId !== undefined) setPreview(false)
    setDataStatus(undefined)
  }, [selectedBlockId])
  const update = props.onDocChange
  const updatePage = (mutate: (draft: Page) => Page) => {
    update(draft => ({ ...draft, pages: draft.pages.map(entry => entry.id === pageId ? mutate(entry) : entry) }))
  }
  const addComponent = (id: string) => {
    props.onAddComponent(id)
    setRightPanel('props')
    setPreview(false)
  }
  const save = async (fork = false) => {
    setStatus(undefined)
    try {
      await props.onSave(fork)
      setRevisionConflict(false)
      setStatus({ text: t('common.saveOk'), error: false })
    } catch (error) {
      if (error instanceof ApiError && error.code.endsWith('/revision-conflict')) setRevisionConflict(true)
      setStatus({ text: error instanceof Error ? error.message : String(error), error: true })
    }
  }
  const saveTemplate = async () => {
    if (templateScope === undefined || templateName.trim() === '' || savingTemplate) return
    setSavingTemplate(true)
    setStatus(undefined)
    try {
      const template = templateScope === 'group' ? pageTemplate(doc, pageId) : doc
      await api.saveTemplate(template, templateName.trim(), templateScope)
      setTemplateScope(undefined)
      setStatus({ text: t('builder.templateSaved'), error: false })
    } catch (error) {
      setStatus({ text: error instanceof Error ? error.message : String(error), error: true })
    } finally {
      setSavingTemplate(false)
    }
  }
  const properties = (
      <div className="vw-workspace-properties">
        <div style={{ display: 'flex', borderBottom: `1px solid ${VW.border}`, flexWrap: 'wrap' }}>
          {([['props', 'detail.config'], ['style', 'detail.style'], ['data', 'detail.data'], ['events', 'builder.interactions'], ['page', 'builder.filters']] as [RightPanel, string][]).map(([key, label]) => (
            <TabButton key={key} label={t(label)} selected={rightPanel === key} onClick={() => setRightPanel(key)} />
          ))}
        </div>
        <div style={{ padding: '8px 10px', minHeight: 0, overflowY: 'auto' }}>
          {selected === undefined && rightPanel !== 'page' && rightPanel !== 'events' && (
            <div style={{ color: VW.muted, fontSize: 11.5, lineHeight: 1.8, border: `1px dashed ${VW.border}`, borderRadius: 8, padding: '7px 8px', background: VW.tile }}>
              {t('builder.selectBlock')}
            </div>
          )}
          {selected !== undefined && rightPanel === 'props' && (
            <BlockPropsPanel t={t} lang={lang} block={selected} onUpdate={patch => updatePage(entry => ({ ...entry, blocks: entry.blocks.map(b => (b.id === selected.id ? { ...b, ...patch } : b)) }))} />
          )}
          {selected !== undefined && rightPanel === 'style' && (
            <SchemaForm
              schema={registry.get(selected.componentId)?.styleSchema ?? { type: 'object', properties: {} }}
              value={selected.style}
              lang={lang}
              onChange={style => updatePage(entry => ({ ...entry, blocks: entry.blocks.map(b => (b.id === selected.id ? { ...b, style } : b)) }))}
            />
          )}
          {selected !== undefined && rightPanel === 'props' && (
            <div style={{ marginTop: 14 }}>
              <SchemaForm
                schema={registry.get(selected.componentId)?.propsSchema ?? { type: 'object', properties: {} }}
                value={selected.props}
                lang={lang}
                onChange={nextProps => updatePage(entry => ({ ...entry, blocks: entry.blocks.map(b => (b.id === selected.id ? { ...b, props: nextProps } : b)) }))}
              />
            </div>
          )}
          {selected !== undefined && rightPanel === 'data' && (
            <div className="vw-col">
            <DataBindingPanel
              t={t}
              lang={lang}
              block={selected}
              sources={doc.dataSources}
              onUpdate={binding => updatePage(entry => ({ ...entry, blocks: entry.blocks.map(b => (b.id === selected.id ? { ...b, binding } : b)) }))}
            />
            {doc.dataSources.some(source => source.id === selected.binding.sourceId && source.kind === 'inline') && (
              <label className="vw-col">
                <span>{t('builder.loadData')}</span>
                <TextField type="file" accept=".json,application/json"
                  onChange={event => {
                    const file = event.currentTarget.files?.[0]
                    event.currentTarget.value = ''
                    if (file === undefined) return
                    void (async () => {
                      try {
                        const json = await file.text()
                        update(draft => replaceSourceRows(draft, selected.binding.sourceId, json))
                        setDataStatus({ text: t('builder.dataLoaded'), error: false })
                      } catch {
                        setDataStatus({ text: t('builder.invalidData'), error: true })
                      }
                    })()
                  }} />
              </label>
            )}
            {dataStatus && <div role={dataStatus.error ? 'alert' : 'status'}>{dataStatus.text}</div>}
            </div>
          )}
          {rightPanel === 'events' && (
            <InteractionsPanel
              t={t}
              doc={doc}
              page={page}
              onUpdate={interactions => update(draft => ({ ...draft, interactions }))}
            />
          )}
          {rightPanel === 'page' && (
            <PageSettingsPanel
              t={t}
              doc={doc}
              page={page}
              onPage={mutate => updatePage(mutate)}
              onTheme={theme => update(draft => ({ ...draft, theme }))}
            />
          )}
        </div>
      </div>
  )
  const candidatePage = props.generation?.doc.pages[0]
  const candidateStore = useMemo(() => new FilterStore(), [props.generation?.doc])
  const pages = (
    <div className="vw-page-strip" role="group" aria-label={t('builder.pages')}>
      {doc.pages.map(entry => <button type="button" className="vw-btn vw-btn-ghost" key={entry.id}
        aria-pressed={entry.id === pageId} onClick={() => onPageChange(entry.id)}>{entry.name}</button>)}
      {!preview && <button type="button" className="vw-btn vw-btn-ghost" onClick={() => {
        const id = `page-${crypto.randomUUID()}`
        update(draft => ({ ...draft, pages: [...draft.pages, { id, name: `${t('builder.page')} ${draft.pages.length + 1}`, layout: 'grid', blocks: [], filters: [] }] }))
        onPageChange(id)
      }}>{t('builder.addPage')}</button>}
    </div>
  )
  return (
    <div className="vw-workspace">
      <div className="vw-workspace-controls">
        {props.receipt && (
          <div className="vw-toolbar">
            {props.onReturnToSession && <SmallButton onClick={props.onReturnToSession}>{t('builder.backToSession')}</SmallButton>}
            <span className="vw-faint" title={props.receipt.revisionId}>{t('builder.sessionRevision')} {props.receipt.revisionId}</span>
          </div>
        )}
        <div className="vw-toolbar vw-document-tools">
          <TextField className="vw-project-name" value={doc.name} aria-label={t('builder.workbenchName')}
            onChange={event => { const name = event.target.value; update(draft => ({ ...draft, name })) }} />
          <Segmented options={[{ value: 'edit', label: t('builder.edit') }, { value: 'preview', label: t('builder.preview') }]}
            value={preview ? 'preview' : 'edit'} onChange={value => setPreview(value === 'preview')} />
          <button type="button" disabled={props.saving} className="vw-btn vw-btn-primary" onClick={() => void save()}>
            {t(props.receipt ? 'builder.saveRevision' : 'builder.save')}
          </button>
        </div>
        {!preview && page !== undefined && (
          <div className="vw-toolbar vw-workspace-options">
            <details className="vw-action-menu">
              <summary className="vw-btn vw-btn-ghost" aria-label={t('workspace.moreActions')} title={t('workspace.moreActions')}>⋯</summary>
              <div className="vw-action-menu-panel">
                <div className="vw-editor-actions" role="group" aria-label={t('builder.layoutTools')}>
                  <select className="vw-select" aria-label={t('builder.layoutTools')} value={layoutId}
                    onChange={event => setLayoutId(event.target.value)}>
                    <option value="">{t('builder.layoutTools')}</option>
                    {layoutComponents.map(definition => <option key={definition.id} value={definition.id}>{text(definition.name, lang)}</option>)}
                  </select>
                  <button type="button" className="vw-btn vw-btn-ghost" disabled={layoutId === ''}
                    onClick={() => addComponent(layoutId)}>{t('builder.addLayout')}</button>
                </div>
                <div className="vw-editor-actions" role="group" aria-label={t('builder.templateActions')}>
                  <button type="button" className="vw-btn vw-btn-ghost" disabled={page.blocks.length === 0 || savingTemplate}
                    onClick={event => { event.currentTarget.closest('details')?.removeAttribute('open'); setTemplateScope('group'); setTemplateName(page.name) }}>{t('builder.saveGroup')}</button>
                  <button type="button" className="vw-btn vw-btn-ghost" disabled={!doc.pages.some(entry => entry.blocks.length > 0) || savingTemplate}
                    onClick={event => { event.currentTarget.closest('details')?.removeAttribute('open'); setTemplateScope('workbench'); setTemplateName(doc.name) }}>{t('builder.saveTemplate')}</button>
                </div>
                {selected && !preview && page !== undefined && (
                  <div className="vw-editor-actions vw-selection-actions" role="group" aria-label={t('builder.selectedBlockActions')}>
                    <span>{selected.title || registry.get(selected.componentId)?.name[lang] || selected.componentId}</span>
                    <button type="button" className="vw-btn vw-btn-ghost" disabled={selectedIndex <= 0}
                      onClick={() => update(draft => moveBlock(draft, pageId, selected.id, -1))}>{t('builder.moveUp')}</button>
                    <button type="button" className="vw-btn vw-btn-ghost" disabled={selectedIndex >= page.blocks.length - 1}
                      onClick={() => update(draft => moveBlock(draft, pageId, selected.id, 1))}>{t('builder.moveDown')}</button>
                    <SmallButton onClick={() => {
                      const copy = duplicateBlock(doc, pageId, selected.id)
                      if (copy === undefined) return
                      update(() => copy.doc)
                      onBlockChange(copy.block.id)
                    }}>{t('builder.duplicate')}</SmallButton>
                    <SmallButton tone="danger" onClick={() => {
                      update(draft => removeBlock(draft, pageId, selected.id))
                      onBlockChange(undefined)
                    }}>{t('builder.delete')}</SmallButton>
                  </div>
                )}
              </div>
            </details>
          </div>
        )}
        {templateScope && !preview && (
          <form className="vw-toolbar" onSubmit={event => { event.preventDefault(); void saveTemplate() }}>
            <label htmlFor="vw-template-name">{t('builder.templateName')}</label>
            <TextField autoFocus id="vw-template-name" value={templateName} required maxLength={120}
              onChange={event => setTemplateName(event.target.value)} />
            <button type="submit" className="vw-btn vw-btn-primary" disabled={savingTemplate || templateName.trim() === ''}>{t('common.confirm')}</button>
            <button type="button" className="vw-btn vw-btn-ghost" disabled={savingTemplate}
              onClick={() => setTemplateScope(undefined)}>{t('common.cancel')}</button>
          </form>
        )}
        {status && <div role={status.error ? 'alert' : 'status'} style={{ color: status.error ? VW.orange : VW.dim }}>{status.text}</div>}
        {revisionConflict && (
          <div className="vw-toolbar" role="group" aria-label={t('builder.revisionActions')}>
            <button type="button" className="vw-btn vw-btn-primary" disabled={props.saving}
              onClick={() => void save(true)}>{t('builder.forkArtifact')}</button>
            <button type="button" className="vw-btn vw-btn-ghost" disabled={props.saving}
              onClick={() => void props.onOpenLatest().catch(error => {
                setStatus({ text: error instanceof Error ? error.message : String(error), error: true })
              })}>{t('builder.openLatest')}</button>
          </div>
        )}
        <div className="vw-workspace-tools" role="group" aria-label={t('workspace.controls')}>
          <select className="vw-select" value={layout.preset} aria-label={t('workspace.preset')}
            onChange={event => changePreset(event.target.value as WorkspacePreset)}>
            {WORKSPACE_PRESETS.map(preset => <option value={preset} key={preset}>{t(`workspace.${preset}`)}</option>)}
          </select>
          {(['chat', 'properties', 'data'] as const).filter(pane => pane !== 'chat' || props.chat).map(pane => (
            <button type="button" className="vw-btn vw-btn-ghost" key={pane} aria-pressed={pane === 'chat' ? chatOpen : dockPane === pane}
              onClick={() => {
                if (pane === 'chat') {
                  setChatOpen(!chatOpen)
                  return
                }
                setChatOpen(false)
                setDockPane(dockPane === pane ? undefined : pane)
                if (pane === 'properties') setPreview(false)
              }}>{t(`workspace.${pane}`)}</button>
          ))}
        </div>
        {pages}
        {props.generation && <div className="vw-generation-strip" role="status">
          <strong>{t('workspace.generationReady')}</strong>
          <button type="button" className="vw-btn vw-btn-primary" onClick={props.generation.onApply}>{t('workspace.applyGeneration')}</button>
          <button type="button" className="vw-btn vw-btn-ghost" onClick={props.generation.onDismiss}>{t('common.cancel')}</button>
        </div>}
        {!props.generation && props.onUndoGeneration && <div className="vw-generation-strip vw-undo-strip">
          <button type="button" className="vw-btn vw-btn-ghost" onClick={props.onUndoGeneration}>{t('workspace.undoGeneration')}</button>
        </div>}
      </div>
      <WorkspaceStage t={t} label={dockPane ? t(`workspace.${dockPane}`) : ''} layout={layout}
        onLayout={updateLayout} dockVisible={dockPane !== undefined} onClose={() => setDockPane(undefined)}
        chatOpen={chatOpen} onCloseChat={() => setChatOpen(false)} chat={chatUsed.current ? props.chat : undefined}
        canvas={candidatePage && props.generation
          ? <WorkbenchPage infinite lang={lang} doc={props.generation.doc} page={candidatePage} filterStore={candidateStore} />
          : page && <>
              <WorkbenchPage infinite lang={lang} doc={doc} page={page} editing={!preview} selectedBlockId={selectedBlockId} filterStore={props.filterStore}
                onNavigatePage={id => { if (doc.pages.some(entry => entry.id === id)) onPageChange(id) }}
                onSelectBlock={preview ? undefined : onBlockChange}
                onBlockPositionsChange={positions => {
                  const byId = new Map(positions.map(position => [position.id, position]))
                  updatePage(entry => ({
                    ...entry, positioning: 'freeform',
                    blocks: entry.blocks.map(block => {
                      const position = byId.get(block.id)
                      return position ? { ...block, x: position.x, y: position.y } : block
                    }),
                  }))
                }} />
              {page.blocks.length === 0 && <div className="vw-blank-canvas">
                <strong>{t('workspace.blank')}</strong>
                <div className="vw-workspace-tools">
                  <button type="button" className="vw-btn vw-btn-primary" onClick={props.onOpenLibrary}>{t('workspace.library')}</button>
                  <button type="button" className="vw-btn vw-btn-ghost" onClick={() => setDockPane('data')}>{t('workspace.data')}</button>
                </div>
              </div>}
            </>}
        dock={<>
          {dockPane === 'properties' && properties}
          {dockPane === 'data' && <WorkspaceData t={t} sources={doc.dataSources} selected={selected} filters={props.filterStore} onImport={props.onImport} />}
        </>} />
    </div>
  )
}
