/**
 * Default model selection for an Agent without a session-specific selection.
 *
 * @module @deepseek-ai/dsh-agent-default-model
 */
import type {} from '@deepseek-ai/dsh-settings'
import { readFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'

import type { Volatile } from '@deepseek-ai/cordis'

import { Context, Service } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import type { ModelSelection } from '@deepseek-ai/dsh-agent'
import { brandString } from '@deepseek-ai/dsh-brand'
import { ReasoningEffortId } from '@deepseek-ai/dsh-llm'
import { writeFileAtomic } from '@deepseek-ai/dsh-atomic-write'
import type {} from '@deepseek-ai/dsh-config-editor'

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** Default model selection for Agents created without an explicit model. */
    agentDefaultModel: AgentDefaultModelConfig
  }
}

/** Default model selection supplied by plugin configuration. */
export interface Config {
  /** Registered provider route. */
  provider: Volatile<string>
  /** Provider-owned model id. */
  model: Volatile<string>
  /** Adapter-owned reasoning effort; omission follows the provider default. */
  reasoningEffort: Volatile<string | undefined>
  /** Profile-relative filename for the managed model preference. */
  managedPreferenceFile?: string
  /** Additional routes allowed in the managed model picker alongside the configured default provider. */
  managedProviders?: string[]
}

/** Project stored settings onto the Agent-facing selection type. */
function selection(settings: { provider: string; model: string; reasoningEffort?: string }): ModelSelection {
  return {
    provider: settings.provider,
    model: settings.model,
    ...settings.reasoningEffort === undefined
      ? {}
      : { reasoningEffort: brandString<ReasoningEffortId>(settings.reasoningEffort) },
  }
}

/**
 * Owns the default model selection independently of any Host or transport.
 * Each operation reads the owning Config references.
 */
export class AgentDefaultModelConfig extends Service {
  private saves: Promise<void> = Promise.resolve()
  private preferredSelection: ModelSelection | undefined

  static Config = z.object({
    provider: z.string().required().volatile(),
    model: z.string().required().volatile(),
    reasoningEffort: z.string().volatile(),
    managedPreferenceFile: z.string().min(1),
    managedProviders: z.array(z.string().min(1).required()),
  })

  constructor(private readonly ownerContext: Context, private config: Config) {
    super(ownerContext, 'agentDefaultModel')

    ownerContext.inject(['settings'], (child) => { child.effect(() => child.settings.configure({ auto: false }, ownerContext.fiber)) })
  }

  /**
   * Read the current default model selection.
   * @returns a detached provider, model, and optional reasoning selection.
   */
  currentSelection(): ModelSelection {
    if (this.preferredSelection !== undefined && this.allowsManagedProvider(this.preferredSelection.provider)) {
      return { ...this.preferredSelection }
    }
    const reasoningEffort = this.config.reasoningEffort.get()
    return selection({
      provider: this.config.provider.get(), model: this.config.model.get(),
      ...reasoningEffort === undefined ? {} : { reasoningEffort },
    })
  }

  /** Whether a deployment accepts a model-name preference on a managed route. */
  get acceptsManagedPreference(): boolean { return this.config.managedPreferenceFile !== undefined }

  /**
   * @param provider - configured provider route to check.
   * @returns whether that route is allowed in the managed picker.
   */
  allowsManagedProvider(provider: string): boolean {
    return provider === this.config.provider.get() || this.config.managedProviders?.includes(provider) === true
  }

  private preferencePath(): string | undefined {
    const file = this.config.managedPreferenceFile
    if (file === undefined) return undefined
    if (basename(file) !== file || file === '.' || file === '..') throw new Error('Expected a profile preference filename.')
    const editor = this.ctx.get('configEditor')
    if (editor === undefined) throw new Error('Managed model preferences require a profile.')
    return join(dirname(editor.documentPath), file)
  }

  /** Restore a saved model when the managed route still advertises it. Call after adapters mount. */
  async restoreManagedPreference(): Promise<void> {
    const path = this.preferencePath()
    if (path === undefined) return
    try {
      const preferred: unknown = JSON.parse(await readFile(path, 'utf8'))
      const stored = typeof preferred === 'string'
        ? { provider: this.config.provider.get(), model: preferred }
        : preferred
      if (typeof stored !== 'object' || stored === null
        || !('provider' in stored) || typeof stored.provider !== 'string'
        || !('model' in stored) || typeof stored.model !== 'string'
        || !this.allowsManagedProvider(stored.provider)) return
      const { provider, model } = stored
      const models = await this.ctx.get('llm')?.listModels(provider)
      if (models?.some(item => item.id === model)) this.preferredSelection = { provider, model }
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
        this.ctx.logger.warn('Could not restore the model preference.')
      }
    }
  }

  /**
   * Save the complete default model selection. A deployment without a configuration
   * editor keeps its composition entry. Saves commit in submission order; a failed
   * save rejects its caller without blocking later saves.
   * @param next - resolved selection accepted by an entry point.
   * @returns fulfillment after the optional profile write settles.
   */
  async saveSelection(next: ModelSelection): Promise<void> {
    const preferenceFile = this.preferencePath()
    if (preferenceFile !== undefined) {
      if (!this.allowsManagedProvider(next.provider) || next.reasoningEffort !== undefined) {
        throw new Error('Select a model on an allowed managed provider route.')
      }
      const { provider, model } = next
      const saved = this.saves.then(async () => {
        const models = await this.ctx.get('llm')?.listModels(provider)
        if (!models?.some(item => item.id === model)) throw new Error('The model is unavailable.')
        const stored = provider === this.config.provider.get() ? model : { provider, model }
        await writeFileAtomic(preferenceFile, JSON.stringify(stored) + '\n', { mode: 0o600 })
        this.preferredSelection = { provider, model }
      })
      this.saves = saved.catch(() => {})
      await saved
      return
    }
    const entry = this.ownerContext.fiber.entry
    if (entry === undefined) return
    const editor = this.ctx.get('configEditor')
    if (editor === undefined) return
    const config = {
      provider: next.provider, model: next.model,
      ...next.reasoningEffort === undefined ? {} : { reasoningEffort: String(next.reasoningEffort) },
    }
    const saved = this.saves.then(() => editor.edit(entry, () => config))
    this.saves = saved.catch(() => {})
    await saved
  }
}

export default AgentDefaultModelConfig
