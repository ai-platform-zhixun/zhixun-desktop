import { createServer } from 'node:http'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { apply } from '../dist/index.js'

const { values } = parseArgs({ options: { repo: { type: 'string' }, storage: { type: 'string' }, test: { type: 'boolean' } } })
const plugin = fileURLToPath(new URL('../', import.meta.url))
const root = fileURLToPath(new URL('../../../', import.meta.url))
const require = createRequire(import.meta.url)
const build = require(root + 'node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild')
const react = root + 'node_modules/.pnpm/react@18.3.1/node_modules/react'
const reactDom = require.resolve('react-dom/client', { paths: [root + 'plugin-project/zx-visual-workbench', root + 'packages/client/ui-primitives'] })
const bundle = await build.build({
  absWorkingDir: plugin, entryPoints: ['scripts/preview-client.tsx'], bundle: true, platform: 'browser', write: false,
  format: 'iife', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' },
  alias: { react, 'react-dom/client': reactDom },
})
const client = await readFile(new URL('../dist/client.js', import.meta.url))
const styles = `
  *{box-sizing:border-box}body{margin:0;font:14px/1.6 system-ui,sans-serif;background:#f9faf8;color:#202b33}
  .preview-shell{height:100vh;display:grid;grid-template-columns:148px minmax(0,1fr)}
  .preview-sidebar{background:#eef2ee;border-right:1px solid #dfe5e1;padding:18px 10px;display:flex;flex-direction:column;gap:10px}
  .preview-sidebar>strong{font-size:18px;font-weight:500;margin:0 6px}.preview-sidebar>div{margin-top:auto}
  .preview-sidebar button{font:inherit;background:transparent;color:inherit;text-align:left;border:0;padding:6px 7px;border-radius:6px;cursor:pointer}
  .preview-sidebar button:hover,.preview-sidebar button[data-on=true]{background:#dde9e0}
  .preview-sidebar nav button{display:flex;gap:5px;align-items:center;width:100%;min-width:0}
  .preview-sidebar nav button>span:last-child,.preview-sidebar header span:last-child{display:none}
  .preview-main{min-width:0;min-height:0}.preview-start{padding:48px}
  [data-theme=dark] body{background:#151c19;color:#e1e9e4}[data-theme=dark] .preview-sidebar{background:#212c26;border-color:#36443d}
  [data-theme=dark] .preview-sidebar button:hover,[data-theme=dark] .preview-sidebar button[data-on=true]{background:#34483c}
  @media(max-width:680px){.preview-shell{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto}.preview-sidebar{grid-row:2;display:block;padding:5px 10px}.preview-sidebar>strong,.preview-theme{display:none}.preview-sidebar nav{display:flex}.preview-sidebar nav button{width:auto}}
`
const html = '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>代码知识工作台</title><style>' + styles + '</style><div id="root"></div><script src="/preview.js" defer></script></html>'
let handler
const disposers = []
apply({
  get: () => ({ fetch: { register(route) { handler = route.fetch; return async () => { handler = undefined } } } }),
  logger: { warn: message => console.error(message) },
  effect: setup => disposers.push(setup()),
}, {
  projects: values.test && values.storage && !values.repo && (await import('node:fs')).existsSync(values.storage+'/sources/zhixun-desktop')
    ? ['zhixun-desktop','zhixun-server'].map(name=>values.storage+'/sources/'+name)
    : values.repo ? [values.repo] : [root, fileURLToPath(new URL('../../../../zhixun-server', import.meta.url))],
  storageDir: values.storage ?? process.env.ZX_CODE_WORKBENCH_STORAGE
    ?? fileURLToPath(new URL('../../../../../AI_Project_Dev/knowledge', import.meta.url)),
})
const server = createServer(async (req, res) => {
  const origin = 'http://127.0.0.1:' + server.address().port
  if (req.headers.host !== new URL(origin).host || req.headers.origin && req.headers.origin !== origin) {
    res.writeHead(403).end()
    return
  }
  const path = new URL(req.url, origin).pathname
  try {
    if (path === '/api/zx-code-workbench' && req.method === 'POST') {
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 25_000) { res.writeHead(413).end(); return }
        chunks.push(chunk)
      }
      const result = await handler(new Request(origin + path, { method: 'POST', headers: req.headers, body: Buffer.concat(chunks) }))
      res.writeHead(result.status, Object.fromEntries(result.headers)).end(Buffer.from(await result.arrayBuffer()))
    } else if (path === '/preview.js' || path === '/client.js') {
      res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }).end(path === '/preview.js' ? bundle.outputFiles[0].text : client)
    } else if (path === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html)
    } else res.writeHead(404).end()
  } catch {
    if (!res.headersSent) res.writeHead(500)
    res.end()
  }
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
console.log('http://127.0.0.1:' + server.address().port)
const stop = () => { server.close(); server.closeAllConnections() }
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
if (values.test) { process.stdin.resume(); process.stdin.once('data', stop); process.stdin.once('end', stop) }
await once(server, 'close')
process.stdin.pause()
await Promise.all(disposers.map(dispose => dispose()))
