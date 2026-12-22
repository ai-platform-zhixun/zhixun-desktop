/** Main-process synchronization of signed market withdrawals and confirmed Host outcomes. */
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { uptime } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { writeFileAtomic } from '@deepseek-ai/dsh-atomic-write'
import { z } from 'zod'
import { isPluginBlocked, marketRoutes, parsePolicyVersion, parseWithdrawalReceipt, type EmergencyPolicy } from './protocol/protocol.ts'
import { verifyEmergencyPolicy, type EmergencyPolicyTrust } from './protocol/signing.ts'
import { identifier, record } from './protocol/validation.ts'
import { isMarketEmployeeToken, parseMarketOrigin, parseMarketPublicKey } from './deployment.ts'
import { encodeRuntimeLeaseHeader, runtimeLeaseRemaining, runtimeLeaseRequestHeader, verifyRuntimeLease, type RuntimeLease } from './protocol/runtime-lease.ts'

/** The desktop checks for emergency blocks independently of catalog refresh. */
export const MARKET_POLICY_POLL_MS = 30_000
const runtimeLeaseRenewalMs = 120_000
const uptimeMs = () => Math.floor(uptime() * 1_000)

const identifierSchema = z.string().max(128).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const targetSchema = z.object({ pluginId: identifierSchema, version: z.string().max(120).min(1) })

/** Private IPC response from the Host responsible for stopping installed versions. */
export const marketPolicyApplicationSchema = z.object({
  sequence: z.int().nonnegative(), stopped: z.boolean(), targets: z.array(targetSchema).max(2_000),
})

/** The signed sequence examined by the Host and the outcome for matching installed versions. */
export type MarketPolicyApplication = z.infer<typeof marketPolicyApplicationSchema>

/** Host lifecycle operations; restart resolves only after the old process exits and its replacement is ready. */
export interface MarketPolicyHost {
  /**
   * @param mode Hot isolation, deadline enforcement, or verification after process replacement.
   * @returns The versions inspected against the locally accepted policy.
   */
  apply(mode: 'hot' | 'restarted' | 'lease-expired'): Promise<MarketPolicyApplication>
  /**
   * @param terminateMarketJob Bypass graceful teardown at the offline deadline.
   * @returns Completion of supervised replacement using the accepted policy file.
   */
  restart(terminateMarketJob?: boolean): Promise<void>
}

const jsonLimit = 1_048_576

async function readJson(response: Response): Promise<unknown> {
  const reader = response.body?.getReader()
  if (reader === undefined) throw new Error('Market policy response is empty')
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    for (;;) {
      const part = await reader.read()
      if (part.done) break
      size += part.value.byteLength
      if (size > jsonLimit) throw new Error('Market policy response exceeds the size limit')
      chunks.push(part.value)
    }
  } catch (error) {
    await reader.cancel()
    throw error
  } finally {
    reader.releaseLock()
  }
  const decoded: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
  return decoded
}

async function readOptional(path: string): Promise<string | undefined> {
  try { return await readFile(path, 'utf8') }
  catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined
    throw error
  }
}

interface Configuration {
  origin: string
  token: string
  trust: Omit<EmergencyPolicyTrust, 'minimumSequence'>
}

interface TerminalVersions {
  clientVersion: string
  runtimeVersion: string
  bundledPlugins?: { packageName: string; version: string }[]
  bundledSkills?: { name: string; version: string; sha256: string }[]
}

/** Read the configured market and its verified local state before launching the Host. */
export class EnterpriseMarket {
  /** Absolute path where the Host reads the signed policy. */
  readonly policyFile: string
  /** The Host can only use runtime authorization from this Desktop launch. */
  readonly runtimeSessionId = randomUUID()
  private readonly runtimeLeaseFile: string
  private readonly abort = new AbortController()
  private etag: string | null = null
  private application: MarketPolicyApplication | undefined
  private appliedSequence: number | undefined
  private readonly sent = new Map<string, 'deactivated' | 'failed'>()
  private pending: Promise<void> | undefined
  private versions?: TerminalVersions
  private bundledPluginsHeader: string | undefined
  private bundledSkillsHeader: string | undefined
  private lease?: RuntimeLease
  private expirationApplied?: RuntimeLease
  private expiryTimer?: ReturnType<typeof setTimeout>
  private onLeaseDeadline?: () => void
  private network: AbortController | undefined

