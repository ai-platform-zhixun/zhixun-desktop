/** Host-owned employee confirmation and ordinary configuration history. */
import { createHash, randomUUID } from 'node:crypto'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { configurationKey, parseConfigurationReceipt, type ConfigurationReceipt, type ConfigurationSelection, type DesiredState } from '../../../../zhixun-server/packages/protocol/src/configuration.ts'
import { integer, record, text } from '../../../../zhixun-server/packages/protocol/src/validation.ts'

export type ConfigurationDiff = { operation: 'none' | 'install' | 'disable' | 'remove' | 'blocked'; currentVersion: string | null }
export type ConfigurationDecision = 'apply' | 'decline'
export interface ConfigurationPreview {
  confirmation: string
  revision: number
  lastAppliedRevision: number
  profiles: DesiredState['profiles']
  changes: { id: string; kind: 'plugin' | 'skill'; name: string; version: string; diff: ConfigurationDiff }[]
}
export interface ConfigurationOutcome { status: ConfigurationReceipt['status']; failures: string[]; receiptPending: boolean }

interface LocalState { credentialHash: string; lastAppliedRevision: number; pending?: ConfigurationReceipt }
interface ConfigurationCallbacks {
  fetch(): Promise<DesiredState | undefined>
  diff(change: ConfigurationSelection): Promise<ConfigurationDiff>
  apply(change: ConfigurationSelection): Promise<void>
  report(receipt: ConfigurationReceipt): Promise<boolean>
  onError?(error: unknown): void
}

export class ConfigurationRuntime {
  private tail: Promise<unknown> = Promise.resolve()
  private closed = false
  private readonly stateFile: string
  private readonly instanceId: string
  private readonly callbacks: ConfigurationCallbacks

  constructor(directory: string, instanceId: string, callbacks: ConfigurationCallbacks) {
    this.stateFile = join(directory, 'ordinary-configuration.json')
    this.instanceId = instanceId
    this.callbacks = callbacks
  }

  preview(): Promise<ConfigurationPreview> {
    return this.serial(async () => (await this.prepare()).view)
  }

  async close(): Promise<void> {
    this.closed = true
    await this.tail
  }

  confirm(confirmation: string, decision: ConfigurationDecision): Promise<ConfigurationOutcome> {
    return this.serial(async () => {
      const { payload, view, stored } = await this.prepare()
      if (!payload || !stored || payload.profiles.length === 0 || confirmation !== view.confirmation) throw new Error('The enterprise configuration changed. Review it again.')
      const failures: string[] = []
      if (decision === 'apply') {
        for (const [index, change] of payload.changes.entries()) {
          const diff = view.changes[index]?.diff
          if (diff?.operation === 'none') continue
          try {
            if (diff?.operation === 'blocked') throw new Error('The approved resource is blocked.')
            await this.callbacks.apply(change)
          } catch (error) {
            this.callbacks.onError?.(error)
            failures.push(configurationKey(change))
          }
        }
      }
      const status = decision === 'decline' ? 'declined' : failures.length ? 'failed' : 'applied'
      const receipt: ConfigurationReceipt = { instanceId: this.instanceId, revision: payload.revision, fingerprint: payload.fingerprint, status, failures }
      const next = { credentialHash: payload.credentialHash, lastAppliedRevision: status === 'applied' ? payload.revision : stored.lastAppliedRevision, pending: receipt }
      await this.write(next)
      return { status, failures, receiptPending: !await this.deliver(next) }
    })
  }

  private async prepare(): Promise<{ payload?: DesiredState; stored?: LocalState; view: ConfigurationPreview }> {
    const payload = await this.callbacks.fetch()
    if (!payload) return { view: { revision: 0, lastAppliedRevision: 0, confirmation: '', profiles: [], changes: [] } }
    const existing = await this.read()
    const stored = existing?.credentialHash === payload.credentialHash ? existing : { credentialHash: payload.credentialHash, lastAppliedRevision: 0 }
    if (payload.revision < stored.lastAppliedRevision) throw new Error('The enterprise configuration predates the last applied revision.')
    if (stored.pending) await this.deliver(stored)
    const changes = await Promise.all(payload.changes.map(async change => ({ id: change.id, kind: change.kind, name: change.name,
      version: change.version, diff: await this.callbacks.diff(change) })))
    const confirmation = createHash('sha256').update(JSON.stringify([payload.fingerprint, changes])).digest('hex')
    return { payload, stored, view: { revision: payload.revision, lastAppliedRevision: stored.lastAppliedRevision, confirmation, profiles: payload.profiles, changes } }
  }

  private async deliver(stored: LocalState): Promise<boolean> {
    if (!stored.pending) return true
    try {
      const accepted = await this.callbacks.report(stored.pending)
      await this.write({ credentialHash: stored.credentialHash, lastAppliedRevision: stored.lastAppliedRevision })
      return accepted
    } catch (error) {
      this.callbacks.onError?.(error)
      return false
    }
  }

  private async read(): Promise<LocalState | undefined> {
    const contents = await readFile(this.stateFile, 'utf8').catch((error: unknown) => {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined
      throw error
    })
    if (contents === undefined) return undefined
    const row = record(JSON.parse(contents), '$', ['credentialHash', 'lastAppliedRevision', 'pending'])
    return { credentialHash: text(row.credentialHash, '$.credentialHash', /^[a-f0-9]{64}$/u, 64),
      lastAppliedRevision: integer(row.lastAppliedRevision, '$.lastAppliedRevision', 0),
      ...(row.pending === undefined ? {} : { pending: parseConfigurationReceipt(row.pending, '$.pending') }) }
  }

  private async write(state: LocalState): Promise<void> {
    const temporary = `${this.stateFile}.${randomUUID()}.tmp`
    try {
      await writeFile(temporary, JSON.stringify(state, null, 2) + '\n', { flag: 'wx', mode: 0o600, flush: true })
      await rename(temporary, this.stateFile)
    } finally { await rm(temporary, { force: true }) }
  }

  private serial<T>(work: () => Promise<T>): Promise<T> {
    if (this.closed) return Promise.reject(new Error('Enterprise configuration is closing.'))
    const result = this.tail.then(work)
    this.tail = result.catch(() => undefined)
    return result
  }
}
