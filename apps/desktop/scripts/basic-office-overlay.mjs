import { dump, load } from 'js-yaml'

/**
 * Make the packaged basic edition use the employee gateway by default.
 * Unpackaged development profiles and existing installations keep their own settings.
 */
export function basicOfficeOverlay(original, { baseURL, model } = {}) {
  const patch = load(original)
  if (!Array.isArray(patch)) throw new Error('Basic office: expected a list of desktop profile patches')
  const provider = patch.find(row => row.id === 'llm-pi-ai')?.config?.providers?.['dce-litellm']
  const defaults = patch.find(row => row.id === 'agent-default-model')?.config
  const providers = patch.find(row => row.id === 'llm-pi-ai')?.config
  if (!provider || !defaults || provider.apiKeyEnv !== 'DCE_LITELLM_API_KEY' || !Array.isArray(provider.models)) {
    throw new Error('Basic office: employee gateway definition is missing')
  }
  const endpoint = new URL(baseURL ?? provider.baseURL)
  if (!['https:', 'http:'].includes(endpoint.protocol) || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) {
    throw new Error('Basic office: expected an HTTP(S) gateway URL without credentials')
  }
  const selected = model ?? provider.models[0]?.id
  if (!provider.models.some(item => item.id === selected)) throw new Error('Basic office: default model must be offered by the employee gateway')
  providers.providers = { 'dce-litellm': { ...provider, baseURL: endpoint.href.replace(/\/$/u, '') } }
  Object.assign(defaults, { provider: 'dce-litellm', model: selected, managedProviders: ['dce-litellm'] })
  return dump(patch, { noRefs: true, lineWidth: 120 })
}
