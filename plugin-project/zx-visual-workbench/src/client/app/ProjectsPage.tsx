/**
 * Project management page: create, open, duplicate, delete, revision history
 * with restore, publishing, config import/export, and React plugin project
 * export as a ZIP download.
 */

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import type { Lang } from '../i18n'
import { api } from '../api'
import type { TemplateMeta } from '../api'
import type { TemplateScope } from '../../shared/editing'
import { loadSessionWorkbench, type WorkbenchOpen, type WorkbenchReceipt } from '../sessionNavigation'
import type { ProjectMeta, ProjectRevision, WorkbenchDoc } from '../../shared/types'
import { VW } from '../runtime/BlockFrame'
import { SmallButton, MiniButton, Badge, SectionTitle } from './BuilderPanels'
import { downloadZip } from './zip'

export interface ProjectsPageProps {
  lang: Lang
  t: (key: string) => string
  canApplyTemplate: boolean
  sessionId?: string
  onOpenSessionDoc: (open: WorkbenchOpen) => void
  onOpenDoc: (doc: WorkbenchDoc) => void
  onNew: () => void
  onApplyTemplate: (doc: WorkbenchDoc, scope: TemplateScope) => void
}

type StatusTone = 'muted' | 'ok' | 'error'

export function ProjectsPage({ t, canApplyTemplate, sessionId, onOpenSessionDoc, onOpenDoc, onNew, onApplyTemplate }: ProjectsPageProps): ReactElement {
  const [projects, setProjects] = useState<ProjectMeta[]>([])
  const [templates, setTemplates] = useState<TemplateMeta[]>([])
  const [revisions, setRevisions] = useState<ProjectRevision[]>([])
  const [historyFor, setHistoryFor] = useState<string | undefined>(undefined)
  const [status, setStatus] = useState<{ text: string; tone: StatusTone }>({ text: '', tone: 'muted' })
  const [publishedIds, setPublishedIds] = useState<ReadonlySet<string>>(new Set())
  const refresh = useCallback(async () => {
    try {
      const [projects, templates] = await Promise.all([api.listProjects(), api.listTemplates()])
      setProjects(projects)
      setTemplates(templates)
    } catch (error) {
      setStatus({ text: error instanceof Error ? error.message : String(error), tone: 'error' })
    }
  }, [])
  useEffect(() => { void refresh() }, [refresh])
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 7, maxWidth: 980 }}>
      <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap' }}>
        <h2 style={{ color: VW.ink, fontSize: 14, fontWeight: 650, margin: 0 }}>{t('nav.projects')}</h2>
        <SmallButton tone="primary" onClick={onNew}>{t('projects.new')}</SmallButton>
        <span style={{ color: status.tone === 'error' ? VW.orange : status.tone === 'ok' ? VW.green : VW.dim, fontSize: 11 }}>{status.text}</span>
      </div>
      {sessionId && <SessionWorkbenches key={sessionId} sessionId={sessionId} t={t} onOpen={onOpenSessionDoc} />}
      {templates.length > 0 && (
        <div style={{ background: VW.surface, border: `1px solid ${VW.border}`, borderRadius: 10, padding: '7px 8px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <SectionTitle color={VW.purple} icon="grid">{t('projects.templates')}</SectionTitle>
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            {templates.map(template => {
              const load = async (apply: boolean) => {
                try {
                  const doc = await api.seedTemplate(template.id)
                  if (apply) onApplyTemplate(doc, template.kind ?? 'workbench')
                  else onOpenDoc({ ...doc, id: `wb-${crypto.randomUUID()}`, templateId: template.id, updatedAt: '' })
                } catch (error) {
                  setStatus({ text: error instanceof Error ? error.message : String(error), tone: 'error' })
                }
              }
              return <TemplateCard key={template.id} template={template} t={t} onOpen={() => load(false)}
                onApply={canApplyTemplate ? () => load(true) : undefined} />
            })}
          </div>
        </div>
      )}
      <div style={{ background: VW.surface, border: `1px solid ${VW.border}`, borderRadius: 10, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
          <thead>
            <tr style={{ color: VW.dim, fontSize: 11, textAlign: 'left', background: VW.tile }}>
              <th style={{ padding: '6px 8px', fontWeight: 600, borderBottom: `1px solid ${VW.border}` }}>名称</th>
              <th style={{ padding: '6px 8px', fontWeight: 600, borderBottom: `1px solid ${VW.border}` }}>状态</th>
              <th style={{ padding: '6px 8px', fontWeight: 600, borderBottom: `1px solid ${VW.border}` }}>版本</th>
              <th style={{ padding: '6px 8px', fontWeight: 600, borderBottom: `1px solid ${VW.border}` }}>{t('projects.updated')}</th>
              <th style={{ padding: '6px 8px', fontWeight: 600, borderBottom: `1px solid ${VW.border}` }}>版本数</th>
              <th style={{ padding: '6px 8px', fontWeight: 600, borderBottom: `1px solid ${VW.border}` }}>操作</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((project, index) => (
              <ProjectRow
                key={project.id}
                project={project}
                t={t}
                striped={index % 2 === 1}
                published={publishedIds.has(project.id)}
                onOpen={async () => onOpenDoc(await api.getProject(project.id))}
                onCopy={async () => {
                  await api.duplicateProject(project.id, `${project.id}-copy-${Date.now().toString(36)}`, `${project.name} 副本`)
                  await refresh()
                }}
                onHistory={async () => {
                  setHistoryFor(project.id)
                  setRevisions(await api.listRevisions(project.id))
                }}
                onPublish={async () => {
                  await api.publish(project.id, `${project.version}`)
                  setPublishedIds(prev => new Set(prev).add(project.id))
                  setStatus({ text: `${project.name} ${t('projects.publish')} ✓`, tone: 'ok' })
                }}
                onExport={async () => {
                  const files = await api.exportProject(project.id)
                  downloadZip(`${project.id}-plugin-project.zip`, files)
                }}
                onDelete={async () => {
                  await api.deleteProject(project.id)
                  await refresh()
                }}
              />
            ))}
            {projects.length === 0 && (
              <tr><td colSpan={6} style={{ padding: 24, color: VW.muted, fontSize: 11.5, textAlign: 'center' }}>{t('common.empty')}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {historyFor !== undefined && (
        <div style={{ background: VW.surface, border: `1px solid ${VW.border}`, borderRadius: 10, padding: '7px 8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <SectionTitle color={VW.teal} icon="rows">{t('projects.history')}</SectionTitle>
            <span style={{ marginLeft: 'auto' }}>
              <MiniButton label="✕" onClick={() => setHistoryFor(undefined)} />
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 8 }}>
            {[...revisions].reverse().map(revision => (
              <RevisionRow
                key={revision.id}
                revision={revision}
                t={t}
                onRestore={async () => {
                  const doc = await api.restoreRevision(revision.projectId, revision.id)
                  onOpenDoc(doc)
                }}
              />
            ))}
            {revisions.length === 0 && <div style={{ color: VW.muted, fontSize: 11.5 }}>{t('common.empty')}</div>}
          </div>
        </div>
      )}
    </div>
  )
}

function SessionWorkbenches({ sessionId, t, onOpen }: {
  sessionId: string
  t: (key: string) => string
  onOpen: (open: WorkbenchOpen) => void
}): ReactElement {
  const titleId = useId()
  const [receipts, setReceipts] = useState<WorkbenchReceipt[]>()
  const [error, setError] = useState<string>()
  const [opening, setOpening] = useState(false)
  const controller = useRef<AbortController>()
  useEffect(() => {
    const operation = new AbortController()
    controller.current = operation
    void api.listSessionWorkbenches(sessionId, operation.signal).then(workbenches => {
      if (!operation.signal.aborted) setReceipts(workbenches)
    }, error => {
      if (!operation.signal.aborted) setError(error instanceof Error ? error.message : String(error))
    })
    return () => operation.abort()
  }, [sessionId])
  const open = async (receipt: WorkbenchReceipt) => {
    const signal = controller.current?.signal
    if (!signal || signal.aborted || opening) return
    setOpening(true)
    setError(undefined)
    try {
      const next = await loadSessionWorkbench(receipt, fetch, signal)
      if (!signal.aborted) onOpen(next)
    } catch (error) {
      if (!signal.aborted) setError(error instanceof Error ? error.message : String(error))
    } finally {
      if (!signal.aborted) setOpening(false)
    }
  }
  return (
    <section className="vw-col vw-editor-surface" aria-labelledby={titleId} style={{ padding: '7px 8px' }}>
      <h3 className="vw-section-title" id={titleId} style={{ margin: 0 }}>{t('projects.sessionResults')}</h3>
      {error && <div className="vw-faint" role="alert">{error}</div>}
      {receipts === undefined && !error && <div className="vw-faint" role="status">{t('projects.loadingResults')}</div>}
      {receipts?.length === 0 && <div className="vw-faint">{t('projects.noSessionResults')}</div>}
      {receipts && receipts.length > 0 && (
        <div className="vw-palette-list">
          {receipts.map(receipt => (
            <button className="vw-btn vw-btn-ghost" type="button" title={receipt.revisionId}
              key={receipt.artifactId} style={{ textAlign: 'left', justifyContent: 'flex-start' }} disabled={opening}
              onClick={() => void open(receipt)}>
              {receipt.title}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

function TemplateCard({ template, t, onOpen, onApply }: {
  template: TemplateMeta
  t: (key: string) => string
  onOpen: () => Promise<void>
  onApply?: () => Promise<void>
}): ReactElement {
  const [loading, setLoading] = useState(false)
  const run = async (action: () => Promise<void>) => {
    if (loading) return
    setLoading(true)
    try { await action() } finally { setLoading(false) }
  }
  return (
    <article className="vw-card" style={{ flex: '1 1 220px', maxWidth: 310 }}>
      <div className="vw-card-title">{template.name}</div>
      <div className="vw-faint">{t(template.kind === 'group' ? 'projects.groupTemplate' : 'projects.workbenchTemplate')}</div>
      {template.description && <div className="vw-desc">{template.description}</div>}
      <div className="vw-editor-actions">
        <button type="button" className="vw-btn vw-btn-ghost" disabled={loading} onClick={() => void run(onOpen)}>
          {t('projects.newFromTemplate')}
        </button>
        {onApply && <button type="button" className="vw-btn vw-btn-primary" disabled={loading} onClick={() => void run(onApply)}>
          {t('projects.applyTemplate')}
        </button>}
      </div>
    </article>
  )
}

function ProjectRow({ project, t, striped, published, onOpen, onCopy, onHistory, onPublish, onExport, onDelete }: {
  project: ProjectMeta
  t: (key: string) => string
  striped: boolean
  published: boolean
  onOpen: () => void | Promise<void>
  onCopy: () => void | Promise<void>
  onHistory: () => void | Promise<void>
  onPublish: () => void | Promise<void>
  onExport: () => void | Promise<void>
  onDelete: () => void | Promise<void>
}): ReactElement {
  const [hover, setHover] = useState(false)
  return (
    <tr
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        background: hover ? VW.tileHover : striped ? VW.tile : 'transparent',
        color: VW.muted,
        transition: 'background 0.15s ease',
      }}
    >
      <td style={{ padding: '6px 8px', borderBottom: `1px solid ${VW.border}`, maxWidth: 220 }}>
        <div title={project.name} style={{ color: VW.ink, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{project.name}</div>
        <div title={project.description} style={{ color: VW.dim, fontSize: 10.5, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflowWrap: 'anywhere' }}>{project.description}</div>
      </td>
      <td style={{ padding: '6px 8px', borderBottom: `1px solid ${VW.border}` }}>
        <Badge color={published ? VW.green : VW.amber}>{published ? '发布' : '草稿'}</Badge>
      </td>
      <td style={{ padding: '6px 8px', borderBottom: `1px solid ${VW.border}` }}>
        <Badge>{project.version}</Badge>
      </td>
      <td style={{ padding: '6px 8px', borderBottom: `1px solid ${VW.border}`, color: VW.dim }}>{project.updatedAt.slice(0, 16).replace('T', ' ')}</td>
      <td style={{ padding: '6px 8px', borderBottom: `1px solid ${VW.border}` }}>{project.revisionCount}</td>
      <td style={{ padding: '6px 8px', borderBottom: `1px solid ${VW.border}` }}>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          <MiniButton label={t('projects.open')} onClick={onOpen} />
          <MiniButton label={t('projects.copy')} onClick={onCopy} />
          <MiniButton label={t('projects.history')} onClick={onHistory} />
          <MiniButton label={t('projects.publish')} onClick={onPublish} />
          <MiniButton label={t('projects.export')} onClick={onExport} />
          <MiniButton tone="danger" label={t('projects.delete')} onClick={onDelete} />
        </div>
      </td>
    </tr>
  )
}

function RevisionRow({ revision, t, onRestore }: {
  revision: ProjectRevision
  t: (key: string) => string
  onRestore: () => void | Promise<void>
}): ReactElement {
  const [hover, setHover] = useState(false)
  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 7,
        borderBottom: `1px solid ${VW.border}`, padding: '5px 8px', borderRadius: 6,
        background: hover ? VW.tile : 'transparent',
        transition: 'background 0.15s ease',
      }}
    >
      <code style={{ color: VW.dim, fontSize: 10.5 }}>{revision.createdAt.slice(0, 19).replace('T', ' ')}</code>
      <span title={revision.label} style={{ color: VW.ink, fontSize: 12, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{revision.label}</span>
      <MiniButton label={t('projects.restore')} onClick={onRestore} />
    </div>
  )
}
