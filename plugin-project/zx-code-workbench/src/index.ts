import type { Context } from '@deepseek-ai/cordis'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { realpath } from 'node:fs/promises'
import { ROUTE } from './shared/workbench.ts'
import { createWorkbench, WorkbenchError } from './host/workbench.ts'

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
export function apply(ctx: Context, config?: { repoRoot?: string; storageDir?: string }) {
  const connection = ctx.get('connection') as ConnectionFace
  const root = config?.repoRoot ?? process.env.ZX_CODE_WORKBENCH_REPO
  const storage = config?.storageDir ?? join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'zx-code-workbench', 'knowledge')
  let service: ReturnType<typeof createWorkbench> | undefined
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
        if (!root || !isAbsolute(root)) return json({ error: '请为代码知识工作台配置智询服务端源码目录。' }, 503)
        const signal = AbortSignal.any([request.signal, lifetime.signal])
        try {
          if (!service) {
            const project = await realpath(root)
            signal.throwIfAborted()
            service ??= createWorkbench(project, storage)
          }
          return json(await service.dispatch(body as Record<string, unknown>, signal))
        } catch (error) {
          if (error instanceof WorkbenchError) return json({ error: error.message }, error.status)
          if (signal.aborted) return json({ error: '操作已取消。' }, 409)
          ctx.logger.warn('代码知识工作台未能完成本地项目操作。')
          return json({ error: '无法读取当前项目。请核对目录、权限和源码是否在索引期间发生了变化。' }, 503)
        }
      },
    })
    return async () => { lifetime.abort(); await unregister(); service?.close() }
  }, '代码知识工作台')
}
