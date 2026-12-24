import { createHash } from 'node:crypto'
import { lstat, readFile, realpath, stat } from 'node:fs/promises'
import { join, basename, isAbsolute, relative, resolve, sep } from 'node:path'
import { Worker } from 'node:worker_threads'
import { WorkbenchError } from './errors.ts'
import { publishDirectory } from './knowledge.ts'

export interface HostConfig {
  repoRoot?: string
  storageDir?: string
  projects?: string[]
}

export function configuredRoots(config: HostConfig): string[] {
  let list: unknown = config.projects
  if (list === undefined && config.repoRoot) list = [config.repoRoot]
  if (list === undefined && process.env.ZX_CODE_WORKBENCH_PROJECTS) {
    try { list = JSON.parse(process.env.ZX_CODE_WORKBENCH_PROJECTS) }
    catch { return [] }
  }
  if (list === undefined) list = [process.env.ZX_CODE_WORKBENCH_REPO]
  if (!Array.isArray(list) || list.length > 100 || !list.every(isLocal)) return []
  return list
}

function isLocal(path: unknown): path is string {
  return typeof path === 'string' && isAbsolute(path) && !/^[\\/]{2}/.test(path) && !path.includes('\0')
}

function contains(root: string, path: string) {
  const rel = relative(root,path)
  return rel === '' || (!isAbsolute(rel) && rel.split(sep)[0] !== '..')
}

type Pending = { resolve(value: unknown): void; reject(error: Error): void; detach(): void }

// Each worker owns its SQLite handle, compiler snapshot and project data. Never accept a worker path from a request.
function openProject(root: string, storage: string) {
  const worker = new Worker(new URL(import.meta.url.endsWith('.ts') ? './index-worker.ts' : './index-worker.js', import.meta.url),
    { workerData: { root, storage }, execArgv: [], env: { ...process.env,
      CODEGRAPH_KERNEL:'0', CODEGRAPH_NO_DAEMON:'1', CODEGRAPH_NO_UPDATE_CHECK:'1',
      CODEGRAPH_TELEMETRY:'0', DO_NOT_TRACK:'1', CODEGRAPH_PARSE_WORKERS:'2' } })
  const pending = new Map<number, Pending>()
  let sequence = 0
  let closed = false
  function finish() {
    closed = true
    for (const request of pending.values()) {
      request.detach()
      request.reject(new WorkbenchError(503, '项目索引进程已停止，请重试。'))
    }
    pending.clear()
  }
  worker.on('message', ({ id, result, error, status }) => {
    const request = pending.get(id)
    if (!request) return
    pending.delete(id)
    request.detach()
    if (error) request.reject(new WorkbenchError(status, error))
    else request.resolve(result)
  })
  worker.on('error', finish)
  worker.on('exit', finish)
  return {
    get idle() { return !pending.size },
    get closed() { return closed },
    dispatch(body: Record<string,unknown>, signal: AbortSignal) {
      signal.throwIfAborted()
      return new Promise<unknown>((accept, reject) => {
        const id = ++sequence
        function abort() {
          pending.delete(id)
          reject(signal.reason)
          if (!closed) worker.postMessage({ cancel: id })
        }
        signal.addEventListener('abort', abort, { once: true })
        pending.set(id, {resolve: accept, reject, detach: () => signal.removeEventListener('abort', abort)})
        worker.postMessage({ id, body })
      })
    },
    async close() {
      if(closed)return
      finish()
      // Let the SDK close its database and remove the authorized temporary copy first.
      await new Promise<void>(resolve=>{
        worker.once('exit',()=>resolve())
        worker.postMessage({shutdown:true})
      })
    },
  }
}

async function readMetrics(storage:string,id:string){
  const file=join(storage,id,'current.json')
  try {
    const info=await lstat(file)
    if(!info.isFile()||info.size>4096||await realpath(file)!==file)return
    const pointer=JSON.parse(await readFile(file,'utf8'))
    if(pointer.projectId!==id || !pointer.metrics)return
    const {files,symbols,calls}=pointer.metrics
    if([files,symbols,calls].every(n=>Number.isSafeInteger(n)&&n>=0))return {files,symbols,calls,updated:info.mtimeMs}
  } catch { /* Missing or damaged pointers are handled by the project status check. */ }
}

