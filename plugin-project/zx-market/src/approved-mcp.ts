/** Connect exact enterprise-approved MCP templates within the Host's lifetime. */
import { createHash } from 'node:crypto'
import type { Context } from '@deepseek-ai/cordis'
import type McpServerManager from '@deepseek-ai/dsh-mcp-manager'
import type { KeylessMcpTemplate } from '../../../../zhixun-server/packages/protocol/src/resources.ts'

/** Read an employee-visible template after authenticating and verifying its artifact. */
export interface ApprovedMcpSource {
  /**
   * @param id - The requested template identity.
   * @param version - Its exact published version.
   * @param signal - Optional cancellation. Without it, the source's own budget applies.
   * @returns The verified template for exactly this identity.
   */
  approvedMcpTemplate(id: string, version: string, signal?: AbortSignal, expectedHash?: string): Promise<KeylessMcpTemplate>
}

/** Browser-safe action result. Server diagnostics and tool names remain in the Host. */
export type ApprovedMcpResult =
  | { status: 'tested' | 'connected'; toolCount: number }
  | { status: 'disconnected' }
  | { status: 'failed'; reason: 'unavailable' | 'not-approved' | 'connect' | 'list' | 'cleanup' | 'cancelled' }

type Registration = {
  id: string
  version: string
  name: string
  url: string
  manager: McpServerManager
  dispose: () => void
}

const actionBudgetMs = 12_000

function serverName(id: string, version: string): string {
  return `zhxm_${createHash('sha256').update(JSON.stringify([id, version])).digest('hex').slice(0, 24)}`
}

/** Owns explicit session-scoped enterprise MCP connections. */
export class ApprovedMcpRuntime {
  private readonly lifetime = new AbortController()
  private readonly registrations = new Map<string, Registration>()
  private readonly interrupted = new Set<string>()
  private tail = Promise.resolve<unknown>(undefined)
  private closing?: Promise<void>

  /**
   * @param ctx - The market plugin context, used to resolve the Host's live MCP manager.
   * @param source - The authenticated source of exact, verified templates.
   */
  constructor(private readonly ctx: Context, private readonly source: ApprovedMcpSource) {
    ctx.effect(() => () => this.close(), 'zx-market: approved MCP registrations')
  }

  /**
   * Perform one negotiation and tool listing, then close the probe without registering tools.
   * @param id - Employee-visible approved template identity.
   * @param version - Exact published template version.
   * @param signal - Optional cancellation for this action. The Host lifetime always bounds the action.
   * @returns A tool count after confirmed cleanup or a sanitized failure reason.
   */
  probe(id: string, version: string, signal?: AbortSignal, expectedHash?: string): Promise<ApprovedMcpResult> {
    return this.serial(async () => {
      const active = this.actionSignal(signal)
      const template = await this.template(id, version, active, expectedHash)
      if (template === undefined) return { status: 'failed', reason: active.aborted ? 'cancelled' : 'not-approved' }
      try {
        const { Config, probeServer } = await import('@deepseek-ai/dsh-mcp-client')
        const result = await probeServer(this.ctx, Config({ transport: 'streamable-http', url: template.url,
          serverName: serverName(id, version), rejectRedirects: true }), { signal: active })
        if (!result.closeConfirmed || result.cleanupError !== undefined) return { status: 'failed', reason: 'cleanup' }
        if (active.aborted) return { status: 'failed', reason: 'cancelled' }
        return result.ok ? { status: 'tested', toolCount: result.toolNames.length } : { status: 'failed', reason: result.stage }
      } catch (_error) {
        return { status: 'failed', reason: active.aborted ? 'cancelled' : 'connect' }
      }
    })
  }

  /**
   * Register the verified exact template and wait until its tools are active.
   * @param id - Employee-visible approved template identity.
   * @param version - Exact published template version.
   * @param signal - Optional startup cancellation. Successful connections outlive the request.
   * @returns An active tool count or a sanitized failure reason.
   */
  connect(id: string, version: string, signal?: AbortSignal, expectedHash?: string): Promise<ApprovedMcpResult> {
    return this.serial(async () => {
      const outcome = await this.connectVersion(id, version, signal, expectedHash)
      if (outcome.status !== 'connected') return outcome
      const previous = this.owned(id).filter(record => record.version !== version)
      for (const record of previous) {
        const closed = await this.remove(record)
        if (closed.status === 'failed') return closed
      }
      this.interrupted.delete(id)
      return outcome
    })
  }

