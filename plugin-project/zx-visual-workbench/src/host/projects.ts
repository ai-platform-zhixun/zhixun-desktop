/**
 * Project store: workbench documents, revision history, publishing, and
 * template seeding. Revisions are append-only JSON files per project.
 */

import type { ProjectMeta, ProjectRevision, WorkbenchDoc } from '../shared/types'
import type { StorageRoot } from './storage'
import { readJson, writeJson } from './storage'

export interface StoreLimits {
  maxRevisions: number
  maxDocumentBytes: number
}

export class ProjectStore {
  constructor(private readonly storage: StorageRoot, private readonly limits: StoreLimits) {}

  private projectPath(id: string, file: string): string {
    if (id === '' || id === '.' || id === '..') throw new StoreError('bad-request', '项目 ID 无效。')
    return `projects/${encodeURIComponent(id)}/${file}`
  }

  async list(): Promise<ProjectMeta[]> {
    const ids = await this.storage.list('projects')
    const metas: ProjectMeta[] = []
    for (const id of ids) {
      const meta = await readJson<ProjectMeta>(this.storage, `projects/${id}/meta.json`)
      if (meta !== undefined) metas.push(meta)
    }
    return metas.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
  }

  async get(id: string): Promise<WorkbenchDoc | undefined> {
    return readJson<WorkbenchDoc>(this.storage, this.projectPath(id, 'doc.json'))
  }

  async save(doc: WorkbenchDoc, revisionLabel: string): Promise<ProjectMeta> {
    const size = JSON.stringify(doc).length
    if (size > this.limits.maxDocumentBytes) {
      throw new StoreError('document-too-large', `document is ${String(size)} bytes`)
    }
    const now = new Date().toISOString()
    const saved: WorkbenchDoc = { ...doc, updatedAt: now }
    await writeJson(this.storage, this.projectPath(doc.id, 'doc.json'), saved)
    const revisions = await this.revisions(doc.id)
    revisions.push({ id: `${String(Date.now())}-${String(revisions.length)}`, projectId: doc.id, label: revisionLabel, createdAt: now, doc: saved })
    while (revisions.length > this.limits.maxRevisions) revisions.shift()
    await writeJson(this.storage, this.projectPath(doc.id, 'revisions.json'), revisions)
    const meta: ProjectMeta = {
      id: saved.id,
      name: saved.name,
      description: saved.description,
      version: saved.version,
      updatedAt: now,
      ...(saved.templateId === undefined ? {} : { templateId: saved.templateId }),
      revisionCount: revisions.length,
    }
    await writeJson(this.storage, this.projectPath(doc.id, 'meta.json'), meta)
    return meta
  }

  async revisions(id: string): Promise<ProjectRevision[]> {
    return (await readJson<ProjectRevision[]>(this.storage, this.projectPath(id, 'revisions.json'))) ?? []
  }

  async restore(id: string, revisionId: string): Promise<WorkbenchDoc | undefined> {
    const revisions = await this.revisions(id)
    const revision = revisions.find(entry => entry.id === revisionId)
    if (revision === undefined) return undefined
    await this.save(revision.doc, `restore ${revisionId}`)
    return revision.doc
  }

  async remove(id: string): Promise<void> {
    await this.storage.remove(this.projectPath(id, ''))
  }

  async duplicate(id: string, newId: string, name: string): Promise<WorkbenchDoc | undefined> {
    const doc = await this.get(id)
    if (doc === undefined) return undefined
    const copy: WorkbenchDoc = { ...doc, id: newId, name, updatedAt: new Date().toISOString() }
    delete copy.templateId
    await this.save(copy, 'duplicated')
    return copy
  }

  async publish(id: string, version: string): Promise<{ ok: boolean; reason?: string }> {
    const doc = await this.get(id)
    if (doc === undefined) return { ok: false, reason: 'project not found' }
    const published: WorkbenchDoc = { ...doc, version, updatedAt: new Date().toISOString() }
    await writeJson(this.storage, `published/${encodeURIComponent(id)}/${encodeURIComponent(version)}.json`, published)
    return { ok: true }
  }

  async published(id: string): Promise<{ version: string; doc: WorkbenchDoc }[]> {
    const files = await this.storage.list(`published/${encodeURIComponent(id)}`)
    const out: { version: string; doc: WorkbenchDoc }[] = []
    for (const file of files) {
      const doc = await readJson<WorkbenchDoc>(this.storage, `published/${encodeURIComponent(id)}/${file}`)
      if (doc !== undefined) out.push({ version: decodeURIComponent(file.replace(/\.json$/u, '')), doc })
    }
    return out.sort((left, right) => right.version.localeCompare(left.version))
  }

  async seedTemplate(doc: WorkbenchDoc): Promise<void> {
    const existing = await this.get(doc.id)
    if (existing !== undefined) return
    await this.save(doc, 'seeded from template')
  }
}

export class StoreError extends Error {
  constructor(readonly code: string, message: string) {
    super(message)
    this.name = 'StoreError'
  }
}