export function projectCatalog(roots: string[], storage: string,
  openConversation?: (projectId:string, name:string, mode:unknown)=>Promise<{sessionId:string}>,
  workspacePath?:(id:string)=>string|undefined) {
  const connected=new Map<string,string>()
  const services = new Map<string, ReturnType<typeof openProject>>()
  let closed = false
  async function available() {
    if (!isLocal(storage)) throw new WorkbenchError(503, '请配置本机知识目录。')
    const selected=[...connected].flatMap(([id,path])=>workspacePath?.(id)===path?[path]:[])
    const locations = await Promise.all([...roots,...selected].map(async path => {
      try {
        const root = await realpath(path)
        if (!isLocal(root) || !basename(root) || !(await stat(root)).isDirectory()) return
        const id = createHash('sha256').update(root).digest('hex')
        return { id, name: basename(root), root }
      } catch { return }
    }))
    const catalog = new Map(locations.flatMap(item => item ? [[item.id,item] as const] : []))
    if (!catalog.size && !workspacePath) throw new WorkbenchError(503, '没有可用项目，请检查宿主授权的本机源码目录。')
    const target = await realpath(storage).catch(() => resolve(storage))
    if (Array.from(catalog.values()).some(item => contains(item.root, target))) {
      throw new WorkbenchError(503, '知识目录必须位于源码目录之外。')
    }
    return catalog
  }
  return {
    async dispatch(body: Record<string,unknown>, signal: AbortSignal) {
      if(body.action==='connect'){
        signal.throwIfAborted()
        if(closed)throw new WorkbenchError(503,'工作台已停用。')
        const id=body.workspaceId
        const path=typeof id==='string' && id.length<=256 ? workspacePath?.(id) : undefined
        if(!isLocal(path)||typeof id!=='string'||connected.size>=100&&!connected.has(id))throw new WorkbenchError(403,'请选择已授权的本地工作区。')
        const root=await realpath(path).catch(()=>undefined)
        const store=await realpath(storage).catch(()=>resolve(storage))
        if(!root||!isLocal(root)||!basename(root)||!(await stat(root)).isDirectory()||contains(root,store)||contains(store,root)
          || workspacePath?.(id)!==path)throw new WorkbenchError(403,'工作区不可用或与知识目录重叠。')
        connected.set(id,path)
        return {id:createHash('sha256').update(root).digest('hex'),name:basename(root)}
      }
      const catalog = await available()
      signal.throwIfAborted()
      if (closed) throw new WorkbenchError(503, '工作台已停用。')
      if (body.action === 'projects') {
        const counts = new Map<string,number>()
        return {canConnect:!!workspacePath, projects: await Promise.all(Array.from(catalog.values(), async ({id,name}) => {
          const count = (counts.get(name) ?? 0) + 1
          counts.set(name, count)
          return {id, name: count === 1 ? name : name + ' · ' + id.slice(0,6),metrics:await readMetrics(storage,id)}
        }))}
      }
      const id = body.projectId ?? (catalog.size === 1 ? catalog.keys().next().value : undefined)
      const project = typeof id === 'string' && catalog.get(id)
      if (!project) throw new WorkbenchError(403, '该项目未授权或已不可用。')
      if (body.action === 'conversation') {
        if (!openConversation) throw new WorkbenchError(503,'智询会话服务未连接。')
        return openConversation(project.id,project.name,body.mode)
      }
      let service = services.get(project.id)
      services.delete(project.id)
      if (!service || service.closed) {
        if (services.size >= 2) {
          const victim = Array.from(services).find(([,entry]) => entry.idle)
          if (!victim) throw new WorkbenchError(429, '已有两个项目正在处理，请稍后再试。')
          services.delete(victim[0])
          void victim[1].close()
        }
        service = openProject(project.root, storage)
      }
      services.set(project.id, service)
      const result = await service.dispatch(body, signal)
      if (body.action === 'project' || body.action === 'refresh' || body.action === 'activate') {
        await publishDirectory(storage,catalog.values())
      }
      return result
    },
    async close() {
      closed = true
      await Promise.all(Array.from(services.values(), service => service.close()))
      services.clear()
    },
  }
}