  /** A required upgrade withdraws the old runtime before negotiating its replacement. */
  applyRequiredUpgrade(id: string, version: string, sha256: string, signal?: AbortSignal): Promise<'absent' | 'current' | 'applied'> {
    return this.serial(async () => {
      const records = this.owned(id)
      if (records.length === 0 && !this.interrupted.has(id)) return 'absent'
      const outdated = records.filter(record => record.version !== version)
      const current = records.find(record => record.version === version)
      if (outdated.length === 0 && current && !this.interrupted.has(id)) return 'current'
      this.interrupted.add(id)
      for (const record of outdated) {
        const closed = await this.remove(record)
        if (closed.status === 'failed') throw new Error(closed.reason)
      }
      const result = await this.connectVersion(id, version, signal, sha256)
      if (result.status !== 'connected') throw new Error(result.status === 'failed' ? result.reason : result.status)
      this.interrupted.delete(id)
      return 'applied'
    })
  }

  private async connectVersion(id: string, version: string, signal?: AbortSignal, expectedHash?: string): Promise<ApprovedMcpResult> {
    const active = this.actionSignal(signal)
    const manager = this.ctx.get('mcpManager')
    if (!manager) return { status: 'failed', reason: 'unavailable' }
    const name = serverName(id, version)
    const previous = this.registrations.get(name)
    const template = await this.template(id, version, active, expectedHash)
    if (active.aborted) return { status: 'failed', reason: 'cancelled' }
    if (previous && (previous.manager !== manager || previous.url !== template?.url)) {
      const closed = await this.remove(previous)
      if (closed.status === 'failed') return closed
    }
    if (template === undefined) return { status: 'failed', reason: 'not-approved' }
    let record = this.registrations.get(name)
    if (record === undefined) {
      try {
        const dispose = manager.register(name, { transport: template.transport, url: template.url,
          rejectRedirects: true, reconnect: { enabled: false },
          startupTimeoutMs: actionBudgetMs })
        record = { id, version, name, url: template.url, manager, dispose }
        this.registrations.set(name, record)
      } catch (_error) {
        return { status: 'failed', reason: 'connect' }
      }
    }
    try {
      for await (const current of manager.watch(AbortSignal.any([active, AbortSignal.timeout(actionBudgetMs)]))) {
        const state = current.find(item => item.name === name)?.status
        if (state?.state === 'connected') return { status: 'connected', toolCount: state.toolCount }
        if (!state || ['failed', 'closed', 'disabled', 'waiting-credentials'].includes(state.state)) break
      }
    } catch (_error) {
      // Removal below determines whether cleanup finished.
    }
    const closed = await this.remove(record)
    if (closed.status === 'failed') return closed
    return { status: 'failed', reason: active.aborted ? 'cancelled' : 'connect' }
  }

  /**
   * Withdraw this template's runtime registration and wait for Manager cleanup.
   * @param id - The connected template identity.
   * @param version - The connected template version.
   * @returns Disconnected when no owned registration remains, or a cleanup failure.
   */
  disconnect(id: string, _version: string): Promise<ApprovedMcpResult> {
    return this.serial(async () => {
      this.interrupted.delete(id)
      for (const record of this.owned(id)) {
        const closed = await this.remove(record)
        if (closed.status === 'failed') return closed
      }
      return { status: 'disconnected' }
    })
  }

  /** @returns Settled active actions and removal of the registrations this Host owns. */
  close(): Promise<void> {
    this.lifetime.abort()
    this.closing ??= this.serial(async () => {
      const outcomes = await Promise.all([...this.registrations.values()].map(record => this.remove(record)))
      if (outcomes.some(outcome => outcome.status === 'failed')) this.ctx.logger.warn('approved MCP registry cleanup was not confirmed')
    })
    return this.closing
  }

  private actionSignal(signal: AbortSignal | undefined): AbortSignal {
    return signal === undefined ? this.lifetime.signal : AbortSignal.any([this.lifetime.signal, signal])
  }

  private owned(id: string): Registration[] {
    return [...this.registrations.values()].filter(record => record.id === id)
  }

  connectedVersion(id: string): string | undefined {
    return this.owned(id).find(record => record.manager.list().some(item => item.name === record.name && item.status.state === 'connected'))?.version
  }

  private async template(id: string, version: string, signal: AbortSignal, expectedHash?: string): Promise<KeylessMcpTemplate | undefined> {
    try {
      signal.throwIfAborted()
      const result = await this.source.approvedMcpTemplate(id, version, signal, expectedHash)
      signal.throwIfAborted()
      return result
    } catch (_error) {
      return undefined
    }
  }

  private async remove(record: Registration): Promise<ApprovedMcpResult> {
    try {
      record.dispose()
      for await (const current of record.manager.watch(AbortSignal.timeout(actionBudgetMs))) {
        const view = current.find(item => item.name === record.name)
        if (view === undefined) {
          this.registrations.delete(record.name)
          return { status: 'disconnected' }
        }
        if (!view.configured && view.status.state === 'failed' && view.status.reason === 'cleanup') break
      }
    } catch (_error) {
      return { status: 'failed', reason: 'cleanup' }
    }
    return { status: 'failed', reason: 'cleanup' }
  }

  private serial<T>(action: () => Promise<T>): Promise<T> {
    const task = this.tail.then(action)
    this.tail = task.then(() => undefined, () => undefined)
    return task
  }
}
