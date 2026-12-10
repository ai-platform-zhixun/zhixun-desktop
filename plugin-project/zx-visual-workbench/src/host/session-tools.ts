import type { Context } from '@deepseek-ai/cordis'
import type { FileAttachmentRef } from '@deepseek-ai/dsh-attachment'
import { HarnessError } from '@deepseek-ai/dsh-llm'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { StoreError } from './projects'
import type { SessionArtifactStore } from './session-artifacts'
import { executeVisualWorkbench, loadCatalog } from './session-workbench'
import { BUSINESS_TEMPLATES, loadBundledTemplates } from './templates'
import type { ProjectConversationStore } from './project-conversations'

const STRING = { type: 'string' } as const
const REQUIRED_STRING = { ...STRING, required: true } as const
const OPEN_OBJECT = { type: 'object', additionalProperties: true } as const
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
  ctx.tools.register(defineTool({
    name: 'visual_workbench',
    description: 'Build an editable chart, linked component group, or employee-profile workbench from authorized conversation data. Use visual_workbench_catalog for registered component IDs and roles.',
    parameters: {
      kind: { type: 'string', enum: ['chart', 'group', 'employee', 'template', 'draft', 'edit'], required: true },
      templateId: { ...STRING, enum: Object.values(BUSINESS_TEMPLATES), description: 'Business template ID for kind template.' },
      fields: { ...OPEN_OBJECT, description: 'Canonical business template fields mapped to the actual input columns.' },
      employeeId: { ...STRING, description: 'Roster employee ID requested for a personal profile.' },
      title: STRING,
      artifactId: { ...STRING, description: 'Existing current-session artifact to update. Supply revisionId as the base for saving.' },
      revisionId: { ...STRING, description: 'Base revision of the artifact being updated.' },
      source: { ...SOURCE, description: 'Required except for a data-free draft. Choose one authorized attachment, current-session artifact, saved workbench data source, or actual rows.' },
      pageId: { ...STRING, description: 'The active page ID for a scoped canvas edit.' },
      edits: { type: 'array', description: 'Scoped edit proposals. Preserve the selected card IDs and component types.', items: {
        type: 'object', additionalProperties: false, properties: {
          blockId: REQUIRED_STRING, title: STRING, componentId: STRING, props: OPEN_OBJECT, style: OPEN_OBJECT,
          x: { type: 'number' }, y: { type: 'number' }, width: { type: 'number' }, height: { type: 'number' },
          sourceId: STRING, mapping: OPEN_OBJECT, transforms: { type: 'array', items: OPEN_OBJECT },
        },
      } },
      charts: { type: 'array', items: { type: 'object', additionalProperties: false, properties: {
        componentId: REQUIRED_STRING, title: STRING, mapping: OPEN_OBJECT, props: OPEN_OBJECT, style: OPEN_OBJECT,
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
        sessionId: REQUIRED_STRING, artifactId: REQUIRED_STRING, revisionId: REQUIRED_STRING, title: REQUIRED_STRING, baseRevisionId: STRING, pageId: STRING,
      } },
      render: (_args, result) => [{ type: 'text', text: result.baseRevisionId
        ? `已生成「${result.title}」的修改预览。请从结果卡打开、审阅并保存。`
        : `已生成数图工作台成果「${result.title}」。可在当前会话的结果卡打开。成果 ID：${result.artifactId}，版本：${result.revisionId}。` }],
      presentationMeta: (_args, { sessionId, artifactId, revisionId, title, baseRevisionId, pageId }) =>
        ({ sessionId, artifactId, revisionId, title, ...(baseRevisionId ? { baseRevisionId, pageId } : {}) }),
    },
    async execute(args, exec) {
      const session = exec.agent?.session
      if (session === undefined) throw new HarnessError('请在智询会话中运行数图工作台。', 'zx-visual-workbench/session-required')
      const references: FileAttachmentRef[] = []
      for (const message of session.deriveMessages()) {
        if (message.role !== 'user' || message.source.kind !== 'user') continue
        for (const part of message.content) if (part.type === 'file') references.push(part.attachment)
      }
      const attachmentStore = ctx.get('attachments')
      const template = args.kind === 'employee' ? (await loadBundledTemplates()).find(doc => doc.id === 'template-employee-profile') : undefined
      try {
        const { receipt: { sessionId, artifactId, revisionId, title } } = await executeVisualWorkbench(store, args, {
          sessionId: session.id, attachments: references, signal: exec.signal,
          creationComponents: gallery?.creationFor(session.id), creationTemplate: gallery?.creationTemplateFor(session.id), canvas: gallery?.canvasFor(session.id),
          ...(attachmentStore === undefined ? {} : { read: (ref, signal) => attachmentStore.readFileStream(ref, signal) }),
          ...(projectConversations === undefined ? {} : { projectSource: sourceId => projectConversations.readProjectSource(session.id, sourceId) }),
        }, template)
        return { sessionId, artifactId, revisionId, title, ...(args.kind === 'edit' ? { baseRevisionId: args.revisionId, pageId: args.pageId } : {}) }
      } catch (error) {
        if (error instanceof StoreError) throw new HarnessError(error.message, `zx-visual-workbench/${error.code}`)
        throw error
      }
    },
  }))
  ctx.tools.register(defineTool({
    name: 'visual_workbench_catalog',
    description: 'Find registered workbench components, available input roles, and emitted events before composing a session workbench.',
    parameters: { query: STRING, kind: STRING, limit: { type: 'integer' } },
    output: {
      schema: { type: 'object', additionalProperties: false, properties: {
        total: { type: 'integer', required: true }, components: { type: 'array', required: true, items: OPEN_OBJECT },
      } },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    async execute(args) {
      const query = args.query?.trim().toLowerCase() ?? ''
      const components = (await loadCatalog()).filter(component => (args.kind === undefined || args.kind === component.kind)
        && [component.id, component.name.zh, component.name.en, component.description.zh, component.description.en].some(text => text.toLowerCase().includes(query)))
      return { total: components.length, components: components.slice(0, Math.max(1, Math.min(32, args.limit ?? 12))).map(component => ({
        ...component,
        name: { ...component.name }, description: { ...component.description },
        fields: component.fields.map(field => ({ ...field, label: { ...field.label } })),
        events: component.events.map(event => ({ ...event })),
      })) }
    },
  }))
}
