import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** Accept data only. Never evaluate a supplied profile patch or shell command. */
export function researchModel(text: string): { key: string; overlay: string } {
  const invalid = new Error('请检查 model.json 的 baseURL、model 和 apiKey，保存后重启。')
  let value: unknown
  try { value = JSON.parse(text.replace(/^\uFEFF/u, '')) } catch { throw invalid }
  if (!value || typeof value !== 'object' || !('baseURL' in value) || !('model' in value) || !('apiKey' in value)
    || typeof value.baseURL !== 'string' || typeof value.model !== 'string' || typeof value.apiKey !== 'string') throw invalid
  const base = value.baseURL.trim()
  const key = value.apiKey.trim()
  const model = value.model.trim() || 'unconfigured'
  const empty = !base && !key && !value.model.trim()
  const url = URL.parse(empty ? 'http://127.0.0.1:1/v1' : base)
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash
    || /\/chat\/completions\/*$/iu.test(url.pathname) || /[\s\\$]/u.test(base)
    || !empty && (!value.model.trim() || !/^[!-~]+$/u.test(key))
    || /[\s$\p{Cc}]/u.test(model) || model.length > 256) throw invalid
  const route = {
    displayName: '研发版', api: 'openai-completions', baseURL: url.href.replace(/\/+$/u, ''),
    apiKeyEnv: 'DSH_RESEARCH_API_KEY', listModelsWithoutKey: true,
    models: [{ id: model, name: empty ? '请配置 model.json' : model }],
  }
  const entries = [
    { id: 'llm-pi-ai', config: { providers: { research: route } } },
    { id: 'agent-default-model', config: { provider: 'research', model, managedPreferenceFile: 'research-selection.json' } },
  ]
  return { key, overlay: entries.map(entry => '- ' + JSON.stringify(entry) + '\n').join('') }
}

/** Only the original file contains the key. The generated profile references a Host credential. */
export function prepareResearchModel(directory: string, resources: string, userData: string) {
  const file = join(directory, 'model.json')
  let data: ReturnType<typeof researchModel>
  let invalid = false
  try {
    if (statSync(file).size > 32_768) throw new Error('model.json')
    data = researchModel(readFileSync(file, 'utf8'))
  } catch {
    invalid = true
    data = researchModel('{"baseURL":"","model":"","apiKey":""}')
  }
  const path = join(userData, 'research.patch.yml')
  writeFileSync(path, data.overlay + readFileSync(join(resources, 'desktop-pilot.patch.yml'), 'utf8'))
  return { key: data.key, path, invalid }
}
