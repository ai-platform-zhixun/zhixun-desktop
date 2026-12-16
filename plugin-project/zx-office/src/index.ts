import { startModelBridge, type ModelHost } from './model.ts'
import { spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdir, access, writeFile, readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'

declare const RUNTIME: string
declare const ELECTRON: string
export const name = 'zx-office'
export const inject = ['connection']
type Host = ModelHost & {
  get(service: 'connection'): { fetch: { register(route: {
    path: string; methods: ['POST']; requestBody: 'buffered'; fetch(request: Request): Promise<Response>
  }): () => Promise<void> } }
  effect(start: () => () => Promise<void>, label: string): void
  logger: { warn(text: string): void }
}
async function freePort() {
  const socket = createServer().listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const address = socket.address()
  await new Promise<void>(resolve => socket.close(() => resolve()))
  if (!address || typeof address === 'string') throw Error('未能分配本地端口')
  return address.port
}
export class OfficeService {
  private child?: ChildProcess
  private pending?: Promise<string>
  private closed = false
  private origin?: string
  constructor(private readonly profile: string, private readonly host?:ModelHost) {}
  start(origin: string) {
    if (this.closed || (origin !== 'dsh-app://app' && !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))) throw Error('仅支持本机预览')
    if (this.pending && this.origin !== origin) throw Error('请从原智询窗口打开')
    this.origin = origin
    return this.pending ??= this.launch(origin).catch(err => {
      this.child?.kill()
      this.pending = undefined
      throw err
    })
  }
  private async launch(origin: string) {
    await Promise.all([access(ELECTRON), access(join(RUNTIME,'shell/out/main/index.js')),
      access(join(RUNTIME,'docs/out/renderer/index.html')), mkdir(this.profile, { recursive: true })])
    const settings = join(this.profile,'app-settings.json')
    const options = await readFile(settings,'utf8').then(text => JSON.parse(text), err => {
      if (err.code === 'ENOENT') return {}
      throw err
    })
    await writeFile(settings, JSON.stringify({ ...options, onboardingSeen: true, mcpEnabled: false,
      mcpBackground: false, autoUpdateCheck: false, autoSaveDefault: false }))
    const port = await freePort()
    const token = randomBytes(32).toString('hex')
    const url = new URL('http://127.0.0.1:' + port + '/docs/')
    url.searchParams.set('zxHost', origin)
    url.searchParams.set('new','1')
    url.searchParams.set('token',token)
    const env: NodeJS.ProcessEnv = {}
    for (const [key,value] of Object.entries(process.env)) {
      if (/^(systemroot|windir|temp|tmp|appdata|localappdata|programfiles(\(x86\))?|programdata|userprofile|homedrive|homepath|path|comspec|username|systemdrive|pathext|processor_architecture|number_of_processors)$/i.test(key)) env[key] = value
    }
    const bridge = await startModelBridge(this.host)
    if(this.closed){bridge.close();throw Error('预览已退出')}
    Object.assign(env, { GENOFFICE_USER_DATA: this.profile, GENOFFICE_LANG: 'zh-CN',
      GENOFFICE_NO_SPARE_VIEW: '1', GENOFFICE_WEB_TOKEN: token, ZX_PARENT_ORIGIN: origin,
      ZX_MODEL_PORT:String(bridge.port), ZX_MODEL_SECRET:bridge.secret, ZX_OWNER_PID: String(process.pid), ZX_ALLOW_MCP: '0' })
    let child: ChildProcess
    try { child = this.child = spawn(ELECTRON, [join(RUNTIME,'shell'), '--web-server','--web-only',
      '--web-host','127.0.0.1','--web-port',String(port)], { env, cwd: RUNTIME, windowsHide: true, stdio: ['ignore','pipe','pipe'] })
    } catch(err) {bridge.close();throw err}
    child.once('close',()=>bridge.close())
    let error = ''
    child.stdout?.resume()
    child.stderr?.on('data', data => { error = (error + String(data)).replaceAll(token,'[redacted]').replaceAll(bridge.secret,'[redacted]').slice(-900) })
    child.on('error', err => { error = err.message })
    child.once('exit', () => { if (this.child === child) { this.child = undefined; this.pending = undefined } })
    for (let i = 0; i < 100; i++) {
      if (this.closed || this.child !== child || !child.pid) throw Error('Word 启动失败。' + error)
      try {
        const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(700) })
        await response.body?.cancel()
        if (response.status === 302 && response.headers.get('set-cookie')?.includes(token)) return url.href
      } catch { /* The engine is still binding its loopback listener. */ }
      await sleep(200)
    }
    throw Error('Word 启动超时。' + error)
  }
  close() { this.closed = true; this.child?.kill() }
}
export function apply(ctx: Host) {
  const service = new OfficeService(join(process.env.DSH_HOME || join(homedir(),'.dsh'),name,'word-preview'),ctx)
  ctx.effect(() => {
    const unregister = ctx.get('connection').fetch.register({
      path: '/api/zx-office', methods: ['POST'], requestBody: 'buffered',
      async fetch(request) {
        const reply = (body: object, status = 200) => Response.json(body, { status, headers: { 'cache-control':'no-store' } })
        if (request.headers.get('content-type') !== 'application/json') return reply({ error:'格式错误' },415)
        try {
          const { origin } = await request.json()
          const source = request.headers.get('origin')
          if (typeof origin !== 'string' || (source && source !== origin)) return reply({ error:'请从智询预览打开' },403)
          return reply({ url: await service.start(origin) })
        } catch (err) {
          ctx.logger.warn(err instanceof Error ? err.message : 'Word 启动失败')
          return reply({ error:'文档编辑器未能启动，请确认本机预览运行环境完整。' },503)
        }
      }
    })
    return async () => { service.close(); await unregister() }
  }, '文档工作台')
}