  /**
   * @param directory Profile-specific state directory.
   * @param config Server origin, employee token, and pinned verification key.
   * @param instanceId Stable identifier used in policy checks and receipts.
   * @param cached Previously verified local policy, when present.
   * @param fetchResponse HTTP client for the configured market origin.
   */
  constructor(directory: string, private readonly config: Configuration, private readonly instanceId: string,
    private cached: EmergencyPolicy | undefined, private readonly fetchResponse: typeof fetch) {
    this.policyFile = join(directory, 'emergency-policy.json')
    this.runtimeLeaseFile = join(directory, 'runtime-lease.json')
  }

  /**
   * Check the advertised sequence and apply or acknowledge policy changes serially.
   * @param host The running Host and the means to replace it after an uncertain stop.
   * @returns Completion of the check and any authorized receipt writes.
   */
  refresh(host: MarketPolicyHost): Promise<void> {
    if (this.lease !== undefined && this.leaseRemaining() === 0 && this.expirationApplied !== this.lease) this.network?.abort()
    this.pending ??= this.check(host).finally(() => { this.pending = undefined })
    return this.pending
  }

  /** Attach packaged client and runtime versions to the existing policy heartbeat. */
  setVersions(versions: TerminalVersions): void {
    this.versions = versions
    const inventory = versions.bundledPlugins === undefined ? undefined : Buffer.from(JSON.stringify(versions.bundledPlugins)).toString('base64url')
    this.bundledPluginsHeader = inventory !== undefined && inventory.length <= 4096 ? inventory : undefined
    const skills = versions.bundledSkills === undefined ? undefined : Buffer.from(JSON.stringify(versions.bundledSkills)).toString('base64url')
    this.bundledSkillsHeader = skills !== undefined && skills.length <= 4096 ? skills : undefined
  }

  /** Call the Desktop supervisor when the cached authorization reaches its local deadline. */
  setLeaseDeadlineHandler(check: () => void): void {
    this.onLeaseDeadline = check
    this.scheduleLeaseDeadline()
  }

  /** Abort the current HTTP request and prevent future checks. */
  dispose(): void {
    this.abort.abort()
    clearTimeout(this.expiryTimer)
  }

  private leaseRemaining(): number {
    return this.lease ? runtimeLeaseRemaining(this.lease, Date.now(), uptimeMs()) : 0
  }

  private scheduleLeaseDeadline(): void {
    clearTimeout(this.expiryTimer)
    const remaining = this.leaseRemaining()
    if (remaining > 0 && this.onLeaseDeadline !== undefined && !this.abort.signal.aborted) {
      this.expiryTimer = setTimeout(() => {
        if (this.leaseRemaining() > 0) this.scheduleLeaseDeadline()
        else {
          this.network?.abort()
          this.onLeaseDeadline?.()
        }
      }, remaining)
      this.expiryTimer.unref()
    }
  }

