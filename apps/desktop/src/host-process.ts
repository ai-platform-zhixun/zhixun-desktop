/** Electron Node-mode child lifecycle for the shared Web application. */

import { spawn, type ChildProcess, type Serializable } from 'node:child_process'
import { DesktopParentAuthentication } from './parent-authentication.ts'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { z } from 'zod'
import type { PlatformSession } from '@deepseek-ai/dsh-deepseek-account'
import { desktopNodeEnvironment } from './node-environment.ts'
import { marketPolicyApplicationSchema, type MarketPolicyApplication } from './enterprise-market/sync.ts'
import { parsePluginOperationRecord, type PluginOperationRecord, type PluginOperationRunId } from '@deepseek-ai/dsh-plugin-manager/diagnostic'

/** The parts of a spawned Host process a {@link DesktopHostChannel} uses; a `ChildProcess` satisfies it. */
export interface DesktopHostChild {
  readonly pid?: number | undefined
  readonly connected: boolean
  send(message: Serializable, callback?: (error: Error | null) => void): boolean
  kill(signal?: NodeJS.Signals): boolean
}

/**
 * An additional message exchange over one Host process's IPC channel, owned by a Main feature.
 * `attach` runs once per spawned Host before any message arrives.
 */
export interface DesktopHostChannel {
  /**
   * @param child - The spawned Host process; the channel sends on it only while it is connected.
   * @param host - `fail` reports an unexpected Host failure; `stopping` is true once Main requested teardown.
   * @returns Receiver offered every Host message first; true claims the message, false leaves it to the shell events.
   */
  attach(child: DesktopHostChild, host: { fail(error: Error): void; stopping(): boolean }): (message: unknown) => boolean
}

interface ReadyEvent {
  readonly type: 'ready'
  readonly url: string
  readonly injections?: readonly unknown[] | undefined
}

interface FatalEvent {
  readonly type: 'fatal'
  readonly message: string
  /** The Host's complete inspected error: stack, enumerable properties, cause chain. */
  readonly diagnostic?: string
}

interface PlatformSessionEvent {
  readonly type: 'platform-session'
  readonly session: PlatformSession | null
}

type DesktopHostEvent = ReadyEvent | FatalEvent | PlatformSessionEvent | {
  readonly type: 'starting'
  readonly runId: PluginOperationRunId
} | { readonly type: 'shutdown-complete' } | {
  readonly type: 'file-drag-resource'
  readonly requestId: number
  readonly resource: { readonly path: string; readonly sha256: string; readonly size: number } | null
  readonly error?: string
} | {
  readonly type: 'update-tasks'
  readonly requestId: number
  readonly active: boolean
  readonly error?: string
} | {
  readonly type: 'quit-inspection'
  readonly requestId: number
  readonly activeTasks: boolean
  readonly scheduledTasks: boolean
  readonly error?: string
} | {
  readonly type: 'employee-key-reveal'
  readonly requestId: number
  readonly value: string | null
  readonly error?: never
} | (MarketPolicyApplication & {
  readonly type: 'market-apply-emergency'
  readonly requestId: number
  readonly error?: string
})

/** Correlated answer to one shell control request. */
type DesktopHostControlResponse = Extract<DesktopHostEvent, { readonly requestId: number }>

/** What quitting now would affect, as reported by the Host. */
export interface DesktopQuitInspection {
  readonly activeTasks: boolean
  readonly scheduledTasks: boolean
}

/** Quit inspection deadline; a slower Host counts as unknown work and the shell asks before quitting. */
export const QUIT_INSPECTION_DEADLINE_MS = 2_000

const MAX_HOST_DIAGNOSTIC_CHARS = 64 * 1024
const runIdSchema = z.uuid()

function isOwnedHostUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return (url.protocol === 'http:' || url.protocol === 'https:')
      && url.hostname === '127.0.0.1' && url.username === '' && url.password === ''
      && url.pathname === '/' && url.search === '' && url.hash === ''
  } catch (_invalidUrl) {
    return false
  }
}

interface MarketProcessJob {
  activeProcessCount(): number
  terminate(): void
  close(): void
}

