/** The Desktop Host owns approved market releases and their running Cordis entries. */
import { createHash, type KeyObject } from 'node:crypto'
import { mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { uptime } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Context, Fiber } from '@deepseek-ai/cordis'
import { assertBundlePlatform, composeEntries, evaluatePluginCompatibility, loadOverlayPatches, readProfileManifest } from '@deepseek-ai/dsh-app-boot'
import {
  isPluginBlocked, type EmergencyPolicy, type PluginRelease,
} from '../../../../zhixun-server/packages/protocol/src/protocol.ts'
import { verifyEmergencyPolicy } from '../../../../zhixun-server/packages/protocol/src/signing.ts'
import { runtimeLeaseRemaining, type RuntimeLease } from '../../../../zhixun-server/packages/protocol/src/runtime-lease.ts'
import { unpackMarketArchive } from './managed-archive.ts'
import { readSelection, writeSelection, type InstalledSelection } from './installed-selection.ts'
import type { RemoteProvider } from './remote-provider.ts'

// The built Cordis runtime inlines the FiberState const enum.
const activeFiberState = 2

function missing(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT'
}

function storageId(release: Pick<PluginRelease, 'id' | 'version'>): string {
  return createHash('sha256').update(JSON.stringify([release.id, release.version])).digest('hex')
}

/** Admission and disposal for the exact versions selected through the enterprise market. */
export class ManagedMarketRuntime {
  private readonly records = new Map<string, PluginRelease>()
  private selected = new Map<string, InstalledSelection>()
  private readonly mounted = new Map<string, { entryId: string; directory: string; cleanupFailed?: boolean }>()
  private readonly teardown = new Map<Fiber, { failed: boolean }>()
  private readonly leasePaused = new Set<string>()
  private current?: EmergencyPolicy
  private lease?: RuntimeLease
  private leaseIsolationRequired = false
  private tail: Promise<unknown> = Promise.resolve()
  private store = ''

  constructor(private readonly ctx: Context, private readonly provider: RemoteProvider,
    private readonly directory: string, private readonly trust: { file: string; publicKey: KeyObject; organization: string;
      instanceId: string; runtimeSessionId: string | undefined }) {}

  /** Recover approved archive records and launch only versions admitted by a verified Desktop policy. */
  async open(): Promise<void> {
    await mkdir(this.directory, { recursive: true })
    this.store = await realpath(this.directory)
    this.ctx.logger.exporter({ levels: { default: 0 }, export: message => {
      if (message.type !== 'error') return
      let fiber = message.fiber?.deref()
      while (fiber) {
        const pending = this.teardown.get(fiber)
        if (pending) pending.failed = true
        const parent = fiber.parent.fiber
        if (parent === fiber) return
        fiber = parent
      }
    } })
    for (const item of await readdir(this.store, { withFileTypes: true })) {
      if (!item.isDirectory()) continue
      if (/^(?:run|record)-[a-zA-Z0-9]{6}$/.test(item.name)) await this.removeTemporary(join(this.store, item.name))
      if (!/^[a-f0-9]{64}$/.test(item.name)) continue
      try {
        const envelope: unknown = JSON.parse(await readFile(join(this.store, item.name, 'approval.json'), 'utf8'))
        const release = this.provider.verifyApproval(envelope, this.trust.publicKey, this.trust.organization)
        if (storageId(release) !== item.name) throw new Error('The signed installation does not match its directory.')
        this.records.set(item.name, release)
      } catch (error) { this.ctx.logger.warn('zhixun market: saved release is not approved: %s', error) }
    }
    const policy = await this.readPolicy()
    const persisted = await readSelection(this.store)
    if (persisted) this.selected = persisted
    else {
      for (const [key, release] of this.records) {
        const enabled = !policy || !isPluginBlocked(policy, release.id, release.version)
        const previous = this.selected.get(release.packageName)
        if (!previous || (!previous.enabled && enabled)) this.selected.set(release.packageName, { key, enabled })
      }
      await writeSelection(this.store, this.selected)
    }
    if (!policy) {
      for (const { key, enabled } of this.selected.values()) {
        if (enabled && this.records.get(key)?.runtimeLeaseRequired) this.leasePaused.add(key)
      }
      return
    }
    this.current = policy
    await this.readRuntimeAuthorization(policy)
    await this.blockSelected(policy)
    for (const [packageName, { key, enabled }] of this.selected) {
      const release = this.records.get(key)
      if (!enabled || release?.packageName !== packageName || isPluginBlocked(policy, release.id, release.version)) continue
      if (!this.hasRuntimeAuthorization(release)) {
        this.leasePaused.add(key)
        continue
      }
      try { await this.mount(key, release, await readFile(join(this.store, key, 'artifact.tgz'))) }
      catch (error) { this.ctx.logger.warn('zhixun market: saved release could not start: %s', error) }
    }
  }

