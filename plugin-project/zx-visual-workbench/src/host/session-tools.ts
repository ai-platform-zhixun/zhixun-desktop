import { executeCanvasActions } from '../shared/canvasExecutor'
import type { CanvasResult } from '../shared/canvasActions'
import type { Context } from '@deepseek-ai/cordis'
import type { FileAttachmentRef } from '@deepseek-ai/dsh-attachment'
import { HarnessError } from '@deepseek-ai/dsh-llm'
import { defineTool, type InferValue } from '@deepseek-ai/dsh-tools'
import { StoreError } from './projects'
import type { SessionArtifactStore } from './session-artifacts'
import { DraftTargetChoiceError, editCanvasDocument, executeVisualWorkbench, loadCatalog } from './session-workbench'
import { BUSINESS_TEMPLATES, employeeLayout } from './templates'
import type { ProjectConversationStore } from './project-conversations'
import { CANVAS_EDIT, DRAFT_APPEARANCE, DRAFT_CHART, DRAFT_UPDATE, DRAFT_VIEWS, REVISION } from './workbench-tool-schema'
import { DRAFT_PURPOSES } from '../shared/draftComponentGuidance'
import { businessCandidates } from '../shared/draftBusinessCandidates'
import { draftConstraintText, prohibitsDraftEdit } from './gallery-draft-intent'
import { readCatalogSelection, summarizeCatalogChoice } from './workbench-catalog-views'
import { registerDraftAdvisor } from './draft-advisor'
import { allowsWorkbenchComponent, DEVELOPMENT_DIAGRAM_MESSAGE, isDevelopmentDiagramRequest } from '../shared/workbenchScope'

const STRING = { type: 'string' } as const
const REQUIRED_STRING = { ...STRING, required: true } as const
const OPEN_OBJECT = { type: 'object', additionalProperties: true } as const
const CATALOG_SELECTION = { type: 'object', additionalProperties: false, properties: {
  componentId: REQUIRED_STRING, variant: STRING,
} } as const
const CATALOG_BATCH_LIMIT = 32
const CATALOG_OUTPUT = { type: 'object', additionalProperties: false, properties: {
  total: { type: 'integer', required: true }, components: { type: 'array', required: true, items: OPEN_OBJECT },
  unavailable: { type: 'array', items: CATALOG_SELECTION },
} } as const
const SOURCE = { type: 'object', additionalProperties: false, properties: {
  attachmentId: { ...STRING, description: 'Exact uploaded filename or attachment ID visible in the calling conversation.' },
  sheet: { ...STRING, description: 'Exact Excel worksheet name.' },
  artifactId: STRING, revisionId: STRING, sourceId: STRING,
  projectSourceId: { ...STRING, description: 'Saved data-source ID in the current bound workbench project.' },
  rows: { type: 'array', items: OPEN_OBJECT, description: 'Actual row records from the conversation. Never invent rows.' },
  inputName: { ...STRING, description: 'Name or short description of the real inline input.' },
} } as const

