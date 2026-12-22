/** Admission for configuration owned by the enterprise desktop profile. */
import type { Context } from '@deepseek-ai/cordis'
import type { RemoteInvocationGuard } from '@deepseek-ai/dsh-api-gateway/types'

const MANAGED = 'managed-by-organization'
/** Profile configuration rows employees may change. */
export const PERSONAL_SETTINGS: readonly string[] = [
  'locale', 'permission', 'ui-chat', 'ui-conversation', 'ui-settings', 'ui-theme', 'better-sidebar', 'dsh-context',
]
const SETTINGS_WRITES = new Set(['settings/update', 'settings/replace', 'settings/mutate'])
const MANAGED_ACTIONS = new Set([
  'settings/openSettingsDocument', 'session/selectModel', 'session/initializeDefaultModel', 'models/initializeDefaultModel', 'agentPresets/select',
])
/** Admit personal preferences and reject plugin management on the Desktop Host.
 * @param ctx The running Desktop Host context.
 * @returns The guard is registered for the context's lifetime.
 */
export function installManagedSettings(ctx: Context): void {
  const personal: ReadonlySet<string> = new Set(PERSONAL_SETTINGS)
  const guard: RemoteInvocationGuard = (endpoint, args) => {
    if (MANAGED_ACTIONS.has(endpoint) || endpoint.startsWith('pluginManager/') || endpoint.startsWith('pluginMarket/')) return MANAGED
    if (SETTINGS_WRITES.has(endpoint)) {
      const ns = args.ns
      return typeof ns === 'string' && personal.has(ns) ? undefined : MANAGED
    }
    return undefined
  }
  ctx.effect(() => ctx.typertGateway.registerInvocationGuard(guard), 'desktop: managed settings admission')
}
