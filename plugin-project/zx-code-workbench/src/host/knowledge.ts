import { createHash, randomUUID } from 'node:crypto'
import { lstat, mkdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import type { indexServer } from './project-index.ts'
import type { ModuleView } from '../shared/workbench.ts'
import { WorkbenchError } from './errors.ts'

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

function groupModules(index: Index) {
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
  const lines = ['# 项目知识目录','','从工作台打开项目后生成对应的导览。点击项目名查看专题、模块和源码依据。','']
  for (const {id,name} of projects) {
    lines.push('- [`'+plain(name)+'`]('+id+'/README.md) · 目录 `'+id+'`')
  }
  lines.push('','AI 工具读取项目目录的 current.json，按 generation 打开 snapshots 下的 graph.json。核对 sha256 后使用。手工笔记独立保存，不进入图谱。','')
  await guide(storage,lines.join('\n'))
}

/** Immutable generation files are visible to readers only after the current pointer changes. */
export async function publishIndex(index: Index, root:string, dir:string, active:()=>boolean) {
  const projectId = basename(dir)
  const name = basename(root)
  const generation = createHash('sha256').update('knowledge-v2:'+projectId+':'+index.generation)
    .update(JSON.stringify(index.topics)).digest('hex')
  const modules = groupModules(index)
  await ensureLocalDir(dir)
  const snapshots = join(dir,'snapshots')
  await ensureLocalDir(snapshots)
  const target = join(snapshots,generation)
  await ensureLocalDir(target)
  const overview = [
    '# '+plain(name)+' · 项目知识', '',
    '索引 '+generation, '',
    index.files+' 个源文件，'+index.symbols.size+' 个符号，'+index.callCount+' 条直接静态调用。动态分派和运行时注册可能缺失。', '',
    '## 功能与依据','',
    ...index.topics.flatMap(topic=>['### '+topic.title,'',topic.summary,'',
      ...topic.evidence.map(s=>'- '+plain(s.name)+' · '+plain(s.relativePath)+' 行 '+s.startLine+'–'+s.endLine),'']),
    '## 模块导航','', '| 模块 | 文件 | 符号 | 高连接度符号 | 位置 |','| --- | ---: | ---: | --- | --- |',
    ...modules.map(m=>'| '+[m.name,String(m.files),String(m.symbols),m.entry.name,m.entry.relativePath+':'+m.entry.startLine].map(plain).join(' | ')+' |'),
    '', '机器查询使用同目录的 graph.json。调用边由调用方向被调用方排列。引用相对于项目根目录。','',
  ].join('\n')
  const graph = JSON.stringify({schema:1,name,projectId,generation,modules,topics:index.topics,
    symbols:Array.from(index.symbols.values()),
    calls:Array.from(index.calls,([uid,links]) => [uid,Array.from(links.outgoing)]).filter(([,targets])=>targets!.length)})
  const digest = createHash('sha256').update(graph).digest('hex')
  const pointer = JSON.stringify({schema:1,projectId,generation,name,sha256:digest},null,2)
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
