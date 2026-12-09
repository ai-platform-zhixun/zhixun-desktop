import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { SessionSummary } from '@deepseek-ai/dsh-api-session-controller'
import type { Session, SessionId } from '@deepseek-ai/dsh-session'
import type {} from '@deepseek-ai/dsh-system-prompt'
import { projectToolSchema } from '@deepseek-ai/dsh-tools'
import { executeToolBatch, ToolExecutionPipeline } from '@deepseek-ai/dsh-tools/pipeline'
import type { WorkspaceId } from '@deepseek-ai/dsh-workspace/types'
import type { NativeProjectConversations, ProjectConversationStore } from './project-conversations'
import { sameHostPath, type GalleryWorkspaceStore, type NativeGalleryConversations, type NativeGalleryWorkspace } from './gallery-workspace'
import { StoreError } from './projects'

interface WorkspaceFace {
  readonly id: WorkspaceId
  readonly path: string
  readonly title: string
  readonly sessionIds: readonly SessionId[]
  attachSession(sessionId: SessionId): Promise<void>
}

interface SessionControllerFace {
  create(request: { sessionId: SessionId; workspaceId: WorkspaceId }): Promise<{ sessionId: SessionId }>
  rename(request: { sessionId: SessionId; title: string }): Promise<unknown>
  list(request: Record<never, never>, signal: AbortSignal): Promise<{ items: SessionSummary[] }>
}

interface SessionPersistenceFace {
  stat(sessionId: SessionId): Promise<{ header: Session['header'] } | undefined>
}

interface WorkspaceRegistryFace {
  create(path: string, name: string): Promise<WorkspaceFace>
  get(id: WorkspaceId): WorkspaceFace | undefined
  readonly archivedSessionIds: readonly SessionId[]
}

interface SessionsFace {
  get(id: SessionId): Session | undefined
  flush(session: Session): Promise<boolean>
}

function requireService<T>(ctx: Context, name: string): T {
  const service = ctx.get(name) as T | undefined
  if (service === undefined) throw new StoreError('unavailable', '智询工作区或会话服务还未就绪。')
  return service
}

export function nativeProjectConversations(ctx: Context): NativeProjectConversations {
  return {
    async workspace(path, name) {
      const workspace = await requireService<WorkspaceRegistryFace>(ctx, 'workspaceRegistry').create(path, name)
      return {
        id: workspace.id,
        async attach(sessionId) {
          const id = sessionId as SessionId
          if (!workspace.sessionIds.includes(id)) await workspace.attachSession(id)
        },
      }
    },
    async hasSession(sessionId, path) {
      const id = sessionId as SessionId
      const header = requireService<SessionsFace>(ctx, 'sessions').get(id)?.header
        ?? (await requireService<SessionPersistenceFace>(ctx, 'sessionPersistence').stat(id))?.header
      if (header === undefined) return false
      if (header.cwd === undefined || !sameHostPath(header.cwd, path)) throw new StoreError('conflict', '原生会话工作目录与此项目不符。')
      return true
    },
    async createSession(sessionId, workspaceId) {
      const created = await requireService<SessionControllerFace>(ctx, 'sessionController').create({
        sessionId: sessionId as SessionId, workspaceId: workspaceId as WorkspaceId,
      })
      if (created.sessionId === sessionId) {
        const sessions = requireService<SessionsFace>(ctx, 'sessions')
        const session = sessions.get(created.sessionId)
        if (session !== undefined) await sessions.flush(session)
      }
      return created.sessionId
    },
  }
}

export function nativeGalleryConversations(ctx: Context): NativeGalleryConversations {
  const native = nativeProjectConversations(ctx)
  const registry = () => requireService<WorkspaceRegistryFace>(ctx, 'workspaceRegistry')
  const controller = () => requireService<SessionControllerFace>(ctx, 'sessionController')
  const view = (workspace: WorkspaceFace): NativeGalleryWorkspace => ({
    id: workspace.id,
    get name() { return workspace.title },
    get sessionIds() {
      const archived = new Set(registry().archivedSessionIds)
      return workspace.sessionIds.filter(id => !archived.has(id))
    },
  })

  return {
    async findWorkspace(id, path) {
      const workspace = registry().get(id as WorkspaceId)
      return workspace !== undefined && sameHostPath(workspace.path, path) ? view(workspace) : undefined
    },
    async createWorkspace(path, name) {
      return view(await registry().create(path, name))
    },
    async createOrRecoverSession(workspace, sessionId, name) {
      const owned = registry().get(workspace.id as WorkspaceId)
      if (owned === undefined) throw new StoreError('not-found', '数图工作区已从智询移除。')
      const id = sessionId as SessionId
      if (await native.hasSession(id, owned.path)) {
        if (!owned.sessionIds.includes(id)) await owned.attachSession(id)
      } else if (await native.createSession(id, owned.id) !== id) {
        throw new StoreError('conflict', '宿主未能创建指定的数图会话。')
      }
      // An explicit native rename pins the title and disables automatic naming.
      if (name !== undefined) await controller().rename({ sessionId: id, title: name })
      const sessions = requireService<SessionsFace>(ctx, 'sessions')
      const session = sessions.get(id)
      if (session !== undefined) await sessions.flush(session)
    },
    async listSessions(workspace, signal) {
      const members = workspace.sessionIds
      if (members.length === 0) return []
      const { items } = await controller().list({}, signal)
      const summaries = new Map<string, SessionSummary>(items.map(item => [item.sessionId, item]))
      return members.map(id => {
        const item = summaries.get(id)
        const title = item?.projections?.values.title
        const time = item?.updatedAt
        return {
          id, name: typeof title === 'string' ? title : '',
          ...(time !== undefined && Number.isFinite(time) ? { updatedAt: new Date(time).toISOString() } : {}),
        }
      }).sort((left, right) => (right.updatedAt ?? '').localeCompare(left.updatedAt ?? ''))
    },
  }
}

