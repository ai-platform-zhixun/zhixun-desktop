import type { Context } from '@deepseek-ai/cordis'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { conversations } from './host/conversation.ts'
import { ROUTE } from './shared/workbench.ts'
import { WorkbenchError } from './host/errors.ts'
import { configuredRoots, projectCatalog, type HostConfig } from './host/projects.ts'

interface ConnectionFace {
  fetch: {
    register(route: { path: string; methods: ['POST']; requestBody: 'buffered';
      fetch: (request: Request) => Promise<Response> }): () => Promise<void>
  }
}

export const name = 'zx-code-workbench'
export const inject = ['connection']

/**
 * Mount the workbench using the repository approved in the local host configuration.
 * @param ctx - Installed plugin scope.
 * @param config - Optional authorized repository root.
 */
export function apply(ctx: Context, config: HostConfig = {}) {
  const connection = ctx.get('connection') as ConnectionFace
  const storage = config.storageDir ?? process.env.ZX_CODE_WORKBENCH_STORAGE
    ?? join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'zx-code-workbench', 'knowledge')
  const home = join(process.env.DSH_HOME || join(homedir(),'.dsh'),'zx-code-workbench','sessions')
  // Explicit deployment allowlists take precedence over workspace selection.
  const fixed=config.projects!==undefined || config.repoRoot!==undefined ||
    process.env.ZX_CODE_WORKBENCH_PROJECTS!==undefined || process.env.ZX_CODE_WORKBENCH_REPO!==undefined
  const resolveWorkspace=(id:string)=>{
    const registry=ctx.get('workspaceRegistry') as {get(id:string):{path:string}|undefined}|undefined
    return registry?.get(id)?.path
  }
  const service = projectCatalog(configuredRoots(config), storage, conversations(ctx,home),fixed?undefined:resolveWorkspace)
  const lifetime = new AbortController()
  function json(value: unknown, status = 200) {
    return Response.json(value, { status, headers: { 'cache-control': 'no-store' } })
  }
  ctx.effect(() => {
    const unregister = connection.fetch.register({
      path: '/' + ROUTE, methods: ['POST'], requestBody: 'buffered',
      async fetch(request) {
        // Exact Fetch routes are dispatched only to authenticated owner peers by the host.
        if (!request.headers.get('content-type')?.startsWith('application/json')) return json({ error: '请求格式无效。' }, 415)
        const raw = await request.text()
        if (raw.length > 20_000) return json({ error: '请求内容过长。' }, 413)
        let body: unknown
        try { body = JSON.parse(raw) } catch { return json({ error: '请求格式无效。' }, 400) }
        if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: '请求格式无效。' }, 400)
        const signal = AbortSignal.any([request.signal, lifetime.signal])
        try {
          return json(await service.dispatch(body as Record<string, unknown>, signal))
        } catch (error) {
          if (error instanceof WorkbenchError) return json({ error: error.message }, error.status)
          if (signal.aborted) return json({ error: '操作已取消。' }, 409)
          ctx.logger.warn('代码知识工作台未能完成本地项目操作。')
          return json({ error: '无法读取当前项目。请核对目录、权限和源码是否在索引期间发生了变化。' }, 503)
        }
      },
    })
    return async () => { lifetime.abort(); await unregister(); await service.close() }
  }, '代码知识工作台')
}
