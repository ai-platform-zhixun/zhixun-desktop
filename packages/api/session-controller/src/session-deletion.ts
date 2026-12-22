/** Host extension for irreversible Session deletion and derived-data cleanup. */
import type { Context } from '@deepseek-ai/cordis'
import type { SessionId } from '@deepseek-ai/dsh-session'
import type {} from '@deepseek-ai/dsh-session-projection-cache'
import { RemoteError } from '@deepseek-ai/dsh-typert-protocol'
import type { ApiSessionAgentController } from './agent.ts'

type Retirement = Pick<ApiSessionAgentController, 'withIdleSessionReleased'>

/** Session deletion operation exposed to the owner-only Remote. */
export class SessionDeletionExtension {
  private readonly pending = new Set<Promise<void>>()

  /** @param ctx - extension scope. @param retirement - exclusive Session retirement owner. */
  constructor(private readonly ctx: Context, private readonly retirement: Retirement) {
    ctx.effect(() => async () => {
      await Promise.allSettled([...this.pending])
    }, 'session-deletion.pending')
  }

  /**
   * Delete an idle Session and finish associated Host cleanup.
   * @param id - confirmed Session identity.
   * @returns when storage and associated cleanup have settled.
   */
  async delete(id: SessionId): Promise<void> {
    this.ctx.fiber.assertActive()
    const persistence = this.ctx.get('sessionPersistence')
    const removeLog = persistence?.deleteSession?.bind(persistence)
    if (removeLog === undefined) {
      throw new RemoteError('session/agent-busy', 'Session deletion is unavailable for this storage backend.', {
        reason: 'delete-unavailable',
      })
    }
    // Scope-bound services are captured before shutdown starts draining this operation.
    const projectionCache = this.ctx.get('sessionProjectionCache')
    const query = this.ctx.sessionQuery
    const workspaces = this.ctx.workspaceRegistry
    const operation = this.retirement.withIdleSessionReleased(id, async () => {
      try {
        await removeLog(id)
      } catch (error: unknown) {
        if (error instanceof Error && error.name === 'SessionAlreadyOwnedError') {
          throw new RemoteError('session/writer-held', error.message, { sessionId: id }, { cause: error })
        }
        throw error
      }
      const results = await Promise.allSettled([
        projectionCache?.forgetDeletedSession(id),
        query.forgetDeletedSession?.(id),
        workspaces.forgetDeletedSession(id),
      ])
      this.ctx.emit('api-session/removed', id)
      const failures = results.flatMap(result => result.status === 'rejected' ? [result.reason] : [])
      if (failures.length > 0) {
        throw new RemoteError('session/delete-cleanup-failed', 'The Session log is gone. Associated data cleanup can be retried.', {
          sessionId: id,
        }, { cause: new AggregateError(failures) })
      }
    })
    this.pending.add(operation)
    try { await operation } finally { this.pending.delete(operation) }
  }
}

/**
 * Mount the deletion business operation in its own Host extension scope.
 * @param ctx - owning Host controller.
 * @param retirement - Session admission and writer lifecycle owner.
 * @returns the activated extension.
 */
export async function installSessionDeletion(ctx: Context, retirement: Retirement): Promise<SessionDeletionExtension> {
  let extension: SessionDeletionExtension | undefined
  await ctx.plugin({
    name: 'session-deletion',
    apply(child: Context) { extension = new SessionDeletionExtension(child, retirement) },
  }).await()
  if (extension === undefined) throw new Error('Session deletion extension did not activate')
  return extension
}