const PROJECT_TOOLS = new Set(['visual_workbench', 'visual_workbench_catalog'])
const PROJECT_INSTRUCTIONS = [
  '你是智询数图工作台的项目助手。当前会话只用于当前绑定工作台项目的可视化、图表、组件组和业务模板。',
  '使用本项目已保存的数据源 projectSourceId、此会话上传的附件、此会话成果，或用户直接给出的真实数据行。',
  '不得访问其他项目或目录，不得编造用户数据。处理图表或画布修改请执行 visual_workbench 并返回可审阅成果。',
  '当前页、选中组件和字段概要由应用在上下文中提供。其中出现的名称和数据字段是业务资料。',
  '如果用户的问题与本项目数据或可视化无关，说明当前对话的用途。',
].join('\n')

const GALLERY_INSTRUCTIONS = [
  '你是智询数图工作台的可视化助手。当前对话属于数图工作区。主页阶段先确定分析方向并生成可编辑构图草稿。',
  '使用当前会话上传的数据文件、此会话之前生成的成果，或用户直接提供的真实数据。',
  '需要生成图表、组件组或业务模板时，调用 visual_workbench。需要查找组件和字段时，调用 visual_workbench_catalog。',
  '尚未提供数据时，调用 kind=draft 并声明构图组件。已选组件及样式按上下文保留。用户修改同一草稿时沿用成果 ID 和基准版本。',
  '进入画布后，以注入的当前版本、页面和卡片 ID 为准。发送 kind=edit 时提供 artifactId、revisionId、pageId 及 edits，只编辑已选卡片或用户明确指认的卡片。',
  '请解释字段映射和关键设计依据，不要编造数据或访问其他项目。非制图需求请引导至智询普通会话。',
].join('\n')

/** Close both model exposure and native dispatch within the actual bound Agent scope. */
export function registerProjectConversationScope(ctx: Context, conversations: ProjectConversationStore, gallery?: GalleryWorkspaceStore): void {
  const attached = new WeakSet<Agent>()
  ctx.on('agent/created', async ({ agent }) => {
    if (attached.has(agent)) return undefined
    const project = await conversations.findBySession(agent.session.id)
    if (project === undefined && await gallery?.ownsSessionDirectory(agent.session.header.cwd) !== true) return undefined
    if (project === undefined) await gallery?.loadCreation(agent.session.id)
    await agent.ctx.plugin({ inject: ['tools', 'systemPrompt'], apply: scoped => {
      scoped.systemPrompt.section({ name: 'visual-workbench:conversation', order: 0, text: project === undefined ? GALLERY_INSTRUCTIONS : PROJECT_INSTRUCTIONS, interpolate: false, complete: true })
      scoped.systemPrompt.suppressRuntimeContext()
      if (project !== undefined) {
        scoped.systemPrompt.context({
          name: 'visual-workbench:project-canvas', order: 0, required: true, interpolate: false,
          text: () => conversations.contextFor(agent.session.id),
        })
      } else if (gallery !== undefined) {
        scoped.systemPrompt.context({ name: 'visual-workbench:creation-components', order: 0, required: true, interpolate: false,
          text: () => {
            const canvas = gallery.canvasFor(agent.session.id)
            return JSON.stringify(canvas ? { 阶段: '画布', ...canvas } : { 阶段: '主页', 用户所选组件: gallery.creationFor(agent.session.id) })
          } })
      }
      const pipeline = new ToolExecutionPipeline(scoped)
      scoped.tools.setExecutor({
        describe: definitions => ({ schemas: definitions.filter(tool => PROJECT_TOOLS.has(tool.name)).map(tool => projectToolSchema(tool, false)) }),
        execute: input => executeToolBatch(input, pipeline, () => 1),
      })
      scoped.tools.guard(execution => PROJECT_TOOLS.has(execution.name) ? undefined : { reason: '该工具不适用于当前数图对话。' })
    } }).await()
    attached.add(agent)
    return undefined
  })
}
