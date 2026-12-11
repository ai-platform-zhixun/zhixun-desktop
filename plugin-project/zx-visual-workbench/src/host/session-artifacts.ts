import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { isRecord } from '../shared/schema'
import { validateDraftExample } from '../shared/draftExamples'
import type { SessionArtifactReceipt, WorkbenchDoc } from '../shared/types'
import { StoreError, type StoreLimits } from './projects'
import type { StorageRoot } from './storage'

export interface SessionArtifactRevision {
  doc: WorkbenchDoc
  receipt: SessionArtifactReceipt
}

export function requiredText(value: unknown, label: string, limit = 200): string {
  if (typeof value !== 'string' || value.trim() === '' || value.length > limit) {
    throw new StoreError('bad-request', `${label} 必须是长度不超过 ${limit} 的非空字符串。`)
  }
  return value.trim()
}

export function readDocument(value: unknown): WorkbenchDoc {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.name !== 'string'
    || typeof value.description !== 'string' || typeof value.version !== 'string'
    || !isRecord(value.theme) || !['dark', 'light'].includes(String(value.theme.mode))
    || !isRecord(value.dependencies) || !Array.isArray(value.interactions)
    || !Array.isArray(value.pages) || !Array.isArray(value.dataSources)) {
    throw new StoreError('invalid-document', '工作台文档格式有误。')
  }
  requiredText(value.name, '工作台名称')
  const valid = value.pages.every(page => isRecord(page) && typeof page.id === 'string' && typeof page.name === 'string'
    && ['grid', 'rows'].includes(String(page.layout)) && Array.isArray(page.blocks) && Array.isArray(page.filters)
    && page.blocks.every(block => isRecord(block) && typeof block.id === 'string' && typeof block.componentId === 'string'
      && [block.x, block.y, block.w, block.h].every(Number.isFinite)
      && [block.width, block.height].every(size => size === undefined || typeof size === 'number' && Number.isFinite(size) && size > 0 && size <= 4000)
      && isRecord(block.props) && isRecord(block.style) && isRecord(block.binding)
      && (block.draftExample == null || validateDraftExample(block.draftExample) !== undefined)
      && typeof block.binding.sourceId === 'string' && isRecord(block.binding.mapping) && Array.isArray(block.binding.transforms))
    && page.filters.every(filter => isRecord(filter) && typeof filter.id === 'string' && typeof filter.label === 'string'
      && typeof filter.field === 'string' && Array.isArray(filter.options)))
    && value.dataSources.every(source => isRecord(source) && typeof source.id === 'string' && typeof source.name === 'string'
      && Array.isArray(source.rows) && source.rows.every(isRecord))
    && value.interactions.every(interaction => isRecord(interaction) && typeof interaction.id === 'string'
      && typeof interaction.source === 'string' && typeof interaction.target === 'string' && isRecord(interaction.action))
  if (!valid) throw new StoreError('invalid-document', '组件、数据源、联动或筛选器格式有误。')
  return value as unknown as WorkbenchDoc
}

export function checkDocumentSize(doc: WorkbenchDoc, limit: number): void {
  const size = Buffer.byteLength(JSON.stringify(doc))
  if (size > limit) throw new StoreError('document-too-large', `工作台文档大小为 ${size} 字节，超过 ${limit} 字节上限。`)
}

/** SQLite commits the immutable revision and its current pointer in the same transaction. */
export class SessionArtifactStore {
  private database: DatabaseSync | undefined

  constructor(private readonly storage: StorageRoot, private readonly limits: StoreLimits) {}