  /** Return separately owned installs for the catalog and installed tab. */
  installed() {
    return Array.from(this.selected).flatMap(([packageName, { key, enabled }]) => {
      const release = this.records.get(key)
      return release?.packageName === packageName ? [{
        packageName, version: release.version, enabled: this.mounted.has(key), selectedEnabled: enabled, managed: true as const,
        blocked: !this.current || isPluginBlocked(this.current, release.id, release.version) || !this.hasRuntimeAuthorization(release),
      }] : []
    })
  }

  /** Resolve an approved version from the employee API and activate only the verified archive. */
  install(id: string, version: string, expectedHash?: string): Promise<void> {
    return this.serial(async () => {
      await this.installRelease(id, version, expectedHash)
    })
  }

  /** Pause only the exact managed release shown in the employee's configuration. */
  disableVersion(packageName: string, id: string, version: string): Promise<void> {
    return this.serial(async () => {
      const selection = this.selected.get(packageName)
      if (!selection) return
      const current = this.records.get(selection.key)
      if (current?.id !== id || current.version !== version) throw new Error('A different plugin version is selected.')
      if (!selection.enabled && !this.mounted.has(selection.key)) return
      await this.select(packageName, { key: selection.key, enabled: false })
      await this.stopEntry(selection.key)
    })
  }

  /** Pause or resume the employee's selected managed release. */
  setEnabled(packageName: string, enabled: boolean): Promise<void> {
    return this.serial(async () => {
      const { key, release } = this.requireSelected(packageName)
      if (enabled) {
        await this.installRelease(release.id, release.version)
        return
      }
      await this.select(packageName, { key, enabled: false })
      await this.stopEntry(key)
    })
  }

  /** Remove the selected managed release and discard its cached package versions. */
  uninstall(packageName: string): Promise<void> {
    return this.serial(async () => {
      const { key } = this.requireSelected(packageName)
      await this.stopEntry(key)
      await this.select(packageName, undefined)
      for (const [record, release] of this.records) {
        if (release.packageName !== packageName) continue
        try { await this.removeTemporary(join(this.store, record)); this.records.delete(record) }
        catch (error) { this.ctx.logger.warn('zhixun market: inactive archive cleanup failed: %s', error) }
      }
    })
  }

  private requireSelected(packageName: string) {
    const selection = this.selected.get(packageName)
    const release = selection && this.records.get(selection.key)
    if (!selection || release?.packageName !== packageName) throw new Error('The package is not installed through the enterprise market.')
    return { key: selection.key, release }
  }

  private async select(packageName: string, selection: InstalledSelection | undefined) {
    const previous = this.selected.get(packageName)
    const next = new Map(this.selected)
    if (selection) next.set(packageName, selection)
    else next.delete(packageName)
    await writeSelection(this.store, next)
    this.selected = next
    if (previous && (!selection?.enabled || selection.key !== previous.key)) this.leasePaused.delete(previous.key)
  }

  private async installRelease(id: string, version: string, expectedHash?: string) {
    const key = storageId({ id, version })
    this.current = await this.requirePolicy()
    await this.readRuntimeAuthorization(this.current)
    this.requireAllowed(id, version)
    const installed = this.records.get(key)
    if (installed) this.requireRuntimeAuthorization(installed)
    if (expectedHash && installed && installed.artifact.sha256 !== expectedHash) throw new Error('The configured plugin artifact changed.')
    if (installed && this.selected.get(installed.packageName)?.key === key && this.mounted.has(key)) return
    const { envelope, release } = await this.provider.approval(id, version, this.trust.publicKey, this.trust.organization)
    this.requireRuntimeAuthorization(release)
    if (expectedHash && release.artifact.sha256 !== expectedHash) throw new Error('The configured plugin artifact changed.')
    if (Array.from(this.ctx.loader.entries()).some(row => row.options.name === release.packageName)) {
      throw new Error('This package is already provided by the Desktop profile.')
    }
    const bytes = await this.provider.download(release)
    const published = await this.provider.approvedRelease(id, version)
    if (published.artifact.sha256 !== release.artifact.sha256 || published.artifact.size !== release.artifact.size) {
      throw new Error('The publication changed before the plugin could be installed.')
    }
    const existing = this.records.get(key)
    if (existing && existing.artifact.sha256 !== release.artifact.sha256) throw new Error('An approved release changed bytes.')
    if (!existing) {
      const staging = await mkdtemp(join(this.store, 'record-'))
      try {
        await writeFile(join(staging, 'approval.json'), JSON.stringify(envelope), { flag: 'wx' })
        await writeFile(join(staging, 'artifact.tgz'), bytes, { flag: 'wx' })
        await rename(staging, join(this.store, key))
        this.records.set(key, release)
      } finally { await this.removeTemporary(staging) }
    }
    const previous = this.selected.get(release.packageName)
    const restore = previous && this.mounted.has(previous.key) ? previous.key : undefined
    if (restore) await this.stopEntry(restore)
    try {
      await this.mount(key, release, bytes)
      await this.select(release.packageName, { key, enabled: true })
    } catch (error) {
      await this.stopEntry(key)
      const prior = restore ? this.records.get(restore) : undefined
      if (restore && prior) {
        try { await this.mount(restore, prior, await readFile(join(this.store, restore, 'artifact.tgz'))) }
        catch (recoveryError) { this.ctx.logger.warn('zhixun market: prior approved version was not restored: %s', recoveryError) }
      }
      throw error
    }
  }