  private async request(path: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers)
    headers.set('Authorization', `Bearer ${this.config.token}`)
    headers.set('X-Zhixun-Instance-Id', this.instanceId)
    const response = await this.fetchResponse(new URL(path, this.config.origin), {
      ...init, headers, redirect: 'error', signal: AbortSignal.any([this.abort.signal, AbortSignal.timeout(8_000),
        ...(this.network ? [this.network.signal] : [])]),
    })
    if (!response.ok && response.status !== 304) {
      await response.body?.cancel()
      throw new Error(`Enterprise market request failed (HTTP ${response.status})`)
    }
    return response
  }

  private async check(host: MarketPolicyHost): Promise<void> {
    this.abort.signal.throwIfAborted()
    await this.enforceExpiredLease(host)
    this.network = new AbortController()
    try { await this.syncFromServer(host) }
    finally {
      this.network = undefined
      if (!this.abort.signal.aborted) await this.enforceExpiredLease(host)
    }
  }

  private async enforceExpiredLease(host: MarketPolicyHost): Promise<void> {
    if (this.lease !== undefined && this.expirationApplied !== this.lease && this.leaseRemaining() === 0 && this.cached !== undefined) {
      this.application = undefined
      const stopped = await this.apply(host, this.cached, true)
      if (!stopped.stopped) throw new Error('The expired market plugin Host could not be isolated.')
      this.expirationApplied = this.lease
      this.application = stopped
    }
  }

  private async syncFromServer(host: MarketPolicyHost): Promise<void> {
    const headers = new Headers()
    if (this.versions) {
      headers.set('X-Zhixun-Client-Version', this.versions.clientVersion)
      headers.set('X-Zhixun-Runtime-Version', this.versions.runtimeVersion)
    }
    if (this.bundledPluginsHeader !== undefined) headers.set('X-Zhixun-Bundled-Plugins', this.bundledPluginsHeader)
    if (this.bundledSkillsHeader !== undefined) headers.set('X-Zhixun-Bundled-Skills', this.bundledSkillsHeader)
    if (this.etag !== null) headers.set('If-None-Match', this.etag)
    if (this.appliedSequence !== undefined) headers.set('X-Zhixun-Applied-Policy-Sequence', String(this.appliedSequence))
    const requestedAt = uptimeMs()
    const requestLease = this.lease === undefined || this.leaseRemaining() <= MARKET_POLICY_POLL_MS
      || requestedAt - this.lease.uptimeMs >= runtimeLeaseRenewalMs
    const challenge = requestLease ? { sessionId: this.runtimeSessionId, nonce: randomUUID(), uptimeMs: requestedAt } : undefined
    if (challenge) headers.set(runtimeLeaseRequestHeader, encodeRuntimeLeaseHeader(challenge))
    const response = await this.request(marketRoutes.policyVersion, { headers })
    let signedLease: unknown
    if (response.status === 304) {
      if (this.etag === null || this.cached === undefined) throw new Error('Market returned an unexpected unchanged policy')
    } else {
      const { runtimeLease, ...version } = record(await readJson(response), '$.policyVersion', ['schemaVersion', 'sequence', 'runtimeLease'])
      signedLease = runtimeLease
      const { sequence } = parsePolicyVersion(version)
      if (this.cached !== undefined && sequence < this.cached.sequence) throw new Error('Market offered an older emergency policy')
      if (this.cached?.sequence !== sequence) {
        const envelope = await readJson(await this.request(marketRoutes.emergencyPolicy))
        const policy = verifyEmergencyPolicy(envelope, { ...this.config.trust, minimumSequence: sequence })
        await writeFileAtomic(this.policyFile, JSON.stringify(envelope) + '\n', { mode: 0o600, dirMode: 0o700 })
        this.cached = policy
        this.application = undefined
        this.sent.clear()
      }
      this.etag = response.headers.get('etag')
    }
    const policy = this.cached
    if (policy === undefined) throw new Error('Market policy was not loaded')
    if (challenge && signedLease !== undefined) {
      const lease = verifyRuntimeLease(signedLease, { ...this.config.trust, token: this.config.token, instanceId: this.instanceId, sessionId: this.runtimeSessionId })
      if (lease.nonce !== challenge.nonce || lease.uptimeMs !== challenge.uptimeMs || lease.sequence > policy.sequence) {
        throw new Error('Market runtime authorization does not match the active heartbeat and verified policy')
      }
      if (lease.sequence === policy.sequence && runtimeLeaseRemaining(lease, Date.now(), uptimeMs()) > 0) {
        await this.enforceExpiredLease(host)
        this.network?.signal.throwIfAborted()
        await writeFileAtomic(this.runtimeLeaseFile, JSON.stringify(signedLease) + '\n', { mode: 0o600, dirMode: 0o700 })
        this.lease = lease
        this.application = undefined
        this.scheduleLeaseDeadline()
      }
    }
    this.abort.signal.throwIfAborted()
    const application = this.application ?? await this.apply(host, policy)
    if (application.stopped) this.application = application
    for (const target of application.targets) {
      if (!isPluginBlocked(policy, target.pluginId, target.version)) continue
      const status = application.stopped ? 'deactivated' : 'failed'
      const key = `${target.pluginId}@${target.version}`
      if (this.sent.get(key) === status) continue
      const receipt = parseWithdrawalReceipt({ schemaVersion: 1, policySequence: policy.sequence, instanceId: this.instanceId,
        ...target, status, ...(status === 'failed' ? { failureCode: 'host-isolation-unconfirmed' } : {}) })
      const result = await this.request(marketRoutes.withdrawalReceipts, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(receipt),
      })
      if (result.status !== 204) throw new Error('Market did not acknowledge the withdrawal receipt')
      this.sent.set(key, status)
    }
    if (application.stopped) this.appliedSequence = policy.sequence
  }

  private async apply(host: MarketPolicyHost, policy: EmergencyPolicy, leaseExpired = false): Promise<MarketPolicyApplication> {
    const apply = async (mode: Parameters<MarketPolicyHost['apply']>[0]) => {
      const result = await host.apply(mode)
      if (result.sequence !== policy.sequence) throw new Error('Host answered for a different emergency policy sequence')
      return result
    }
    const initial = await apply(leaseExpired ? 'lease-expired' : 'hot').catch((_error: unknown) => undefined)
    if (initial?.stopped === true) return initial
    this.abort.signal.throwIfAborted()
    try {
      await host.restart(leaseExpired)
      return await apply('restarted')
    } catch (error) {
      if (initial === undefined || initial.targets.length === 0) throw error
      return initial
    }
  }
}

