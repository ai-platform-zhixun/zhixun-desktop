import { createHash, randomUUID } from 'node:crypto'
import { lstat, mkdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import type { indexServer } from './project-index.ts'
import type { ModuleView } from '../shared/workbench.ts'
import { engines } from './engines.ts'
import { WorkbenchError } from './errors.ts'
import { createSymbolSearch } from './retrieval.ts'
import { desktopTopics, serverTopics } from './topics.ts'
import type { CodeSymbol } from '../shared/contracts.ts'
import type { Site, Topic, EngineInfo } from '../shared/workbench.ts'

type Index = Awaited<ReturnType<typeof indexServer>>

export async function ensureLocalDir(dir: string) {
  const path = resolve(dir)
  let info = await lstat(path).catch((error:NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error
  })
  if (!info && dirname(path) !== path) {
    await ensureLocalDir(dirname(path))
    await mkdir(path,{mode:0o700}).catch((error:NodeJS.ErrnoException) => {
      if (error.code !== 'EEXIST') throw error
    })
    info = await lstat(path)
  }
  if (!info?.isDirectory() || info.isSymbolicLink() || await realpath(path) !== path) {
    throw new WorkbenchError(503,'知识目录包含链接或重定向，请配置独立本机目录。')
  }
}

export function moduleName(path: string) {
  const parts = path.split('/')
  const src = parts.indexOf('src')
  return src > 0 ? parts.slice(0,src).join('/') : parts[0]!
}

export function groupModules(index: Index) {
  const groups = new Map<string,ModuleView>()
  const files = new Set<string>()
  const rank = (uid: string) => {
    const edges = index.calls.get(uid)!
    return edges.incoming.size + edges.outgoing.size
  }
  for (const symbol of index.symbols.values()) {
    const name = moduleName(symbol.relativePath)
    const group = groups.get(name) ?? { name, symbols:0, files:0, entry:symbol }
    group.symbols++
    if (!files.has(symbol.relativePath)) { files.add(symbol.relativePath); group.files++ }
    if (rank(symbol.uid) > rank(group.entry.uid)) group.entry = symbol
    groups.set(name,group)
  }
  return Array.from(groups.values()).sort((a,b)=>b.symbols-a.symbols || a.name.localeCompare(b.name))
}

async function atomicWrite(dir: string, name: string, value: string) {
  const file = join(dir, randomUUID()+'.tmp')
  try {
    await writeFile(file, value, {flag:'wx',mode:0o600})
    await rename(file, join(dir,name))
  } finally { await rm(file,{force:true}) }
}

const plain = (value:string) => value.replace(/[<>\r\n`|]/g,' ')

// A locally edited guide belongs to its author. Regenerate only our unmodified files.
async function guide(dir: string, body: string) {
  const checksum = (input:string) => createHash('sha256').update(input).digest('hex')
  const content = '<!-- zx-code-guide ' + checksum(body) + ' -->\n' + body
  const path = join(dir,'README.md')
  const existing = await lstat(path).catch((e:NodeJS.ErrnoException) => {
    if (e.code !== 'ENOENT') throw e
  })
  if (existing) {
    if (!existing.isFile() || existing.size > 4*1024*1024) return
    const current = await readFile(path,'utf8')
    const header = current.slice(0,current.indexOf('\n'))
    if (current === content || header !== '<!-- zx-code-guide ' + checksum(current.slice(header.length+1)) + ' -->') return
  }
  await atomicWrite(dir,'README.md',content)
}

export async function publishDirectory(storage:string, projects:Iterable<{id:string;name:string}>) {
  await ensureLocalDir(storage)
  const lines = ['# 项目知识目录','','启用项目知识后生成对应的导览。点击项目名查看专题、模块和源码依据。','']
  for (const {id,name} of projects) {
    lines.push('- [`'+plain(name)+'`]('+id+'/README.md) · 目录 `'+id+'`')
  }
  lines.push('','AI 工具读取项目目录的 current.json，按 generation 打开 snapshots 下的 graph.json。核对 sha256 后使用。手工笔记独立保存，不进入图谱。','')
  await guide(storage,lines.join('\n'))
}

// Only restore derived relationships. Re-read the authorized sources, including the text used for search.
export async function cachedStructure(dir:string, sources:Map<string,string>, generation:string, kind:'desktop'|'server'|'generic'){
  const projectId=basename(dir)
  async function read(file:string,limit:number) {
    const stat=await lstat(file)
    if(!stat.isFile()||stat.size>limit||await realpath(file)!==file)throw Error('Invalid cache')
    return readFile(file,'utf8')
  }
  try{
    const pointer=JSON.parse(await read(join(dir,'current.json'),4096))
    if(pointer.projectId!==projectId || pointer.sourceHash!==generation || pointer.format!==4 || pointer.pipeline!==engines.pipeline ||
       typeof pointer.generation!=='string' ||
       !/^[a-f0-9]{64}$/.test(pointer.generation))return
    const bytes=await read(join(dir,'snapshots',pointer.generation,'graph.json'),128*1024*1024)
    if(createHash('sha256').update(bytes).digest('hex')!==pointer.sha256)return
    const graph=JSON.parse(bytes)
    if(graph.generation!==pointer.generation || graph.sourceHash!==generation || graph.projectId!==projectId ||
      graph.engine.id!==engines.require().id || graph.engine.version!==engines.require().version ||
      graph.engine.name!==engines.require().name || pointer.generation!==generationFor(projectId,generation,graph.topics))return
    const lines=new Map([...sources].map(([name,code])=>[name.slice(6),code.split(/\r?\n/)]))
    const symbols=new Map<string,CodeSymbol>(), calls=new Map<string,{incoming:Set<string>;outgoing:Set<string>}>()
    const searchable=graph.symbols.map((s:CodeSymbol)=>{
      const file=lines.get(s.relativePath)
      if(!file||!Number.isInteger(s.startLine)||!Number.isInteger(s.endLine)||s.startLine<1||s.endLine>file.length||s.startLine>s.endLine) throw Error('Invalid location')
      symbols.set(s.uid,s)
      calls.set(s.uid,{incoming:new Set(),outgoing:new Set()})
      const isFile=s.uid===s.relativePath+'#'+s.relativePath.split('/').at(-1)
      return {...s,text:file.slice(Math.max(0,s.startLine-3),s.endLine).join('\n').slice(0,isFile?3000:4096)}
    })
    let callCount=0
    for(const [from,targets] of graph.calls)for(const to of targets){
      calls.get(from)!.outgoing.add(to)
      calls.get(to)!.incoming.add(from)
      callCount++
    }
    const origins=new Map<string,Set<string>>(graph.sdkCalls.map(([id,targets]:[string,string[]])=>[id,new Set(targets)]))
    const review=new Map<string,Site[]>(graph.review)
    const starters=kind==='desktop'?desktopTopics:kind==='server'?serverTopics:[]
    const topics:Topic[]=graph.topics
    const topicDefinitions=starters.filter(t=>topics.some(v=>v.id===t.id))
    return {generation,files:sources.size,symbols,lines,calls,topics,kind,topicDefinitions,callCount,
      engine:graph.engine as EngineInfo,origins,review,search:createSymbolSearch(searchable),cached:true}
  }catch{return}
}

function generationFor(projectId:string, sourceHash:string, topics:Topic[]) {
  return createHash('sha256').update(engines.pipeline+':'+projectId+':'+sourceHash)
    .update(JSON.stringify(topics)).digest('hex')
}

/** Immutable generation files are visible to readers only after the current pointer changes. */
export async function publishIndex(index: Index, root:string, dir:string, active:()=>boolean) {
  const projectId = basename(dir)
  const name = basename(root)
  const generation = generationFor(projectId,index.generation,index.topics)
  const modules = groupModules(index)
  await ensureLocalDir(dir)
  const snapshots = join(dir,'snapshots')
  await ensureLocalDir(snapshots)
  const target = join(snapshots,generation)
  await ensureLocalDir(target)
  if(index.cached)return {generation,modules,knowledgeDir:dir,name,kind:index.kind}
  const overview = [
    '# '+plain(name)+' · 项目知识', '',
    '索引 '+generation, '', index.engine.name+' '+index.engine.version+' 与 TypeScript 联合分析。待复核位置只按名称匹配，不计入调用。','',
    index.files+' 个源文件，'+index.symbols.size+' 个符号，'+index.callCount+' 条直接静态调用。动态分派和运行时注册可能缺失。', '',
    '## 功能与依据','',
    ...index.topics.flatMap(topic=>['### '+topic.title,'',topic.summary,'',
      ...topic.evidence.map(s=>'- '+plain(s.name)+' · '+plain(s.relativePath)+' 行 '+s.startLine+'–'+s.endLine),'']),
    '## 模块导航','', '| 模块 | 文件 | 符号 | 高连接度符号 | 位置 |','| --- | ---: | ---: | --- | --- |',
    ...modules.map(m=>'| '+[m.name,String(m.files),String(m.symbols),m.entry.name,m.entry.relativePath+':'+m.entry.startLine].map(plain).join(' | ')+' |'),
    '', '机器查询使用同目录的 graph.json。调用边由调用方向被调用方排列。引用相对于项目根目录。','',
  ].join('\n')
  const graph = JSON.stringify({schema:1,name,projectId,generation,modules,topics:index.topics,
    sourceHash:index.generation,engine:index.engine, review:[...index.review], sdkCalls:Array.from(index.origins,([id,set])=>[id,[...set]]),
    symbols:Array.from(index.symbols.values()),
    calls:Array.from(index.calls,([uid,links]) => [uid,Array.from(links.outgoing)]).filter(([,targets])=>targets!.length)})
  const digest = createHash('sha256').update(graph).digest('hex')
  const pointer = JSON.stringify({schema:1,format:4,pipeline:engines.pipeline,sourceHash:index.generation,projectId,generation,name,sha256:digest,metrics:{files:index.files,symbols:index.symbols.size,calls:index.callCount}},null,2)
  const current = join(dir,'current.json')
  const prior = await lstat(current).catch((e:NodeJS.ErrnoException) => { if (e.code !== 'ENOENT') throw e })
  if (prior && (!prior.isFile() || prior.isSymbolicLink() || prior.size > 4096 ||
    JSON.parse(await readFile(current,'utf8')).projectId !== projectId)) {
    throw new WorkbenchError(503,'知识目录的版本清单无效，已保留原文件。')
  }
  if (!active()) throw new WorkbenchError(503,'工作台已停用。')
  await atomicWrite(target,'graph.json',graph)
  await atomicWrite(target,'README.md',overview)
  await guide(dir,overview)
  if (!active()) throw new WorkbenchError(503,'工作台已停用。')
  await atomicWrite(dir,'current.json',pointer)
  return {generation,modules,knowledgeDir:dir,name,kind:index.kind}
}
