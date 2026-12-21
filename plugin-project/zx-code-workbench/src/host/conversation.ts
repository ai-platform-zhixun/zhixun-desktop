import { createHash } from 'node:crypto'
import { join, relative } from 'node:path'
import { ensureLocalDir } from './knowledge.ts'
import { WorkbenchError } from './errors.ts'

interface Workspace {
  id:string; path:string; sessionIds:readonly string[]
  attachSession(id:string): Promise<void>
}
interface NativeSession { header: { cwd?:string } }
interface Services {
  workspaceRegistry:{ archivedSessionIds:readonly string[]; create(path:string,title:string):Promise<Workspace> }
  sessions:{ get(id:string):NativeSession|undefined; flush(session:NativeSession):Promise<boolean> }
  sessionPersistence:{ stat(id:string):Promise<NativeSession|undefined> }
  sessionController:{ create(request:{sessionId:string;workspaceId:string}):Promise<{sessionId:string}> }
}

// A read grant for the index is not a grant for the agent to work in the source directory.
export function conversations(host:{get(key:string):unknown}, home:string) {
  const opening = new Map<string,Promise<{sessionId:string}>>()
  function service<K extends keyof Services>(key:K):Services[K] {
    const value = host.get(key)
    if (!value) throw new WorkbenchError(503,'智询会话服务暂不可用，可继续使用本地知识。')
    return value as Services[K]
  }
  async function bind(id:string, name:string, mode:string) {
    const registry = service('workspaceRegistry')
    const sessions = service('sessions')
    const directory = join(home,id)
    const conflict = new WorkbenchError(409,'会话已归档或项目归属不符，请检查智询工作区。')
    if (registry.archivedSessionIds.includes(id)) throw conflict
    const existing = sessions.get(id) ?? await service('sessionPersistence').stat(id)
    if (existing && (!existing.header.cwd || relative(directory,existing.header.cwd) !== '')) throw conflict
    await ensureLocalDir(directory)
    const workspace = await registry.create(directory, name + (mode === 'build' ? ' · 建设' : ' · 使用'))
    if (relative(directory,workspace.path) !== '') throw conflict
    if (!existing) {
      const created = await service('sessionController').create({sessionId:id,workspaceId:workspace.id})
      if (created.sessionId !== id) throw conflict
      const session = sessions.get(id)
      if (session) await sessions.flush(session)
    } else if (!workspace.sessionIds.includes(id)) await workspace.attachSession(id)
    return {sessionId:id}
  }
  return async (projectId:string, name:string, mode:unknown) => {
    if (!/^[a-f0-9]{64}$/.test(projectId) || (mode !== 'build' && mode !== 'use')) {
      throw new WorkbenchError(400,'项目或工作模式无效。')
    }
    const id = 'zx-code-'+createHash('sha256').update(projectId+':'+mode).digest('hex').slice(0,32)
    const request = opening.get(id) ?? bind(id,name,mode).finally(()=>opening.delete(id))
    opening.set(id,request)
    return request
  }
}