/**
 * Load explicit enterprise trust and the previous accepted policy when emergency synchronization is configured.
 * @param environment Desktop launch configuration.
 * @param directory Profile-specific state directory.
 * @param fetchResponse HTTP client; defaults to Node fetch.
 * @param packagedPublicKey Pinned public key from a validated deployment resource.
 * @returns The synchronizer, or undefined when no trust settings are provisioned.
 */
export async function openEnterpriseMarket(environment: NodeJS.ProcessEnv, directory: string,
  fetchResponse = fetch, packagedPublicKey?: string): Promise<EnterpriseMarket | undefined> {
  const organization = environment.ZHIXUN_MARKET_ORGANIZATION_ID
  const keyFile = environment.ZHIXUN_MARKET_PUBLIC_KEY_FILE
  if (organization === undefined && keyFile === undefined && packagedPublicKey === undefined) return undefined
  const organizationId = identifier(organization, 'ZHIXUN_MARKET_ORGANIZATION_ID')
  let pem = packagedPublicKey
  if (pem === undefined) {
    if (keyFile === undefined || !isAbsolute(keyFile)) throw new Error('ZHIXUN_MARKET_PUBLIC_KEY_FILE must be an absolute PEM path')
    pem = await readFile(keyFile, 'utf8')
  }
  const publicKey = parseMarketPublicKey(pem)
  const token = environment.ZHIXUN_MARKET_TOKEN
  if (!isMarketEmployeeToken(token)) throw new Error('Set an employee ZHIXUN_MARKET_TOKEN')
  const origin = parseMarketOrigin(environment.ZHIXUN_MARKET_URL, packagedPublicKey === undefined)
  const trust = { publicKey, organizationId }
  const saved = await readOptional(join(directory, 'emergency-policy.json'))
  const cached = saved === undefined ? undefined : verifyEmergencyPolicy(JSON.parse(saved), { ...trust, minimumSequence: 0 })
  const idPath = join(directory, 'instance-id')
  const existing = await readOptional(idPath)
  const instanceId = existing === undefined ? randomUUID() : identifier(existing.trim(), 'instance-id')
  if (existing === undefined) await writeFileAtomic(idPath, `${instanceId}\n`, { mode: 0o600, dirMode: 0o700 })
  return new EnterpriseMarket(directory, { origin, token, trust }, instanceId, cached, fetchResponse)
}
