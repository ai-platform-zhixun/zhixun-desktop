import { execFileSync } from 'node:child_process'
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const plugin = resolve(import.meta.dirname, '..')
const kw = resolve(plugin, '../../../KnowWork-research/GenOffice-KW')
const runtime = join(plugin, 'runtime','home')
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: kw, encoding: 'utf8' }).trim()
assert.equal(commit, 'c5fe4804f1f54c0a79defd3c9160983946ee7359')
const { build } = await import(pathToFileURL(join(kw,'node_modules/electron-vite/dist/index.js')))
const bridge = await readFile(join(plugin,'src/editor.ts'), 'utf8')
function replace(text, original, substitution) {
  assert.equal(text.split(original).length, 2, 'GenOffice hook changed: ' + original)
  return text.replace(original, () => substitution)
}
// Transform only our local preview build. Never edit the reference checkout.
const adapter = {
  name: 'zx-office-preview', enforce: 'pre',
  transform(source, id) {
    const file = id.replaceAll('\\','/')
    if (file.endsWith('/apps/docs/src/renderer/i18n/app/zh.ts')) {
      return replace(source, '已新建空白文档,可在左侧 AI 面板直接描述要生成的内容', '已新建空白文档。选中文字后可使用「修订替换」。')
    }
    if (file.endsWith('/apps/docs/src/renderer/App.tsx')) {
      return replace(source, 'return installMcpBridge({', 'return installZxOffice({ open: () => openFile(), create: () => newFile(), recent: path => openRecent(path),') +
        '\nimport { installZxOffice } from "./mcp-bridge"\n'
    }
    if (file.endsWith('/apps/docs/src/renderer/mcp-bridge.ts')) return source + '\n' + bridge
    if (file.endsWith('/apps/shell/src/web/static.ts')) {
      // DSH uses a secure custom scheme. Scope the local session to its top-level site.
      return replace(source, 'HttpOnly; SameSite=Strict', 'HttpOnly; SameSite=None; Secure; Partitioned')
    }
    if (file.endsWith('/apps/shell/src/web/index.ts')) {
      // The editor and user are on the same Windows desktop. Keep native pickers.
      let code = replace(source, '  installWebDialogPatch()', '  // zx-office: native desktop dialogs')
      code = replace(code, 'served || serveWebApi(req, res, { token, runner: apiRunner, port: config.port })', 'served')
      return replace(code, '  const server = createServer((req, res) => {',
        '  const server = createServer((req, res) => {\n' +
        '    res.setHeader("Referrer-Policy", "no-referrer")\n' +
        '    res.setHeader("Content-Security-Policy", "frame-ancestors " + process.env.ZX_PARENT_ORIGIN)\n')
    }
    if (file.endsWith('/apps/shell/src/main/index.ts')) {
      return replace(source, 'enabled: saved.mcpEnabled === true,',
        'enabled: process.env.ZX_ALLOW_MCP === "1" && saved.mcpEnabled === true,') +
        '\nconst ownerPid = Number(process.env.ZX_OWNER_PID)\n' +
        'if (ownerPid > 0) setInterval(() => { try { process.kill(ownerPid, 0) } catch { app.exit(0) } }, 2500).unref()\n'
    }
  }
}
await mkdir(runtime, { recursive: true })
for (const app of ['docs','shell']) {
  if (process.argv[2] && process.argv[2] !== app) continue
  const root = join(kw,'apps',app)
  const destination = join(runtime,app)
  process.chdir(root)
  await build({ root, plugins: [adapter], logLevel: 'error',
    build: { outDir: join(destination,'out'), emptyOutDir: true, ...(app === 'shell' ? { externalizeDeps:false } : {}) } })
  await cp(join(root,'package.json'),join(destination,'package.json'))
  if (app === 'shell') {
    for (const file of ['client.js','preload-docs.js']) {
      await cp(join(root,'web-preloads',file),join(destination,'web-preloads',file))
    }
  }
  console.log('Built',app)
}
await writeFile(join(runtime,'baseline.txt'),commit+'\n')
for (const file of ['LICENSE','NOTICE','LICENSE-UNICODE.txt']) await cp(join(kw,file),join(runtime,file))
