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
  approvedMcpTemplate(id: string, version: string, signal?: AbortSignal): Promise<KeylessMcpTemplate>
}

/** Browser-safe action result. Server diagnostics and tool names remain in the Host. */
export type ApprovedMcpResult =
  | { status: 'tested' | 'connected'; toolCount: number }
  | { status: 'disconnected' }
  | { status: 'failed'; reason: 'unavailable' | 'not-approved' | 'connect' | 'list' | 'cleanup' | 'cancelled' }

type Registration = {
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
  probe(id: string, version: string, signal?: AbortSignal): Promise<ApprovedMcpResult> {
    return this.serial(async () => {
      const active = this.actionSignal(signal)
      const template = await this.template(id, version, active)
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
  connect(id: string, version: string, signal?: AbortSignal): Promise<ApprovedMcpResult> {
    return this.serial(async () => {
      const active = this.actionSignal(signal)
      const manager = this.ctx.get('mcpManager')
      if (!manager) return { status: 'failed', reason: 'unavailable' }
      const name = serverName(id, version)
      const previous = this.registrations.get(name)
      const template = await this.template(id, version, active)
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
          record = { name, url: template.url, manager, dispose }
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
    })
  }

  /**
   * Withdraw this template's runtime registration and wait for Manager cleanup.
   * @param id - The connected template identity.
   * @param version - The connected template version.
   * @returns Disconnected when no owned registration remains, or a cleanup failure.
   */
  disconnect(id: string, version: string): Promise<ApprovedMcpResult> {
    return this.serial(async () => {
      const record = this.registrations.get(serverName(id, version))
      return record === undefined ? { status: 'disconnected' } : this.remove(record)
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

  private async template(id: string, version: string, signal: AbortSignal): Promise<KeylessMcpTemplate | undefined> {
    try {
      signal.throwIfAborted()
      const result = await this.source.approvedMcpTemplate(id, version, signal)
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