async function resolveMarketProcessJob(runtimeDir: string): Promise<(pid: number) => MarketProcessJob> {
  // Resolve the process primitives and native Koffi dependency from the packaged DSH runtime.
  const url = pathToFileURL(join(runtimeDir, 'node_modules', '@deepseek-ai', 'dsh-win32-process', 'lib', 'index.js'))
  const runtime = await import(url.href) as { attachProcessJob?: (pid: number) => MarketProcessJob }
  if (typeof runtime.attachProcessJob !== 'function') throw new Error('enterprise market: Windows Job support is missing from the Desktop runtime')
  return runtime.attachProcessJob
}

function isDesktopHostEvent(message: unknown): message is DesktopHostEvent {
  if (typeof message !== 'object' || message === null || !('type' in message)) return false
  const candidate = message as Record<string, unknown>
  switch (candidate.type) {
    case 'starting':
      return runIdSchema.safeParse(candidate.runId).success
    case 'shutdown-complete':
      return true
    case 'ready':
      return isOwnedHostUrl(candidate.url)
    case 'platform-session': {
      const session = candidate.session
      if (session === null) return true
      if (typeof session !== 'object' || !('origin' in session) || !('token' in session)
        || typeof session.origin !== 'string' || typeof session.token !== 'string' || session.token.length === 0) return false
      if (!('userId' in session) || (session.userId !== null
        && (typeof session.userId !== 'string' || session.userId.length === 0))) return false
      if ('embeddedPageDist' in session && typeof session.embeddedPageDist !== 'string') return false
      if ('requestHeaders' in session && (typeof session.requestHeaders !== 'object' || session.requestHeaders === null
        || Array.isArray(session.requestHeaders)
        || Object.entries(session.requestHeaders).some(([name, value]) => typeof value !== 'string'
          || name !== name.toLowerCase() || /[\r\n]/.test(value)
          || ['authorization', 'x-dsh-auth-token', 'host', 'content-length', 'transfer-encoding', 'connection', 'content-type'].includes(name)))) return false
      try {
        const url = new URL(session.origin)
        return url.origin === session.origin && !url.username && !url.password
          && (url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))
      } catch { return false }
    }
    case 'fatal':
      return typeof candidate.message === 'string' && (candidate.diagnostic === undefined || typeof candidate.diagnostic === 'string')
    case 'update-tasks':
      return Number.isSafeInteger(candidate.requestId) && typeof candidate.active === 'boolean'
        && (candidate.error === undefined || typeof candidate.error === 'string')
    case 'file-drag-resource': {
      const resource = candidate.resource
      return Number.isSafeInteger(candidate.requestId) && (candidate.error === undefined || typeof candidate.error === 'string')
        && (resource === null || (typeof resource === 'object' && 'path' in resource && typeof resource.path === 'string'
          && 'sha256' in resource && typeof resource.sha256 === 'string' && /^[a-f0-9]{64}$/u.test(resource.sha256)
          && 'size' in resource && typeof resource.size === 'number' && Number.isSafeInteger(resource.size) && resource.size >= 0))
    }
    case 'quit-inspection':
      return Number.isSafeInteger(candidate.requestId) && typeof candidate.activeTasks === 'boolean'
        && typeof candidate.scheduledTasks === 'boolean' && (candidate.error === undefined || typeof candidate.error === 'string')
    case 'employee-key-reveal':
      return Number.isSafeInteger(candidate.requestId) && candidate.error === undefined
        && (candidate.value === null || typeof candidate.value === 'string')
    case 'market-apply-emergency':
      return Number.isSafeInteger(candidate.requestId) && marketPolicyApplicationSchema.safeParse(candidate).success
        && (candidate.error === undefined || typeof candidate.error === 'string')
    default:
      return false
  }
}