export function registerVisualWorkbenchTools(ctx: Context, store: SessionArtifactStore, projectConversations?: ProjectConversationStore,
  gallery?: import('./gallery-workspace').GalleryWorkspaceStore): void {
  if (gallery) registerDraftAdvisor(ctx, store, gallery)
  ctx.tools.register(defineTool({
    name: 'visual_workbench',
    description: 'Build an editable chart, linked component group, or employee-profile workbench from authorized conversation data. Use visual_workbench_catalog for registered component IDs and roles.',
    parameters: {
      kind: { type: 'string', enum: ['chart', 'group', 'employee', 'template', 'draft', 'edit'], required: true },
      templateId: { ...STRING, enum: Object.values(BUSINESS_TEMPLATES), description: 'Business template ID for kind template.' },
      fields: { ...OPEN_OBJECT, description: 'Canonical business template fields mapped to the actual input columns.' },
      employeeId: { ...STRING, description: 'Roster employee ID requested for a personal profile.' },
      title: STRING,
      ...REVISION,
      ...DRAFT_APPEARANCE,
      views: DRAFT_VIEWS,
      source: { ...SOURCE, description: 'Required except for a data-free draft. Choose one authorized attachment, current-session artifact, saved workbench data source, or actual rows.' },
      ...DRAFT_UPDATE,
      ...CANVAS_EDIT,
      charts: { type: 'array', items: { type: 'object', additionalProperties: false, properties: {
        ...DRAFT_CHART, mapping: OPEN_OBJECT,
        transforms: { type: 'array', items: OPEN_OBJECT },
      } } },
      links: { type: 'array', description: 'Optional explicit component links; source and target are one-based component indices.', items: {
        type: 'object', additionalProperties: false, properties: {
          source: { type: 'integer', required: true }, target: { type: 'integer', required: true }, event: REQUIRED_STRING,
          action: { ...OPEN_OBJECT, required: true },
        },
      } },
      employeeFields: { ...OPEN_OBJECT, description: 'Employee roster keys mapped to actual columns. Canonical name is required if not present as-is.' },
      employeeTables: { type: 'array', items: { type: 'object', additionalProperties: false, properties: {
        sourceId: REQUIRED_STRING, source: { ...SOURCE, required: true }, fields: OPEN_OBJECT,
      } } },
    },
    output: {
      schema: { type: 'object', additionalProperties: false, properties: {
        sessionId: REQUIRED_STRING, artifactId: REQUIRED_STRING, revisionId: REQUIRED_STRING, title: REQUIRED_STRING, baseRevisionId: STRING, pageId: STRING, canvasMessage: STRING,
      } },
      render: (args, result) => [{ type: 'text', text: result.canvasMessage ?? (result.baseRevisionId
        ? `已生成「${result.title}」的修改预览。请从结果卡打开、审阅并保存。`
        : args.kind === 'draft' && args.source === undefined
        ? `已生成样式草稿「${result.title}」。审阅后可进入画布编辑并绑定数据。成果 ID：${result.artifactId}，版本：${result.revisionId}。`
        : `已生成数图工作台成果「${result.title}」。可在当前会话的结果卡打开。成果 ID：${result.artifactId}，版本：${result.revisionId}。`) }],
      presentationMeta: (_args, { sessionId, artifactId, revisionId, title, baseRevisionId, pageId, canvasMessage }): Record<string, string> =>
        canvasMessage ? { sessionId, canvasMessage } : ({ sessionId, artifactId, revisionId, title, ...(baseRevisionId ? { baseRevisionId } : {}), ...(pageId ? { pageId } : {}) }),
    },
    async execute(args, exec) {
      const session = exec.agent?.session
      if (session === undefined) throw new HarnessError('请在智询会话中运行数图工作台。', 'zx-visual-workbench/session-required')
      const messages = session.deriveMessages()
      const latest = messages.findLast(message => message.role === 'user' && message.source.kind === 'user')
      if (latest?.role === 'user' && isDevelopmentDiagramRequest(latest.content.flatMap(part => part.type === 'text' ? [part.text] : []).join('\n'))) {
        throw new HarnessError(DEVELOPMENT_DIAGRAM_MESSAGE, 'zx-visual-workbench/outside-scope')
      }
      if (gallery?.turnScopeConflict(session.id)) {
        throw new HarnessError('此轮消息的作用范围不一致。请在当前页面重新提交所需修改。', 'zx-visual-workbench/conflict')
      }
      const live = projectConversations?.canvas
      const edit = live?.turn(session.id)
      if (live && edit?.createFromProject) {
        live.context(edit, [])
        if (!['chart', 'group'].includes(args.kind) || !args.source?.projectSourceId || args.artifactId || args.revisionId || args.edits || args.actions) {
          throw new HarnessError('请从当前项目的数据集生成新数图。', 'zx-visual-workbench/bad-request')
        }
      } else if (live && edit) {
        try {
          const { docId: artifactId, revisionId, pageId, protectedIds } = edit.scope
          if (args.kind !== 'edit' || args.artifactId !== artifactId || args.revisionId !== revisionId || args.pageId !== pageId
            || Object.keys(args).some(key => !['kind', 'artifactId', 'revisionId', 'pageId', 'actions', 'edits'].includes(key))) {
            throw new StoreError('conflict', '请只针对本轮画布页面提交 edit，核对作品、版本和页面。')
          }
          const trusted = live.takeLocalResult(edit, exec.callId)
          if (trusted) {
            exec.signal.throwIfAborted()
            const canvasMessage = live.deliver(edit, trusted)
            return { sessionId: session.id, artifactId, revisionId, pageId, title: trusted.doc.name, canvasMessage }
          }
          if (prohibitsDraftEdit(edit.text) || /先别改|先不要改|只(?:想)?(?:看|问|解释|讨论)|不要(?:修改|操作)|为什么/u.test(edit.text)) {
            throw new StoreError('bad-request', '本轮为只读咨询，请勿修改画布。')
          }
          const registry = await loadCatalog()
          exec.signal.throwIfAborted()
          const context = live.context(edit, registry)
          let result: CanvasResult
          if (args.edits && !args.actions) {
            const ids = args.edits.map(item => item.blockId)
            if (ids.some(id => protectedIds?.includes(id))) throw new StoreError('conflict', '请保留受保护的卡片。')
            const doc = editCanvasDocument(context.doc, pageId, context.selectedIds ?? [], args.edits,
              registry.filter(component => allowsWorkbenchComponent(component.id)))
            const preview = args.edits.some(item => item.sourceId !== undefined || item.mapping || item.transforms || item.x !== undefined || item.y !== undefined)
            result = { kind: 'edit', doc, preview, targetIds: ids, protectedIds: [...protectedIds ?? []], actions: [],
              message: preview ? `请在画布上确认 ${ids.length} 张卡片的修改。` : `已调整 ${ids.length} 张卡片，尚未保存。` }
          } else {
            if (args.edits) throw new StoreError('bad-request', '一次只能使用 actions 或 edits。')
            result = executeCanvasActions(args.actions, context)
          }
          if (result.kind !== 'edit') throw new StoreError('bad-request', result.message)
          const canvasMessage = live.deliver(edit, result)
          return { sessionId: session.id, artifactId, revisionId, pageId, title: context.doc.name, canvasMessage }
        } catch (error) {
          if (error instanceof StoreError) throw new HarnessError(error.message, `zx-visual-workbench/${error.code}`)
          throw error
        }
      }
      if (args.actions || live?.capture(session.id) && !edit?.createFromProject) {
        throw new HarnessError('画布请求已失效，请在当前页面重新提交。', 'zx-visual-workbench/conflict')
      }
      const canvas = gallery?.canvasForTurn(session.id)
      const galleryDraft = canvas === undefined && await gallery?.ownsSessionDirectory(session.header.cwd) === true
      const references: FileAttachmentRef[] = []
      for (const message of galleryDraft ? [] : messages) {
        if (message.role !== 'user' || message.source.kind !== 'user') continue
        for (const part of message.content) if (part.type === 'file') references.push(part.attachment)
      }
      const attachmentStore = ctx.get('attachments')
      const template = !galleryDraft && args.kind === 'employee' ? employeeLayout : undefined
      const draftTurn = galleryDraft ? gallery?.draftTurnFor(session.id) : undefined
      const creationComponents = gallery?.creationFor(session.id)
      const creationTemplate = draftTurn?.namedTemplate ?? gallery?.creationTemplateFor(session.id)
      let pageId = args.pageId
      const execute = (input: Record<string, unknown>, historicalDraft: boolean, signal: AbortSignal) => {
        const intent = draftTurn?.intent
        if (intent?.semantic && !intent.local && !draftTurn?.target && input.design === undefined && !Array.isArray(input.charts)) {
          const reference = intent.requestedPlanId ?? intent.selectionPlan
          const hasMatchingPreset = reference !== undefined && input.planId === reference
          if (intent.confirmedFocus || !hasMatchingPreset && !creationTemplate && !creationComponents?.length) {
            throw new StoreError('draft-business-specific',
              `${intent.confirmedFocus ? `用户已选择「${intent.confirmedFocus}」。` : '当前业务没有匹配的示意预置方案。'}请用 charts 提交组件、业务标题和布局。预览样式时可省略 draftExamples 和 example。`)
          }
        }
        pageId = typeof input.pageId === 'string' ? input.pageId : undefined
        return executeVisualWorkbench(store, input, {
          sessionId: session.id, attachments: references, signal, ...(historicalDraft ? { historicalDraft: true } : {}),
          creationComponents, creationTemplate, canvas, galleryDraft,
          ...(draftTurn ? { draftRequirements: draftTurn.target ? draftConstraintText(draftTurn.intent.latestRequirement) : draftTurn.intent.constraints } : {}),
          ...(draftTurn?.intent.quickPlanId ? { draftQuickPlan: draftTurn.intent.quickPlanId } : {}),
          ...(draftTurn?.intent.goal.subject ? { draftSubject: draftTurn.intent.goal.subject } : {}),
          ...(draftTurn?.intent.semantic ? { semanticDraft: true } : {}),
          ...(draftTurn?.choiceAnswered ? { confirmedDraftTarget: true } : {}),
          confirmedDraftFocus: draftTurn?.confirmedFocus,
          ...(attachmentStore === undefined ? {} : { read: (ref, signal) => attachmentStore.readFileStream(ref, signal) }),
          ...(projectConversations === undefined ? {} : { projectSource: sourceId => projectConversations.readProjectSource(session.id, sourceId) }),
        }, template)
      }
      try {
        const { receipt: { sessionId, artifactId, revisionId, title } } = galleryDraft && gallery
          ? await gallery.runDraft(session.id, args, exec.signal, execute) : await execute(args, false, exec.signal)
        return { sessionId, artifactId, revisionId, title, ...(pageId ? { pageId } : {}), ...(args.kind === 'edit' ? { baseRevisionId: args.revisionId } : {}) }
      } catch (error) {
        if (error instanceof DraftTargetChoiceError && gallery && draftTurn && !draftTurn.choiceAnswered) {
          gallery.prepareDraftChoice(session.id, { question: '要调整当前页的哪张卡片？',
            options: error.candidates.map((block, index) => ({ label: `第 ${index + 1} 张 · ${block.title ?? block.componentId}`,
              requirement: block.id })) }, selectedId => {
            gallery.resumeDraftTurn(session.id, draftTurn.id, draftTurn.intent)
            gallery.prepareDraftFallback(session.id, error.choose(selectedId), execute)
          })
        }
        if (error instanceof StoreError) throw new HarnessError(error.message, `zx-visual-workbench/${error.code}`)
        throw error
      }
    },
  }))
  ctx.tools.register(defineTool({
    name: 'visual_workbench_catalog',
    description: 'Find registered workbench components. Search with view summary, weigh close choices with compare, and read the exact selected variants with configuration.',
    parameters: { query: { ...STRING, description: 'A business question such as 出差都去哪儿, or a component name, variant, or ID.' },
      kind: { ...STRING, description: 'Optional component family, for example chart, ui, process, or widget.' },
      limit: { type: 'integer' }, draft: { type: 'boolean' },
      view: { ...STRING, enum: ['summary', 'compare', 'configuration'] },
      selection: { type: 'array', items: CATALOG_SELECTION,
        description: 'For compare or configuration only. Batch up to 32 exact componentId and optional variant pairs from the catalog.' },
      purpose: { ...STRING, description: `Optional draft purpose. Prefer one of ${DRAFT_PURPOSES.join(', ')}. Put the business question in query.` },
      role: { ...STRING, enum: ['main', 'metric', 'comparison', 'detail', 'annotation', 'process', 'filter', 'support'] },
      availableColumns: { type: 'integer' }, availableRows: { type: 'integer' },
    },
    output: {
      schema: CATALOG_OUTPUT,
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    async execute(args): Promise<InferValue<typeof CATALOG_OUTPUT>> {
      const usesDraftRanking = args.draft || args.view === 'summary'
      const purpose = DRAFT_PURPOSES.find(key => key === args.purpose?.trim().toLowerCase())
      const query = [args.query, usesDraftRanking && !purpose ? args.purpose : undefined].filter(Boolean).join(' ').trim().toLowerCase()
      if (isDevelopmentDiagramRequest(query)) return { total: 0, components: [] }
      const candidates = (await loadCatalog()).filter(component => allowsWorkbenchComponent(component.id)
        && (args.kind === undefined || args.kind === component.kind || args.kind === component.id))
      if (args.view === 'compare' || args.view === 'configuration') {
        if (!args.selection?.length || args.selection.length > CATALOG_BATCH_LIMIT) {
          throw new StoreError('bad-request', '请提供 1 至 32 个组件及可选的变体 ID。')
        }
        return JSON.parse(JSON.stringify(readCatalogSelection(candidates, args.selection, args.view)))
      }
      const limit = Math.max(1, Math.min(CATALOG_BATCH_LIMIT, args.limit ?? 12))
      if (usesDraftRanking) {
        const choices = businessCandidates({ query, ...(purpose && { purpose }), ...(args.role && { role: args.role }),
          ...(args.availableColumns !== undefined && { availableColumns: args.availableColumns }),
          ...(args.availableRows !== undefined && { availableRows: args.availableRows }) }, candidates)
        if (args.view === 'summary') {
          return JSON.parse(JSON.stringify({ total: choices.length, components: choices.slice(0, limit).map(summarizeCatalogChoice) }))
        }
        // Catalog metadata comes from JSON. Omit undefined optional choice fields for the native tool boundary.
        return JSON.parse(JSON.stringify({ total: choices.length, components: choices.slice(0, limit).map(({ score: _score, ...choice }) => choice) }))
      }
      const terms = [...new Set(query.split(/[\s，,；;]+/u).filter(term => term.length > 1))]
      const components = candidates.map(component => {
        const names = [component.id, component.name.zh, component.name.en,
          ...component.draftVariants?.flatMap(variant => [variant.name.zh, variant.name.en, ...(variant.aliases ?? [])]) ?? []]
          .map(name => name.toLowerCase())
        const descriptions = [component.description.zh, component.description.en].map(value => value.toLowerCase())
        const score = names.includes(query) ? 100 : names.some(name => name.includes(query)) ? 60
          : descriptions.some(value => value.includes(query)) ? 20
          : terms.filter(term => names.some(name => name.includes(term))).length * 10
        return { component, score }
      }).filter(item => !query || item.score > 0).sort((left, right) => right.score - left.score).map(item => item.component)
      return JSON.parse(JSON.stringify({ total: components.length, components: components.slice(0, limit) }))
    },
  }))
}