  /** Stop the affected live entries and identify releases eligible for a terminal receipt. */
  applyEmergency() {
    return this.serial(async () => {
      const policy = await this.readPolicy()
      if (!policy) throw new Error('No verified market policy is available.')
      this.current = policy
      await this.readRuntimeAuthorization(policy)
      const targets = await this.blockSelected(policy)
      const stop = new Set(targets.map(({ key }) => key))
      for (const key of this.mounted.keys()) {
        const release = this.records.get(key)
        if (release && !stop.has(key) && !this.hasRuntimeAuthorization(release)) {
          this.leaseIsolationRequired = true
          this.leasePaused.add(key)
        }
      }
      const receiptTargets = targets.map(({ release }) => ({ pluginId: release.id, version: release.version }))
      // Only the supervisor can confirm that a leased plugin's background processes exited.
      if (this.leaseIsolationRequired) return { sequence: policy.sequence, stopped: false, targets: receiptTargets }
      const stopResults = await Promise.allSettled(Array.from(stop, key => this.stopEntry(key)))
      for (const result of stopResults) {
        if (result.status === 'rejected') this.ctx.logger.warn('zhixun market: plugin stop could not be confirmed: %s', result.reason)
      }
      const stopped = stopResults.every(result => result.status === 'fulfilled')
      if (stopped) await this.resumeAuthorized(policy)
      return { sequence: policy.sequence, stopped, targets: receiptTargets }
    })
  }

  private async blockSelected(policy: EmergencyPolicy) {
    const targets = Array.from(this.selected).flatMap(([name, { key, enabled }]) => {
      const release = this.records.get(key)
      return release && isPluginBlocked(policy, release.id, release.version) ? [{ name, key, enabled, release }] : []
    })
    for (const { key } of targets) this.leasePaused.delete(key)
    if (targets.some(target => target.enabled)) {
      const next = new Map(this.selected)
      for (const { name, key } of targets) next.set(name, { key, enabled: false })
      await writeSelection(this.store, next)
      this.selected = next
    }
    return targets
  }

  /** Dispose market-owned fibers before removing their private runtime directories. */
  close(): Promise<void> {
    return this.serial(async () => { for (const key of this.mounted.keys()) await this.stopEntry(key) })
  }

  private async requirePolicy() {
    const policy = await this.readPolicy()
    if (!policy) throw new Error('Desktop has not accepted a signed market policy.')
    return policy
  }

  private requireAllowed(id: string, version: string) {
    if (!this.current || isPluginBlocked(this.current, id, version)) throw new Error('The installed version is not admitted by the market policy.')
  }

  private hasRuntimeAuthorization(release: PluginRelease): boolean {
    return !release.runtimeLeaseRequired || (!this.leaseIsolationRequired && this.lease !== undefined
      && runtimeLeaseRemaining(this.lease, Date.now(), Math.floor(uptime() * 1_000)) > 0
      && this.lease.grants.some(grant => grant.pluginId === release.id && grant.version === release.version))
  }

  private requireRuntimeAuthorization(release: PluginRelease): void {
    if (!this.hasRuntimeAuthorization(release)) throw new Error('此插件的运行授权已到期或尚未续签，请联网后重试。')
  }

  private async readRuntimeAuthorization(policy: EmergencyPolicy) {
    if (this.lease && runtimeLeaseRemaining(this.lease, Date.now(), Math.floor(uptime() * 1_000)) === 0
      && Array.from(this.mounted.keys()).some(key => this.records.get(key)?.runtimeLeaseRequired)) {
      this.leaseIsolationRequired = true
    }
    this.lease = undefined
    const { runtimeSessionId, file, organization, instanceId } = this.trust
    if (!runtimeSessionId) return
    try {
      const raw = await readFile(join(dirname(file), 'runtime-lease.json'), 'utf8')
      const lease = this.provider.verifyRuntimeAuthorization(JSON.parse(raw), this.trust.publicKey, organization, instanceId, runtimeSessionId)
      if (lease.sequence <= policy.sequence) this.lease = lease
    } catch (error) {
      if (!missing(error)) this.ctx.logger.debug('zhixun market: runtime authorization was rejected: %s', error)
    }
  }

