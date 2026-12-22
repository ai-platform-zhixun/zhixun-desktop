import { validDesign } from '../shared/designFlow'
import { validRegions, validTravel } from '../shared/draftRegions'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { mkdir, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { withFileLock, writeFileAtomic } from '../../../../packages/util/atomic-write/src/index'
import { isRecord } from '../shared/schema'
import { validateDraftExample } from '../shared/draftExamples'
import type { SessionArtifactReceipt, WorkbenchDoc } from '../shared/types'
import { checkDatasets, checkDatasetVersions, StoreError, type StoreLimits } from './projects'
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
    && (page.draftContext === undefined || isRecord(page.draftContext) &&
      (page.draftContext.travel === undefined || validTravel(page.draftContext.travel)) &&
      (page.draftContext.design === undefined || validDesign(page.draftContext.design)) &&
      (page.draftContext.regions === undefined || validRegions(page.draftContext.regions)) &&
      [page.draftContext.goal, page.draftContext.confirmedFocus].every(text => text === undefined || typeof text === 'string' && text.length <= 2400) &&
      (page.draftContext.assumptions === undefined || Array.isArray(page.draftContext.assumptions) &&
        page.draftContext.assumptions.length <= 8 && page.draftContext.assumptions.every(text => typeof text === 'string' && text.length <= 200)))
    && page.blocks.every(block => isRecord(block) && typeof block.id === 'string' && typeof block.componentId === 'string'
      && [block.x, block.y, block.w, block.h].every(Number.isFinite)
      && [block.width, block.height].every(size => size === undefined || typeof size === 'number' && Number.isFinite(size) && size > 0 && size <= 4000)
      && isRecord(block.props) && isRecord(block.style) && isRecord(block.binding)
      && (block.previewSample === undefined || block.previewSample === 'component')
      && (block.draftExample == null || validateDraftExample(block.draftExample) !== undefined)
      && typeof block.binding.sourceId === 'string' && isRecord(block.binding.mapping) && Array.isArray(block.binding.transforms))
    && page.filters.every(filter => isRecord(filter) && typeof filter.id === 'string' && typeof filter.label === 'string'
      && typeof filter.field === 'string' && Array.isArray(filter.options)
      && (filter.required === undefined || filter.required === true &&
        filter.options.length > 0 && filter.options.every(value => typeof value === 'string' && value.trim().length > 0))))
    && value.dataSources.every(source => isRecord(source) && typeof source.id === 'string' && typeof source.name === 'string'
      && Array.isArray(source.rows) && source.rows.every(isRecord))
    && value.interactions.every(interaction => isRecord(interaction) && typeof interaction.id === 'string'
      && typeof interaction.source === 'string' && typeof interaction.target === 'string' && isRecord(interaction.action))
  if (!valid) throw new StoreError('invalid-document', '组件、数据源、联动或筛选器格式有误。')
  return checkDatasets(value as unknown as WorkbenchDoc)
}

export function checkDocumentSize(doc: WorkbenchDoc, limit: number): void {
  const size = Buffer.byteLength(JSON.stringify(doc))
  if (size > limit) throw new StoreError('document-too-large', `工作台文档大小为 ${size} 字节，超过 ${limit} 字节上限。`)
}

type RevisionMeta = Pick<SessionArtifactReceipt, 'title' | 'updatedAt'>
interface ArtifactIndex {
  sessionId: string
  artifactId: string
  head: string
  revisions: Record<string, RevisionMeta>
}

const key = (id: string) => createHash('sha256').update(id).digest('hex')
const privateFile = { mode: 0o600, dirMode: 0o700 }
const revisionPath = (indexPath: string, id: string) => join(dirname(indexPath), key(id) + '.json')

function readJsonFile<T>(path: string): T | undefined {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    if (error instanceof SyntaxError) throw new StoreError('invalid-document', '数图存档文件格式有误。')
    throw error
  }
}

function revisionReceipt(index: ArtifactIndex, revisionId: string): SessionArtifactReceipt | undefined {
  if (!Object.hasOwn(index.revisions, revisionId)) return undefined
  return { sessionId: index.sessionId, artifactId: index.artifactId, revisionId, ...index.revisions[revisionId] }
}

/** An atomic index replacement makes a complete revision visible to all readers. */
export class SessionArtifactStore {
  private readonly root: string
  private ready?: Promise<void>

  constructor(private readonly storage: StorageRoot, private readonly limits: StoreLimits) {
    this.root = storage.resolve('session-artifacts-v1')
  }

  initialize(): Promise<void> {
    return this.ready ??= this.importLegacy().catch(error => {
      this.ready = undefined
      throw error
    })
  }

  private indexPath(sessionId: string, artifactId: string): string {
    return join(this.root, key(sessionId), key(artifactId), 'index.json')
  }

