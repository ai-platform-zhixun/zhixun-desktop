import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { GalleryWorkspaceStore } from './gallery-workspace'
import { hasBusinessData } from '../shared/datasetSnapshot'
import { StoreError } from './projects'
import { readDocument, requiredText, type SessionArtifactStore } from './session-artifacts'
import { executeVisualWorkbench, loadCatalog, prepareProgressiveDocument } from './session-workbench'
import { DRAFT_APPEARANCE, DRAFT_CHART, DRAFT_VIEWS } from './workbench-tool-schema'

import { DRAFT_ADVISOR_TOOL } from './draft-advisor-evidence'

export function registerDraftAdvisor(ctx: Context, store: SessionArtifactStore, gallery: GalleryWorkspaceStore) {
  const text = { type: 'string', required: true } as const
  ctx.tools.register(defineTool({
    name: DRAFT_ADVISOR_TOOL,
    description: 'Offer two to four executable alternatives for one existing draft area. Each alternative contains the actual charts. Validate all alternatives against the same data and layout, then present a native single-choice question. A selection draws exactly that alternative. The call itself does not write an artifact.',
    parameters: {
      areaId: { ...text, description: 'Stable ID of the single area the user wants to design.' },
      question: { ...text, description: 'One short business-facing question. Use plain language.' },
      draftExamples: DRAFT_APPEARANCE.draftExamples,
      options: { type: 'array', required: true, items: { type: 'object', additionalProperties: false, properties: {
        label: text, reason: text,
        views: DRAFT_VIEWS,
        charts: { type: 'array', items: { type: 'object', additionalProperties: false, properties: DRAFT_CHART } },
      } } },
    },
    output: {
      schema: { type: 'object', additionalProperties: false, properties: { ready: { type: 'boolean', required: true } } },
      render: () => [{ type: 'text', text: '候选已通过校验，等待原生选项。' }],
    },
    async execute(args, exec) {
      const session = exec.agent?.session
      const turn = session && gallery.draftTurnFor(session.id)
      const target = turn?.target
      if (!session || !turn || !target || !turn.intent.draft || turn.intent.choiceOnly || turn.state !== 'running' || turn.choice || turn.result
        || gallery.turnScopeConflict(session.id) || gallery.canvasForTurn(session.id) || !await gallery.ownsSessionDirectory(session.header.cwd)) {
        throw new StoreError('conflict', '请在当前草稿的目标区域提出表达方案。')
      }
      const { doc } = store.get(session.id, target.artifactId, target.revisionId)
      const page = doc.pages.find(item => item.id === target.pageId)
      const design = page?.draftContext?.design
      const area = design?.areas.find(item => item.id === args.areaId)
      if (!page || !design || !area || area.deferred || area.question || hasBusinessData(doc)) {
        throw new StoreError('bad-request', '请选择一个已有并且业务口径已明确的区域。待确认口径请先用原生问题处理。')
      }
      const question = requiredText(args.question, '表达选择题', 120)
      if (args.options.length < 2 || args.options.length > 4) throw new StoreError('bad-request', '请提供 2 至 4 个可绘制方案。')
      const registry = await loadCatalog()
      const labels = new Set<string>()
      const owner = { sessionId: session.id, attachments: [], galleryDraft: true, draftRequirements: turn.intent.latestRequirement, signal: exec.signal }
      const choices = args.options.map((option, index) => {
        const label = requiredText(option.label, '方案名称', 80)
        const description = requiredText(option.reason, '方案说明', 180)
        try {
          const components = option.views ?? option.charts
          if (labels.has(label) || !components?.length || components.length > 6 || option.views && option.charts) {
            throw new StoreError('bad-request', '方案名称应当不同，且每个方案应有 1 至 6 个组件。')
          }
          labels.add(label)
          const datasets = new Set(option.views?.map(view => view.dataset) ?? option.charts?.map(chart => chart.example?.dataset))
          const examples = args.draftExamples?.filter(dataset => datasets.has(dataset.id))
          const input = { kind: 'draft', ...target, design: { action: 'render', areaId: area.id },
            ...(option.views ? { views: option.views } : { charts: option.charts }),
            ...(examples?.length && { draftExamples: examples }) }
          readDocument(prepareProgressiveDocument(input, owner, registry, doc, page))
          return { label, description, requirement: String(index), input }
        } catch (error) {
          if (!(error instanceof StoreError)) throw error
          throw new StoreError(error.code, `方案「${label}」暂时无法绘制。${error.message}请修正后重新提交，当前没有显示选项。`)
        }
      })
      exec.signal.throwIfAborted()
      if (gallery.draftTurnFor(session.id) !== turn || turn.state !== 'running' || gallery.turnScopeConflict(session.id)) {
        throw new StoreError('conflict', '草稿状态已切换，请在当前区域重新提交。')
      }
      gallery.prepareDraftChoice(session.id, { question, options: choices.map(({ label, description, requirement }) => ({ label, description, requirement })) }, requirement => {
        const choice = choices.find(item => item.requirement === requirement)
        if (!choice) return
        gallery.resumeDraftTurn(session.id, turn.id, { ...turn.intent, force: true, allowQuestion: false })
        gallery.prepareDraftFallback(session.id, choice.input, (input, historicalDraft, signal) =>
          executeVisualWorkbench(store, input, { ...owner, signal, ...(historicalDraft && { historicalDraft: true }) }))
      })
      return { ready: true }
    },
  }))
}
