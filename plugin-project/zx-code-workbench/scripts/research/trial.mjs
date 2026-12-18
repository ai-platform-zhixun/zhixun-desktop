import { readFile, writeFile, realpath, mkdir, mkdtemp, rm, rename } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { join, resolve, dirname, sep } from 'node:path'
import { Socket } from 'node:net'
import assert from 'node:assert/strict'
import { indexServer } from '../../src/host/project-index.ts'
import ts from 'typescript'
import {verifyGraphify} from './verify-graphify.mjs'

const desktop=resolve(import.meta.dirname,'../../../..')
const lab=resolve(desktop,'../../AI_Project_Dev/RepoWiki-research')
const home=join(lab,'runtimes')
const require=createRequire(import.meta.url)
const hash=b=>createHash('sha256').update(b).digest('hex')
const sample=JSON.parse(await readFile(join(lab,'mcp-graph.json'),'utf8'))
const kind=process.argv[2]??'sample'
assert(['sample','desktop','server'].includes(kind))
assert.equal(await realpath(home),home)
Object.assign(process.env,{CODEGRAPH_KERNEL:'0',DO_NOT_TRACK:'1',CODEGRAPH_TELEMETRY:'0',CODEGRAPH_NO_UPDATE_CHECK:'1',CODEGRAPH_NO_DAEMON:'1'})
Socket.prototype.connect=()=>{throw Error('Network access forbidden in SDK test')}
const entry=resolve(import.meta.dirname,'../../dist/engines/codegraph/1.6.7/dist/index.js')
assert.equal(await realpath(entry),entry)
const {CodeGraph}=require(entry)
const digest=createHash('sha256')
const sites=[]
function collectSites(path,bytes){
  const source=ts.createSourceFile(path,bytes.toString('utf8'),ts.ScriptTarget.Latest,false)
  function visit(n){
    if(ts.isCallExpression(n)||ts.isNewExpression(n)) {
      const callee=ts.isPropertyAccessExpression(n.expression)?n.expression.name:n.expression
      if(ts.isIdentifier(callee)) sites.push([callee.text,path,source.getLineAndCharacterOfPosition(callee.getStart(source)).line+1])
    }
    ts.forEachChild(n,visit)
  }
  visit(source)
}

async function stage(root) {
  async function put(path,bytes) {
    const to=join(root,path)
    assert(to.startsWith(root+sep)&&!path.includes('\\')&&!path.split('/').includes('..')&&/\.[cm]?[jt]sx?$/i.test(path))
    await mkdir(dirname(to),{recursive:true})
    await writeFile(to,bytes,{flag:'wx'})
    if(kind!=='sample') collectSites(path,bytes)
    digest.update(JSON.stringify([path,hash(bytes)]))
  }
  if(kind==='sample') {
    for(const [path,expected] of Object.entries(sample.files)) {
      const file=join(lab,'.engine/workbench-sample',path)
      assert.equal(await realpath(file),file)
      const data=await readFile(file)
      assert.equal(hash(data),expected)
      await put(path,data)
    }
    return Object.keys(sample.files).length
  }
  const idx=await indexServer(kind==='desktop'?desktop:resolve(desktop,'../zhixun-server'))
  try {
    for(const [name,lines] of idx.lines) await put(name,Buffer.from(lines.join('\n')))
    return idx.files
  } finally { idx.search.close() }
}