  private open(): DatabaseSync {
    if (this.database !== undefined) return this.database
    mkdirSync(this.storage.root, { recursive: true })
    const db = new DatabaseSync(this.storage.resolve('session-workbench.sqlite'))
    try {
      db.exec(`
        PRAGMA busy_timeout = 5000;
        CREATE TABLE IF NOT EXISTS artifacts (
          artifact_id TEXT PRIMARY KEY,
          session_id TEXT NOT NULL,
          head TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS artifacts_session ON artifacts(session_id);
        CREATE TABLE IF NOT EXISTS revisions (
          revision_id TEXT PRIMARY KEY,
          artifact_id TEXT NOT NULL REFERENCES artifacts(artifact_id),
          title TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          doc TEXT NOT NULL
        );
      `)
      this.database = db
      return db
    } catch (error) {
      db.close()
      throw error
    }
  }

  close(): void {
    this.database?.close()
    this.database = undefined
  }

  create(sessionId: string, doc: WorkbenchDoc): SessionArtifactRevision {
    return this.write(sessionId, randomUUID(), undefined, doc, true)
  }

  get(sessionId: string, artifactId: string, revisionId?: string): SessionArtifactRevision {
    const row = this.open().prepare(`
      SELECT a.artifact_id artifactId, a.session_id sessionId, r.revision_id revisionId,
        r.title, r.updated_at updatedAt, r.doc
      FROM artifacts a JOIN revisions r ON a.artifact_id = r.artifact_id
      WHERE a.session_id = ? AND a.artifact_id = ? AND r.revision_id = COALESCE(?, a.head)
    `).get(sessionId, artifactId, revisionId ?? null)
    if (row === undefined) throw new StoreError('not-found', '该会话中没有此成果或版本。')
    const { doc, ...receipt } = row
    return { doc: JSON.parse(String(doc)) as WorkbenchDoc, receipt: receipt as unknown as SessionArtifactReceipt }
  }

  list(sessionId: string): SessionArtifactReceipt[] {
    return this.open().prepare(`
      SELECT a.artifact_id artifactId, a.session_id sessionId, r.revision_id revisionId, r.title, r.updated_at updatedAt
      FROM artifacts a JOIN revisions r ON a.head = r.revision_id
      WHERE a.session_id = ? ORDER BY r.updated_at DESC, a.artifact_id
    `).all(sessionId) as unknown as SessionArtifactReceipt[]
  }

  save(sessionId: string, artifactId: string, revisionId: string | undefined, doc: WorkbenchDoc): SessionArtifactRevision {
    return this.write(sessionId, artifactId, revisionId, doc, false)
  }

  propose(sessionId: string, artifactId: string, revisionId: string, doc: WorkbenchDoc): SessionArtifactRevision {
    return this.write(sessionId, artifactId, revisionId, doc, false, true)
  }

  private write(sessionId: string, artifactId: string, base: string | undefined, value: WorkbenchDoc, create: boolean, proposal = false): SessionArtifactRevision {
    const updatedAt = new Date().toISOString()
    const doc = { ...readDocument(value), id: artifactId, updatedAt }
    checkDocumentSize(doc, this.limits.maxDocumentBytes)
    const receipt = { sessionId, artifactId, revisionId: randomUUID(), title: doc.name, updatedAt }
    const db = this.open()
    db.exec('BEGIN IMMEDIATE')
    try {
      if (create) {
        db.prepare('INSERT INTO artifacts (artifact_id, session_id, head) VALUES (?, ?, ?)')
          .run(artifactId, sessionId, receipt.revisionId)
      } else {
        const row = db.prepare('SELECT head FROM artifacts WHERE artifact_id = ? AND session_id = ?').get(artifactId, sessionId)
        if (row === undefined) throw new StoreError('not-found', '该会话中没有此成果。')
        if (row.head !== base) throw new StoreError('revision-conflict', '此成果已有新版本。请打开当前版本后重试。')
        if (!proposal) db.prepare('UPDATE artifacts SET head = ? WHERE artifact_id = ?').run(receipt.revisionId, artifactId)
      }
      db.prepare('INSERT INTO revisions (revision_id, artifact_id, title, updated_at, doc) VALUES (?, ?, ?, ?, ?)')
        .run(receipt.revisionId, artifactId, doc.name, updatedAt, JSON.stringify(doc))
      db.exec('COMMIT')
      return { doc, receipt }
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
}