  private async importLegacy(): Promise<void> {
    const legacy = this.storage.resolve('session-workbench.sqlite')
    const marker = join(this.root, 'legacy-import.json')
    if (existsSync(marker) || !existsSync(legacy)) return
    await mkdir(this.root, { recursive: true, mode: privateFile.dirMode })
    await withFileLock(marker, async () => {
      if (existsSync(marker)) return
      const { DatabaseSync } = await import('node:sqlite')
      const db = new DatabaseSync(legacy, { readOnly: true })
      try {
        db.exec('PRAGMA busy_timeout = 2000; BEGIN')
        const revisions = db.prepare('SELECT revision_id AS id, title, updated_at AS updatedAt, doc FROM revisions WHERE artifact_id = ?')
        for (const artifact of db.prepare('SELECT artifact_id AS artifactId, session_id AS sessionId, head FROM artifacts').iterate()) {
          const { artifactId, sessionId, head } = artifact as { artifactId: string; sessionId: string; head: string }
          const path = this.indexPath(sessionId, artifactId)
          if (existsSync(path)) continue
          const entries: [string, RevisionMeta][] = []
          for (const row of revisions.iterate(artifactId)) {
            const { id, title, updatedAt, doc } = row as { id: string; title: string; updatedAt: string; doc: string }
            await writeFileAtomic(revisionPath(path, id), doc, privateFile)
            entries.push([id, { title, updatedAt }])
          }
          const index: ArtifactIndex = { sessionId, artifactId, head, revisions: Object.fromEntries(entries) }
          if (!revisionReceipt(index, head)) throw new StoreError('invalid-document', '旧版数图存档缺少当前版本。')
          await writeFileAtomic(path, JSON.stringify(index), privateFile)
        }
        await writeFileAtomic(marker, JSON.stringify({ completedAt: new Date().toISOString() }), privateFile)
      } finally {
        db.close()
      }
    })
  }

  create(sessionId: string, doc: WorkbenchDoc, signal?: AbortSignal): Promise<SessionArtifactRevision> {
    return this.write(sessionId, randomUUID(), undefined, doc, 'create', signal)
  }

  currentRevision(sessionId: string, artifactId: string): string | undefined {
    const index = readJsonFile<ArtifactIndex>(this.indexPath(sessionId, artifactId))
    if (index?.sessionId === sessionId && index.artifactId === artifactId) return index.head
  }

  get(sessionId: string, artifactId: string, revisionId?: string): SessionArtifactRevision {
    const path = this.indexPath(sessionId, artifactId)
    const index = readJsonFile<ArtifactIndex>(path)
    const receipt = index?.sessionId === sessionId && index.artifactId === artifactId
      ? revisionReceipt(index, revisionId ?? index.head) : undefined
    if (!receipt) throw new StoreError('not-found', '该会话中没有此成果或版本。')
    const doc = readJsonFile<WorkbenchDoc>(revisionPath(path, receipt.revisionId))
    if (!doc) throw new StoreError('invalid-document', '该数图版本的存档文件缺失。')
    return { receipt, doc: checkDatasets(doc) }
  }

  list(sessionId: string): SessionArtifactReceipt[] {
    const directory = join(this.root, key(sessionId))
    const artifacts: SessionArtifactReceipt[] = []
    try {
      for (const child of readdirSync(directory, { withFileTypes: true })) {
        if (!child.isDirectory()) continue
        const index = readJsonFile<ArtifactIndex>(join(directory, child.name, 'index.json'))
        if (index?.sessionId !== sessionId) continue
        const receipt = revisionReceipt(index, index.head)
        if (receipt) artifacts.push(receipt)
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
    return artifacts.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.artifactId.localeCompare(b.artifactId))
  }

  save(sessionId: string, artifactId: string, revisionId: string | undefined, doc: WorkbenchDoc, signal?: AbortSignal): Promise<SessionArtifactRevision> {
    return this.write(sessionId, artifactId, revisionId, doc, 'save', signal)
  }

  propose(sessionId: string, artifactId: string, revisionId: string, doc: WorkbenchDoc, signal?: AbortSignal): Promise<SessionArtifactRevision> {
    return this.write(sessionId, artifactId, revisionId, doc, 'propose', signal)
  }

  private async write(sessionId: string, artifactId: string, base: string | undefined, value: WorkbenchDoc,
    mode: 'create' | 'save' | 'propose', signal?: AbortSignal): Promise<SessionArtifactRevision> {
    const updatedAt = new Date().toISOString()
    const doc = { ...readDocument(value), id: artifactId, updatedAt }
    checkDocumentSize(doc, this.limits.maxDocumentBytes)
    const revisionId = randomUUID()
    const receipt = { sessionId, artifactId, revisionId, title: doc.name, updatedAt }
    await this.initialize()
    signal?.throwIfAborted()
    const path = this.indexPath(sessionId, artifactId)
    await mkdir(dirname(path), { recursive: true, mode: privateFile.dirMode })
    try {
      return await withFileLock(path, async () => {
        const prior = readJsonFile<ArtifactIndex>(path)
        if (mode !== 'create' && (!prior || prior.sessionId !== sessionId || prior.artifactId !== artifactId)) {
          throw new StoreError('not-found', '该会话中没有此成果。')
        }
        if (mode === 'create' ? prior !== undefined : prior?.head !== base) {
          throw new StoreError('revision-conflict', '此成果已有新版本。请打开当前版本后重试。')
        }
        if (prior && doc.dataSources.some(source => source.dataset)) {
          checkDatasetVersions(this.get(sessionId, artifactId, prior.head).doc, doc)
        }
        const index: ArtifactIndex = {
          sessionId, artifactId, head: mode === 'propose' && prior ? prior.head : revisionId,
          revisions: { ...prior?.revisions, [revisionId]: { title: doc.name, updatedAt } },
        }
        const revision = revisionPath(path, revisionId)
        await writeFileAtomic(revision, JSON.stringify(doc), privateFile)
        try {
          signal?.throwIfAborted()
          await writeFileAtomic(path, JSON.stringify(index), privateFile)
        } catch (error) {
          await rm(revision, { force: true }).catch(() => {})
          throw error
        }
        return { doc, receipt }
      }, { signal })
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('atomic-write: timed out waiting for the writer lock')) {
        throw new StoreError('storage-busy', '数图存档暂时繁忙，请稍后重试。')
      }
      throw error
    }
  }
}