function graphify(root) {
  const python=join(home,'graphify-0.9.131/Scripts/python.exe')
  const code="import runpy,sys\n"+
    "def block(e,a):\n if e in ('socket.connect','socket.getaddrinfo','socket.sendto','subprocess.Popen'): raise PermissionError(e)\n"+
    "sys.addaudithook(block)\nsys.argv=['graphify','extract','.','--code-only']\nrunpy.run_module('graphify',run_name='__main__')"
  const env={SystemRoot:process.env.SystemRoot,TEMP:root,TMP:root,USERPROFILE:root,HOME:root,GRAPHIFY_BACKEND:'none',GRAPHIFY_NO_TIPS:'1',PYTHONUTF8:'1'}
  execFileSync(python,['-I','-X','utf8','-c',code],{cwd:root,env,timeout:240000,windowsHide:true})
  const data=require(join(root,'graphify-out/graph.json'))
  const nodes=data.nodes.map(n=>({name:n.label.replace(/\(\)$/,''),path:n.source_file,line:parseInt(n.source_location?.slice(1))||1,kind:n._callable?'函数':'代码'}))
  const ids=new Map(data.nodes.map((n,i)=>[n.id,i]))
  const links=data.links.filter(e=>e.relation==='calls'&&e.confidence==='EXTRACTED').map(e=>[ids.get(e.source),ids.get(e.target)])
  assert(links.every(([a,b])=>nodes[a]&&nodes[b]))
  return {nodes,links,communities:new Set(data.nodes.map(n=>n.community)).size,edges:data.links.length}
}

async function graph(root) {
  const start=Date.now()
  const cg=await CodeGraph.init(root)
  try {
    const result=await cg.indexAll()
    console.log('SDK index',JSON.stringify(result).slice(0,420))
    assert(result.success && !result.filesErrored)
    const files=cg.getFiles().map(f=>f.path)
    const all=cg.getNodesInFiles(files)
    const nodes=all.map(s=>({name:s.name,path:s.filePath,line:s.startLine,kind:s.kind}))
    const ids=new Map(all.map((s,i)=>[s.id,i]))
    const links=[],references=[],known=new Map()
    for(let i=0;i<all.length;i+=400) {
      for(const e of cg.getOutgoingEdgesFrom(all.slice(i,i+400).map(n=>n.id),['calls','imports','references'])) {
        const a=ids.get(e.source), b=ids.get(e.target)
        if(a===undefined||b===undefined) continue
        if(e.kind==='calls') {
          links.push([a,b])
          const key=JSON.stringify([nodes[b].name,nodes[a].path,e.line])
          if(!known.has(key)) known.set(key,[])
          known.get(key).push(b)
        }
        else references.push([a,b,e.kind])
      }
    }
    const focus=all.find(s=>kind==='server'?s.name==='applyRollback'&&s.filePath==='src/configuration.ts':s.name==='loadSessionWorkbench'&&s.filePath.endsWith('/sessionNavigation.ts'))
    assert(focus)
    const direct=cg.getCallers(focus.id).filter(x=>x.edge.kind==='calls').map(x=>x.node.name)
    const impact=cg.getImpactRadius(focus.id,3)
    const metrics={files:files.length,ms:Date.now()-start,focus:ids.get(focus.id),direct,impactSize:impact.nodes.size,edges:result.edgesCreated}
    console.log('SDK',nodes.length,links.length,references.length,JSON.stringify(metrics).slice(0,520))
    const paths=[...new Set(nodes.map(n=>n.name))]
    const allowed=new Set(paths)
    const review=sites.filter(([name])=>allowed.has(name)).map(site=>[...site,known.get(JSON.stringify(site))??[]])
    return {nodes,links,references,metrics,review}
  } finally { cg.close() }
}

const root=await mkdtemp(join(home,'trial-'))
try {
  const count=await stage(root)
  const manifest=digest.copy().digest('hex')
  console.log(kind,count,manifest)
  const codegraph=await graph(root)
  const data={kind,manifest,count,codegraph}
  if(kind==='sample') {
    assert.equal(codegraph.metrics.files,count)
    const gf=join(root,'graphify-input')
    await mkdir(gf)
    await stage(gf)
    data.graphify=graphify(gf)
    await verifyGraphify(gf)
    console.log('Graphify',data.graphify.nodes.length,data.graphify.links.length,data.graphify.edges,data.graphify.communities)
  }
  const tmp=join(root,'result.json')
  await writeFile(tmp,JSON.stringify(data),{flag:'wx'})
  await rename(tmp,join(home,kind+'-trial.json'))
} finally {
  assert.equal(await realpath(root),root)
  assert.equal(dirname(root),home)
  await rm(root,{recursive:true,force:true,maxRetries:3})
}