  private async resumeAuthorized(policy: EmergencyPolicy) {
    for (const { key, enabled } of this.selected.values()) {
      const release = this.records.get(key)
      if (!enabled || !this.leasePaused.has(key) || !release
        || isPluginBlocked(policy, release.id, release.version) || !this.hasRuntimeAuthorization(release)) continue
      try {
        await this.mount(key, release, await readFile(join(this.store, key, 'artifact.tgz')))
        this.leasePaused.delete(key)
      } catch (error) { this.ctx.logger.warn('zhixun market: authorized release could not resume: %s', error) }
    }
  }

  private async readPolicy(): Promise<EmergencyPolicy | undefined> {
    const raw = await readFile(this.trust.file, 'utf8').catch((error: unknown) => {
      if (missing(error) && this.current === undefined) return undefined
      throw error
    })
    if (raw === undefined) return undefined
    const policy = verifyEmergencyPolicy(JSON.parse(raw), { organizationId: this.trust.organization,
      publicKey: this.trust.publicKey, minimumSequence: this.current?.sequence ?? 0 })
    if (policy.sequence === this.current?.sequence && JSON.stringify(policy) !== JSON.stringify(this.current)) {
      throw new Error('The emergency policy changed without advancing its sequence.')
    }
    return policy
  }

  private serial<T>(action: () => Promise<T>): Promise<T> {
    const task = this.tail.then(action)
    this.tail = task.then(() => undefined, () => undefined)
    return task
  }

  private async mount(key: string, release: PluginRelease, bytes: Buffer): Promise<void> {
    const directory = await mkdtemp(join(this.store, 'run-'))
    const entryId = `market-${key}`
    try {
      const bundle = await unpackMarketArchive(bytes, directory, release)
      const manifest = readProfileManifest('dsh', bundle.packageDirectory)
      assertBundlePlatform(manifest.dsh?.bundle?.platforms, process.platform)
      if (evaluatePluginCompatibility(manifest, {}) !== undefined) throw new Error('The approved plugin is incompatible with this Desktop runtime.')
      const [row, other] = composeEntries([loadOverlayPatches('dsh', bundle.bundlePatch)])
      if (!row || other || row.name !== release.packageName || row.group || row.disabled) {
        throw new Error('Managed market archives must contribute one enabled entry for their approved package.')
      }
      const policy = await this.requirePolicy()
      if (isPluginBlocked(policy, release.id, release.version)) throw new Error('This release was withdrawn before activation.')
      this.current = policy
      await this.readRuntimeAuthorization(policy)
      this.requireRuntimeAuthorization(release)
      this.mounted.set(key, { entryId, directory })
      const managedEntry = { ...row, id: entryId, name: pathToFileURL(bundle.entry).href }
      await this.ctx.loader.root.create(managedEntry)
      const fiber = this.ctx.loader.resolve(entryId).fiber
      await fiber?.await()
      if (fiber?.state !== activeFiberState) throw new Error('The approved market plugin did not become active.')
    } catch (error) {
      if (this.mounted.has(key)) await this.stopEntry(key)
      else await this.removeTemporary(directory)
      throw error
    }
  }

  private async stopEntry(key: string): Promise<void> {
    const mounted = this.mounted.get(key)
    if (!mounted) return
    if (mounted.cleanupFailed) throw new Error('Market plugin cleanup previously failed. Desktop must replace its Host.')
    const row = this.ctx.loader.store[mounted.entryId]
    if (row) {
      const fiber = row.fiber?.ctx.fiber
      const cleanup = { failed: false }
      if (fiber) this.teardown.set(fiber, cleanup)
      try {
        await row.update({ disabled: true })
        if (cleanup.failed || row.fiber?.uid) throw new Error('The market plugin did not finish cleanup.')
        this.ctx.loader.root.remove(mounted.entryId)
      } catch (error) {
        mounted.cleanupFailed = true
        throw error
      } finally { if (fiber) this.teardown.delete(fiber) }
    }
    this.mounted.delete(key)
    await this.removeTemporary(mounted.directory)
  }

  private async removeTemporary(directory: string): Promise<void> {
    const resolved = await realpath(directory).catch((error: unknown) => {
      if (missing(error)) return undefined
      throw error
    })
    if (resolved === undefined) return
    if (dirname(resolved) !== this.store) throw new Error('The market temporary directory is outside the market store.')
    await rm(resolved, { recursive: true, force: true, maxRetries: 3 })
  }
}
