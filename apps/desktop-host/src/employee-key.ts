/** Resolve the pilot credential for the private Desktop IPC channel. */
import type { Context } from '@deepseek-ai/cordis'
import { credentialRef, isCredentialRefName } from '@deepseek-ai/dsh-credentials'
import type {} from '@deepseek-ai/dsh-settings'

/**
 * Read only the active employee gateway reference. The request carries no reference
 * supplied by the renderer, and the credential provider owns source precedence.
 */
export async function readEmployeeKey(ctx: Context): Promise<string | null> {
  const config: unknown = ctx.get('settings')?.describe({ redactSecrets: true })
    .find(namespace => namespace.ns === 'llm-pi-ai')?.value
  if (typeof config !== 'object' || config === null || !('providers' in config)) return null
  const { providers } = config
  if (typeof providers !== 'object' || providers === null) return null
  const routes = providers as Record<string, unknown>
  const gateway = routes['dce-litellm'] ?? routes['dce-gateway']
  if (typeof gateway !== 'object' || gateway === null || !('apiKeyEnv' in gateway)
    || typeof gateway.apiKeyEnv !== 'string' || !isCredentialRefName(gateway.apiKeyEnv)) return null
  const credential = await ctx.get('credentials')?.resolve(credentialRef(gateway.apiKeyEnv))
  return credential?.value ?? null
}
