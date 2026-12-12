import { randomUUID } from 'node:crypto'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { resourceUpgradeKey, resourceUpgradeReceiptSchema, type ResourceUpgradePolicy,
  type ResourceUpgradeReceipt, type ResourceUpgradeTarget } from './resource-upgrade-policy.ts'

const storedReceiptSchema = z.strictObject({ receipt: resourceUpgradeReceiptSchema, reported: z.boolean() })
const storedStateSchema = z.strictObject({ policy: z.unknown(), receipts: z.array(storedReceiptSchema).max(2_000) })
type StoredReceipt = z.infer<typeof storedReceiptSchema>
type State = { policy: ResourceUpgradePolicy; receipts: StoredReceipt[] }

interface UpgradeCallbacks {
  fetch(signal: AbortSignal): Promise<ResourceUpgradePolicy | undefined>
  verify(value: unknown): ResourceUpgradePolicy
  apply(target: ResourceUpgradeTarget, signal: AbortSignal): Promise<'absent' | 'current' | 'applied'>
  report(receipt: ResourceUpgradeReceipt, signal: AbortSignal): Promise<boolean>
  onError?(error: unknown): void
}

/** Cache the last signed policy and enforce required updates independently of the market UI. */
export class ResourceUpgradeRuntime {
  private readonly file: string
  private readonly lifetime = new AbortController()
  private tail: Promise<unknown> = Promise.resolve()
  private pending: Promise<void> | undefined
  private state: State | undefined
  private loaded = false
  private dirty = false
  private readonly instanceId: string
  private readonly callbacks: UpgradeCallbacks

  constructor(directory: string, credentialHash: string, instanceId: string, callbacks: UpgradeCallbacks) {
    this.file = join(directory, `resource-upgrades-${credentialHash}.json`)
    this.instanceId = instanceId
    this.callbacks = callbacks
  }

  target(kind: ResourceUpgradeTarget['kind'], id: string): ResourceUpgradeTarget | undefined {
    return this.state?.policy.payload.targets.find(target => target.kind === kind && target.id === id)
  }

  sync(): Promise<void> {
    if (this.pending) return this.pending
    this.pending = this.exclusive(async () => {
      const signal = this.lifetime.signal
      if (!this.loaded) {
        try { this.state = await this.read() }
        catch (error) { this.callbacks.onError?.(error) }
        this.loaded = true
      }
      try {
        const fetched = await this.callbacks.fetch(signal)
        const current = this.state?.policy
        if (fetched && current && fetched.payload.sequence < current.payload.sequence) {
          throw new Error('The resource upgrade policy sequence is stale.')
        }
        if (fetched && fetched.signature.value !== current?.signature.value) {
          const receipts = this.state?.receipts.flatMap(entry => {
            const { receipt } = entry
            const previous = current?.payload.targets.find(target => target.kind === receipt.kind && target.id === receipt.id)
            if (!previous || !fetched.payload.targets.some(target => target.kind === previous.kind && target.id === previous.id
              && target.mode === previous.mode && target.version === previous.version && target.sha256 === previous.sha256)) return []
            return [receipt.sequence === fetched.payload.sequence ? entry
              : { receipt: { ...receipt, sequence: fetched.payload.sequence }, reported: false }]
          }) ?? []
          this.state = { policy: fetched, receipts }
          this.dirty = true
        }
      } catch (error) {
        if (!signal.aborted) this.callbacks.onError?.(error)
      }
      const state = this.state
      if (!state || signal.aborted) return
      if (this.dirty) await this.persist(state)
      const attempted = new Set<StoredReceipt>()
      await this.deliver(state, signal, attempted)
      for (const target of state.policy.payload.targets) {
        if (target.mode !== 'required' || signal.aborted) continue
        const key = resourceUpgradeKey(target.kind, target.id)
        const previous = state.receipts.find(({ receipt }) => resourceUpgradeKey(receipt.kind, receipt.id) === key)
        let status: ResourceUpgradeReceipt['status']
        try {
          const outcome = await this.callbacks.apply(target, signal)
          if (outcome === 'absent' || (outcome === 'current' && !previous)) continue
          status = 'applied'
        } catch (error) {
          if (signal.aborted) return
          this.callbacks.onError?.(error)
          status = 'failed'
        }
        if (previous?.receipt.status === status) continue
        if (previous) state.receipts.splice(state.receipts.indexOf(previous), 1)
        state.receipts.push({ receipt: { instanceId: this.instanceId, sequence: state.policy.payload.sequence, kind: target.kind,
          id: target.id, version: target.version, status }, reported: false })
        await this.persist(state)
      }
      await this.deliver(state, signal, attempted)
    }).finally(() => { this.pending = undefined })
    return this.pending
  }

  /** Serialize employee changes with policy application. */
  exclusive<T>(work: () => Promise<T>): Promise<T> {
    if (this.lifetime.signal.aborted) return Promise.reject(new Error('Resource upgrade synchronization is closing.'))
    const result = this.tail.then(work)
    this.tail = result.catch(() => undefined)
    return result
  }

  async close(): Promise<void> {
    this.lifetime.abort()
    await this.tail
  }

  private async deliver(state: State, signal: AbortSignal, attempted: Set<StoredReceipt>): Promise<void> {
    for (const entry of state.receipts) {
      if (entry.reported || attempted.has(entry) || signal.aborted) continue
      attempted.add(entry)
      try { await this.callbacks.report(entry.receipt, signal) }
      catch (error) {
        if (!signal.aborted) this.callbacks.onError?.(error)
        continue
      }
      entry.reported = true
      await this.persist(state)
    }
  }

  private async read(): Promise<State | undefined> {
    const raw = await readFile(this.file, 'utf8').catch((error: unknown) => {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined
      throw error
    })
    if (raw === undefined) return undefined
    const stored = storedStateSchema.parse(JSON.parse(raw))
    const policy = this.callbacks.verify(stored.policy)
    const receipts = stored.receipts.filter(({ receipt }) => receipt.instanceId === this.instanceId
      && receipt.sequence === policy.payload.sequence && policy.payload.targets.some(target => target.kind === receipt.kind
        && target.id === receipt.id && target.version === receipt.version && target.mode === 'required'))
    return { policy, receipts }
  }

  private async persist(state: State): Promise<void> {
    const temporary = `${this.file}.${randomUUID()}.tmp`
    try {
      await writeFile(temporary, JSON.stringify(state) + '\n', { flag: 'wx', mode: 0o600, flush: true })
      await rename(temporary, this.file)
      this.dirty = false
    } catch (error) {
      this.dirty = true
      this.callbacks.onError?.(error)
    } finally {
      try { await rm(temporary, { force: true }) }
      catch (error) { this.callbacks.onError?.(error) }
    }
  }
}
