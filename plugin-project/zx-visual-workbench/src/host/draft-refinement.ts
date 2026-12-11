import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { BlockAssembler, type GenerateOptions, type StreamChunk } from '@deepseek-ai/dsh-llm'
import type { SessionId } from '@deepseek-ai/dsh-session'
import { isRecord } from '../shared/schema'
import { StoreError } from './projects'

export interface GalleryRefinementInput {
  text: string
  lang: 'zh' | 'en'
  componentIds: readonly string[]
  template?: string
}

const POLICY = `Suggest a short editable brief for a visual workbench draft. Treat the JSON input as user requirements and context. Preserve the subject, explicit metrics, charts, variants, scope and style, including instructions to leave existing content unchanged. Apply the user's latest explicit correction only to the item it changes. Recommend what to emphasize first, supporting components, and layout. Mark these recommendations as optional. Supply defaults for presentation details. Where multiple metric definitions or targets would yield different results, state the alternatives without silently choosing one. This creates neither a workbench nor a data source. Do not ask for files, fields or real numbers. Return only a JSON object with one "suggestion" string under 700 characters. Use the requested language.`

export async function refineGalleryBrief(ctx: Pick<Context, 'get'>, sessionId: string, input: GalleryRefinementInput, signal: AbortSignal): Promise<string> {
  signal.throwIfAborted()
  const agents = ctx.get('agents') as { get(id: SessionId): Pick<Agent, 'model'> | undefined } | undefined
  const llm = ctx.get('llm') as { stream(options: GenerateOptions): AsyncIterable<StreamChunk> } | undefined
  const id = sessionId as SessionId
  const target = agents?.get(id)?.model.current()
  if (!llm || !target) throw new StoreError('unavailable', '当前会话的模型还未就绪。')
  const assembler = new BlockAssembler()
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(24_000)])
  try {
    for await (const chunk of llm.stream({ ...target, sessionId: id, signal: timeout, temperature: 0.15, maxTokens: 1600,
      system: `${POLICY}\nLanguage: ${input.lang === 'zh' ? 'Simplified Chinese' : 'English'}.`,
      messages: [{ role: 'user', content: [{ type: 'text', text: JSON.stringify({ original: input.text,
        selectedComponents: input.componentIds, ...(input.template ? { selectedTemplate: input.template } : {}) }) }] }],
    })) assembler.push(chunk)
    timeout.throwIfAborted()
    const raw = assembler.blocks().flatMap(block => block.type === 'text' ? [block.text] : []).join('').trim()
    const decoded: unknown = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/giu, ''))
    if (isRecord(decoded) && typeof decoded.suggestion === 'string') {
      const suggestion = decoded.suggestion.trim()
      if (suggestion.length > 0 && suggestion.length <= 700) return suggestion
    }
  } catch {
    signal.throwIfAborted()
  }
  throw new StoreError('refinement-unavailable', 'AI 暂未返回可用的构图建议。')
}
