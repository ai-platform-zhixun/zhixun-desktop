import {createRequire} from 'node:module'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {once} from 'node:events'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'

const require=createRequire(import.meta.url)
const {build}=createRequire(require.resolve('tsx'))('esbuild')
const web=fileURLToPath(new URL('../../../apps/web/',import.meta.url))

// Exercise the shipped host and client bundles, with a disposable profile and no external services.
export async function preview(directory,profile,port=0,fixture){
  const {apply}=await import(pathToFileURL(join(directory,'dist/index.js')))
  const bundle=await readFile(join(directory,'dist/client.js'))
  const bootstrap=await build({stdin:{contents:`
    import React from 'react'
    import {createRoot} from 'react-dom/client'
    import * as jsx from 'react/jsx-runtime'
    const root=createRoot(document.querySelector('#app'))
    const slots={inject:(name,f)=>f(),register:({name},Component)=>{
      if(name==='main')root.render(React.createElement(Component))
      return ()=>{}
    }}
    window.__ModuleLoader__={load:({factory})=>factory(id=>id==='react'?React:jsx).apply({
      slots,get:()=>undefined,on:()=>()=>{},effect:f=>f(),layout:{selectPanel:()=>location.reload()}
    })}
    `,resolveDir:web},write:false,bundle:true,define:{'process.env.NODE_ENV':'"production"'}})
  process.env.DSH_HOME=profile
  delete process.env.WEKNORA_API_KEY
  delete process.env.WEKNORA_BASE_URL
  delete process.env.ZX_GOVERNANCE_KB
  // Only the automated test can supply a disposable loopback server and mock host.
  if(fixture){
    if(!Number.isInteger(fixture.port)||fixture.port<1||fixture.port>65535)throw Error('模拟端口无效')
    process.env.WEKNORA_API_KEY=fixture.key
    process.env.WEKNORA_BASE_URL='http://127.0.0.1:'+fixture.port
    process.env.ZX_GOVERNANCE_KB='mock-kb'
  }
  let handler,dispose
  apply({get:id=>id==='profileContext'?{dir:profile}:id==='connection'?{fetch:{register:route=>{handler=route;return async()=>{}}}}:fixture?.host[id],effect:f=>{dispose=f()}})
  const token=randomUUID()
  const server=createServer(async(req,res)=>{
    try{
      const origin='http://127.0.0.1:'+server.address().port
      if(req.headers.host!==origin.slice(7)){res.writeHead(403).end();return}
      const url=new URL(req.url,origin)
      res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'")
      res.setHeader('Cache-Control','no-store')
      if(req.method==='GET'&&url.pathname==='/'){
        res.setHeader('Content-Type','text/html; charset=utf-8')
        res.setHeader('Set-Cookie','zxgov='+token+'; HttpOnly; SameSite=Strict; Path=/')
        res.end('<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>数据治理工作台 · 离线演练</title><style>body{margin:0}#app{height:100dvh}</style><div id="app"></div><script src="/host.js"></script><script src="/plugin.js"></script></html>')
      }else if(['/host.js','/plugin.js'].includes(url.pathname)){
        res.setHeader('Content-Type','application/javascript; charset=utf-8')
        res.end(url.pathname==='/host.js'?bootstrap.outputFiles[0].contents:bundle)
      }else if(req.method==='POST'&&url.pathname===handler.path&&req.headers.origin===origin&&req.headers.cookie?.split('; ').includes('zxgov='+token)){
        let body=''
        req.setEncoding('utf8')
        for await(const chunk of req){body+=chunk;if(body.length>500000){res.writeHead(413).end();return}}
        const abort=new AbortController()
        res.once('close',()=>{if(!res.writableEnded)abort.abort()})
        const response=await handler.fetch(new Request(url,{method:'POST',signal:abort.signal,headers:{'content-type':req.headers['content-type']??''},body}))
        res.writeHead(response.status,{'content-type':'application/json'}).end(await response.text())
      }else res.writeHead(404).end()
    }catch{res.writeHead(500).end()}
  })
  server.listen(port,'127.0.0.1')
  await once(server,'listening')
  return {url:'http://127.0.0.1:'+server.address().port,close:async()=>{server.close();server.closeAllConnections();await dispose()}}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  await import('./build.mjs')
  const root=fileURLToPath(new URL('../',import.meta.url))
  const app=await preview(root,join(root,'dist','dev-profile'),Number(process.env.PORT||4187))
  console.log('数据治理工作台 · 仅本机演练 '+app.url)
  process.once('SIGINT',()=>app.close())
}