async function exitsWithin(exit: Promise<void>, milliseconds: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => { resolve(false) }, milliseconds)
    timer.unref()
  })
  try {
    return await Promise.race([exit.then(() => true), timeout])
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

/** Host readiness plus the parent-owned credential used only by the main process. */
export interface DesktopHostReady {
  readonly url: string
  readonly injections?: readonly unknown[] | undefined
  /** Cookie header for the owned Host; synthesized locally and never received from the renderer. */
  readonly authenticationCookie: string
}

/** The child has exited, but task teardown did not finish successfully. */
export class DesktopHostUncleanExitError extends Error {}

/**
 * A Host failure reported over IPC before the process exited. `message` is what
 * the Host chose to show; `diagnostic` is its complete inspected error, kept
 * separately so a crash report can print it verbatim instead of a string escaped
 * inside another error's properties.
 */
export class DesktopHostFatalError extends Error {
  readonly #diagnostic: string | undefined

  /**
   * @param message - The Host's failure message.
   * @param diagnostic - The Host's inspected error, when the Host supplied one.
   */
  constructor(message: string, diagnostic: string | undefined) {
    super(message)
    this.#diagnostic = diagnostic
  }

  /** The Host's inspected error; a getter so `util.inspect` of this error does not repeat it as an escaped property. */
  get diagnostic(): string | undefined { return this.#diagnostic }
}

/** Launch configuration and Main-process listeners for one Desktop Host. */
export interface DesktopHostProcessOptions {
  /** Read only the current employee's personal chat settings for managed sessions. */
  readonly readPersonal?: (() => Promise<{ soul: string; agents: string; salutation: string }>) | undefined
  /** Loopback inspector port for workspace development. */
  readonly inspectPort?: number | undefined
  /** Environment inherited by the Host and its plugin subprocesses. Defaults to the current process environment. */
  readonly environment?: NodeJS.ProcessEnv
  /** Dependency payload exposed to the profile as `DSH_PRIMARY_RUNTIME`. */
  readonly primaryRuntime?: string
  /** Bundled pnpm entry and Node launcher directory, scoped to package operations. */
  readonly packageManager?: { readonly pnpm: string; readonly nodeBin: string }
  /** Absolute path of the receiver preinstalled by Desktop. */
  readonly frameReceiverPath?: string
  /** Receives the first unexpected child failure, including after readiness. */
  readonly onFailure?: ((error: Error) => void) | undefined
  /** Private credential updates for embedded Platform views. */
  readonly onPlatformSession?: (session: PlatformSession | null) => void
  /** Diagnostic sink; malformed records are ignored without failing the Host. */
  readonly onPluginOperation?: (record: PluginOperationRecord) => void
  /** Feature exchanges attached before the spawned Host sends its first message. */
  readonly channels?: readonly DesktopHostChannel[]
}

/** One Web backend running under the Electron executable in Node mode. */
export class DesktopHostProcess {
  readonly #authentication = new DesktopParentAuthentication()
  private runId: PluginOperationRunId | undefined
  private child: ChildProcess | undefined
  private readyResolve!: (ready: DesktopHostReady) => void
  private readyReject!: (error: Error) => void
  private readonly readyPromise = new Promise<DesktopHostReady>((resolve, reject) => {
    this.readyResolve = resolve
    this.readyReject = reject
  })
  private exitPromise: Promise<void> | undefined
  private rootExitPromise: Promise<void> | undefined
  private marketJob: MarketProcessJob | undefined
  private marketJobCompletion: Promise<boolean> | undefined
  private stderr = ''
  private failureReported = false
  private stopping = false
  private shutdownCompleted = false
  private nextControlId = 1
  private readonly controlRequests = new Map<number, {
    resolve: (response: DesktopHostControlResponse) => void
    reject: (error: Error) => void
  }>()

  /**
   * @param node - Absolute Electron executable in Node mode.
   * @param runtimeDir - Immutable packages carried by the current application.
   * @param projectDir - Desktop plugin profile and child working directory.
   * @param options - Launch configuration and listeners for this child.
   */
  constructor(
    private readonly node: string,
    private readonly runtimeDir: string,
    private readonly projectDir: string,
    private readonly options: DesktopHostProcessOptions = {},
  ) {}

  /**
   * Start this child once and await its Web application URL.
   * @returns Ready facts supplied by the child after application startup.
   */
  async start(): Promise<DesktopHostReady> {
    if (this.child !== undefined) return this.readyPromise
    const supervise = Boolean((this.options.environment ?? process.env).ZHIXUN_MARKET_POLICY_FILE)
    if (supervise && process.platform !== 'win32') throw new Error('enterprise market: the supervised Host requires Windows')
    const attach = supervise ? await resolveMarketProcessJob(this.runtimeDir) : undefined
    if (this.child !== undefined) return this.readyPromise
    if (this.stopping) throw new Error('dsh desktop host stopped during startup')
    const entry = join(this.runtimeDir, 'node_modules', '@deepseek-ai', 'dsh-desktop-host', 'lib', 'index.js')
    const { inspectPort, primaryRuntime, packageManager, frameReceiverPath, environment = process.env, channels = [] } = this.options
    const child = spawn(this.node, [
      '--expose-internals',
      ...(inspectPort === undefined ? [] : [`--inspect=127.0.0.1:${String(inspectPort)}`]),
      entry,
      this.runtimeDir,
      this.projectDir,
      // Empty asks the Host for the payload beside its runtime directory, so that layout has one owner.
      primaryRuntime ?? '',
      ...packageManager === undefined ? [] : [packageManager.pnpm, packageManager.nodeBin],
      ...(frameReceiverPath === undefined ? [] : ['--frame-receiver-path', frameReceiverPath]),
    ], {
      cwd: this.projectDir,
      env: desktopNodeEnvironment(this.node, undefined, { ...environment, ZHIXUN_MARKET_SUPERVISED: supervise ? '1' : undefined }),
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    })
    this.child = child
    child.stderr?.setEncoding('utf8')
    child.stderr?.on('data', (chunk: string) => { this.stderr = (this.stderr + chunk).slice(-MAX_HOST_DIAGNOSTIC_CHARS) })
    child.stdout?.pipe(process.stdout)
    const receivers = channels.map(channel => channel.attach(child, {
      fail: (error) => { this.fail(error) },
      stopping: () => this.stopping,
    }))
    child.on('message', (message: unknown) => {
      if (typeof message === 'object' && message !== null && 'type' in message && message.type === 'personal-request') {
        if (!('id' in message) || !Number.isSafeInteger(message.id)) return
        const { id } = message
        const reply = (value?: { soul: string; agents: string; salutation: string }) => {
          if (child.connected) child.send({ type: 'personal-response', id, value }, () => {})
        }
        if (this.options.readPersonal) void this.options.readPersonal().then(reply, () => reply())
        else reply()
        return
      }
      if (typeof message === 'object' && message !== null && 'type' in message && message.type === 'plugin-operation') {
        const record = 'record' in message ? parsePluginOperationRecord(message.record) : undefined
        if (record !== undefined && record.runId === this.runId) {
          try { this.options.onPluginOperation?.(record) }
          catch (_error) {
            // Diagnostic persistence cannot invalidate the Host's business IPC channel.
            console.error('desktop plugin operation diagnostic sink failed')
          }
        }
        return
      }
      if (receivers.some(receive => receive(message))) return
      if (!isDesktopHostEvent(message)) {
        this.fail(new Error('dsh desktop host sent an invalid IPC event'))
        child.kill('SIGTERM')
        return
      }
      if (message.type === 'starting') {
        if (this.runId === undefined && !this.failureReported && !this.stopping) {
          this.runId = message.runId
          void this.#authentication.deliver(child).catch((error: unknown) => {
            this.fail(error instanceof Error ? error : new Error(String(error)))
            child.kill('SIGTERM')
          })
        }
      }
      else if (message.type === 'ready') {
        void this.#authentication.readyCookie().then((authenticationCookie) => {
          if (this.failureReported || this.stopping) return
          this.readyResolve({ url: message.url, injections: message.injections, authenticationCookie })
        }, (error: unknown) => {
          this.fail(error instanceof Error ? error : new Error(String(error)))
          child.kill('SIGTERM')
        })
      }
      else if (message.type === 'platform-session') this.options.onPlatformSession?.(message.session)
      else if (message.type === 'shutdown-complete') {
        if (this.stopping) this.shutdownCompleted = true
        else this.fail(new Error('dsh desktop host acknowledged an unrequested shutdown'))
      }
      else if (message.type === 'fatal') this.fail(new DesktopHostFatalError(message.message, message.diagnostic))
      else {
        const request = this.controlRequests.get(message.requestId)
        if (message.error === undefined || message.type === 'market-apply-emergency') request?.resolve(message)
        else request?.reject(new Error(message.error))
      }
    })
    child.once('error', (error) => { this.fail(error) })
    if (supervise) this.rootExitPromise = new Promise<void>((resolve) => {
      child.once('exit', () => { resolve() })
      child.once('error', () => { resolve() })
    })
    this.exitPromise = new Promise<void>((resolve) => {
      child.once('close', (code) => {
        const suffix = this.stderr.trim() === '' ? '' : `: ${this.stderr.trim()}`
        if (code !== 0 && code !== null) this.fail(new Error(`dsh desktop host exited with ${String(code)}${suffix}`))
        else this.fail(new Error(`dsh desktop host stopped${suffix}`))
        resolve()
      })
    })
    if (attach !== undefined) {
      try {
        if (child.pid === undefined) throw new Error('enterprise market: Host process is unavailable for supervision')
        this.marketJob = attach(child.pid)
        child.send({ type: 'market-supervision-ready' }, (error) => {
          if (error !== null) this.fail(error)
        })
      } catch (error) {
        this.fail(error instanceof Error ? error : new Error('enterprise market: could not supervise Host', { cause: error }))
        child.kill('SIGTERM')
      }
    }
    return this.readyPromise
  }

  /**
   * Inspect active work or lock request admission for update handoff.
   * @param action - Read-only inspection, admission lock, or recovery unlock.
   * @returns Whether live tasks would be affected. Locking drains admitted API requests before inspecting tasks;
   * an unanswered drain fails at the control-request deadline without authorizing installation.
   */
  async updateTasks(action: 'inspect' | 'lock' | 'unlock'): Promise<boolean> {
    const response = await this.control({ type: 'update-tasks', action }, 10_000, 'desktop update: task inspection timed out', 'desktop update')
    if (response.type !== 'update-tasks') throw new Error('desktop update: Host answered with a different control response')
    return response.active
  }

  /**
   * Ask the Host what quitting now would interrupt.
   * @returns Active tasks and armed scheduled reminders; rejects when the Host is unavailable or misses
   * {@link QUIT_INSPECTION_DEADLINE_MS}, and the shell then asks before quitting.
   */
  async inspectQuit(): Promise<DesktopQuitInspection> {
    const response = await this.control({ type: 'quit-inspection' }, QUIT_INSPECTION_DEADLINE_MS, 'desktop quit: inspection timed out', 'desktop quit')
    if (response.type !== 'quit-inspection') throw new Error('desktop quit: Host answered with a different control response')
    return { activeTasks: response.activeTasks, scheduledTasks: response.scheduledTasks }
  }

  /** Resolve the pilot gateway credential through the private child channel. */
  async revealEmployeeKey(): Promise<string | null> {
    const response = await this.control({ type: 'employee-key-reveal' }, 5_000,
      'desktop: employee key request timed out', 'desktop employee key')
    if (response.type !== 'employee-key-reveal') throw new Error('desktop: unexpected employee key response')
    return response.value
  }

  /**
   * @param mode Hot isolation, deadline enforcement, or startup verification after the old Job is confirmed empty.
   * @returns The Host's verified policy sequence and per-version shutdown targets.
   */
  async applyMarketPolicy(mode: 'hot' | 'restarted' | 'lease-expired' = 'hot'): Promise<MarketPolicyApplication> {
    const response = await this.control({ type: 'market-apply-emergency' }, mode === 'lease-expired' ? 2_000 : 12_000,
      'enterprise market: Host policy response timed out', 'enterprise market')
    if (response.type !== 'market-apply-emergency') throw new Error('enterprise market: unexpected Host policy response')
    let stopped = response.stopped
    if (mode !== 'restarted' && stopped && response.targets.length > 0 && this.marketJob !== undefined) {
      try { stopped = this.marketJob.activeProcessCount() === 1 }
      catch (error) {
        console.warn('enterprise market: Host Job accounting is unavailable', error)
        stopped = false
      }
    }
    return { sequence: response.sequence, stopped, targets: response.targets }
  }

  /**
   * @param address - Session-scoped file reference.
   * @param signal - preparation cancellation.
   * @returns privately authorized local resource, or null when nonlocal.
   */
  async resolveDragResource(address: string, signal?: AbortSignal): Promise<
    { readonly path: string; readonly sha256: string; readonly size: number } | null
  > {
    const response = await this.control({ type: 'file-drag-resource', address }, 12_000, 'File drag authorization timed out', 'file drag', signal)
    if (response.type !== 'file-drag-resource') throw new Error('Host returned a different control response')
    return response.resource
  }

  private async control(
    request: { readonly type: 'update-tasks'; readonly action: 'inspect' | 'lock' | 'unlock' } | { readonly type: 'quit-inspection' }
      | { readonly type: 'file-drag-resource'; readonly address: string } | { readonly type: 'employee-key-reveal' }
      | { readonly type: 'market-apply-emergency' },
    deadlineMs: number, deadlineMessage: string, operation: string, signal?: AbortSignal,
  ): Promise<DesktopHostControlResponse> {
    const child = this.child
    if (child === undefined || !child.connected || this.failureReported || this.stopping) {
      throw new Error(`${operation}: Host is unavailable`)
    }
    signal?.throwIfAborted()
    const requestId = this.nextControlId++
    let timer: ReturnType<typeof setTimeout> | undefined
    const abort = (): void => {
      if (request.type === 'file-drag-resource' && child.connected) child.send({ type: 'file-drag-cancel', requestId }, (_error) => {
        // The request still rejects locally if the Host has disconnected.
      })
      const reason: unknown = signal?.reason
      this.controlRequests.get(requestId)?.reject(reason instanceof Error ? reason : new Error(deadlineMessage))
    }
    try {
      return await new Promise<DesktopHostControlResponse>((resolve, reject) => {
        this.controlRequests.set(requestId, { resolve, reject })
        timer = setTimeout(abort, deadlineMs)
        signal?.addEventListener('abort', abort, { once: true })
        child.send({ ...request, requestId }, (error) => { if (error !== null) reject(error) })
      })
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
      this.controlRequests.delete(requestId)
    }
  }

  /**
   * Request teardown and await child exit, escalating termination when needed.
   * @param requireGraceful - Reject update handoff after forced termination or unsuccessful child exit.
   * @param terminateMarketJob - Terminate the Windows Job without waiting for plugin teardown at authorization expiry.
   * @returns Completion of owned process teardown. DesktopHostUncleanExitError confirms exit but refuses installation;
   * other failures do not confirm exit.
   */
  async stop(requireGraceful = false, terminateMarketJob = false): Promise<void> {
    this.stopping = true
    const child = this.child
    if (child === undefined) return
    this.options.onPlatformSession?.(null)
    const force = terminateMarketJob && this.marketJob !== undefined
    if (!force && child.connected) child.send({ type: 'shutdown' }, (error) => { if (error !== null) this.fail(error) })
    const exited = this.exitPromise ?? Promise.resolve()
    const graceful = !force && await exitsWithin(this.rootExitPromise ?? exited, 10_000)
    let forced = false
    if (this.marketJob !== undefined) {
      this.marketJobCompletion ??= this.drainMarketJob(this.marketJob)
      forced = await this.marketJobCompletion
      if (!await exitsWithin(exited, 5_000)) throw new Error('enterprise market: Host pipes did not close after Job termination')
    } else {
      if (!graceful) child.kill('SIGTERM')
      if (!await exitsWithin(exited, 5_000)) {
        child.kill('SIGKILL')
        if (!await exitsWithin(exited, 5_000)) {
          throw new Error('dsh desktop host did not exit after SIGKILL')
        }
      }
    }
    this.child = undefined
    if (requireGraceful && (!graceful || forced || child.exitCode !== 0 || !this.shutdownCompleted)) {
      // This diagnostic reaches expandable UI; arbitrary plugin stderr can contain credentials.
      throw new DesktopHostUncleanExitError(`desktop update: Host did not complete graceful task teardown (exit ${String(child.exitCode)}, signal ${String(child.signalCode)}, shutdown acknowledged ${String(this.shutdownCompleted)}, graceful deadline exceeded ${String(!graceful)}, Job terminated ${String(forced)})`)
    }
  }

  private async drainMarketJob(job: MarketProcessJob): Promise<boolean> {
    try {
      if (job.activeProcessCount() === 0) return false
      job.terminate()
      const deadline = performance.now() + 5_000
      while (job.activeProcessCount() !== 0) {
        if (performance.now() >= deadline) throw new Error('enterprise market: Windows Job did not become empty')
        await delay(25)
      }
      return true
    } finally {
      // Closing an unconfirmed Job still triggers kill-on-close. The rejected completion cannot authorize a restart.
      job.close()
    }
  }

  private fail(error: Error): void {
    if (this.runId !== undefined) Object.assign(error, { hostRunId: this.runId })
    this.options.onPlatformSession?.(null)
    this.readyReject(error)
    for (const request of this.controlRequests.values()) request.reject(error)
    this.controlRequests.clear()
    if (!this.failureReported && !this.stopping) {
      this.failureReported = true
      try { this.options.onFailure?.(error) } catch (listenerError) {
        console.error('desktop host failure listener failed', listenerError)
      }
    }
  }
}
