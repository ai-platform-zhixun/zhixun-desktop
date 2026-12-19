import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { dirname, join, sep } from 'node:path'
import { WorkbenchError } from './errors.ts'

type Definition = {id:string; name:string; filePath:string; startLine:number; endLine:number; kind:string}
interface SDK {
  indexAll(): Promise<{success:boolean; filesErrored:number}>
  getFiles(): {path:string}[]
  getNodesInFiles(paths:string[]): Definition[]
  getOutgoingEdgesFrom(ids:string[], kinds:string[]): {source:string; target:string; kind:string; line:number}[]
  close():void
}
export interface Relation { from:Definition; to:Definition; line:number }
const filename = import.meta.url.endsWith('.ts') ? '../../dist/structure/index.js' : './structure/index.js'

/** Stage only the already authorized in-memory snapshot. The SDK never sees the source root. */
export async function structure(sources: Map<string,string>, storage:string) {
  const entry = new URL(filename,import.meta.url)
  const require = createRequire(import.meta.url)
  const root = await mkdtemp(join(storage,'.structure-'))
  try {
    if (await realpath(root)!==root || dirname(root)!==storage) throw Error('Invalid temporary directory')
    const {CodeGraph} = require(fileURLToPath(entry)) as {CodeGraph:{init(path:string):Promise<SDK>}}
    const folders = new Set<string>()
    for(const [file,code] of sources){
      const name=file.slice(6)
      const path=join(root,name)
      if(!file.startsWith('/repo/') || /[\\:]/.test(name) || !path.startsWith(root+sep) || name.split('/').includes('..')) throw Error('Invalid input')
      const folder=dirname(path)
      if(!folders.has(folder)){
        await mkdir(folder,{recursive:true,mode:0o700})
        if(await realpath(folder)!==folder) throw Error('Unexpected folder')
        folders.add(folder)
      }
      await writeFile(path,code,{flag:'wx',mode:0o600})
    }
    const sdk=await CodeGraph.init(root)
    try {
      const result=await sdk.indexAll()
      const paths=sdk.getFiles().map(f=>f.path)
      if(!result.success || result.filesErrored || !paths.length || paths.some(p=>!sources.has('/repo/'+p))) throw Error('Incomplete index')
      const entries=sdk.getNodesInFiles(paths)
      const byId=new Map(entries.map(n=>[n.id,n]))
      const calls:Relation[]=[]
      for(let i=0;i<entries.length;i+=400) {
        for(const edge of sdk.getOutgoingEdgesFrom(entries.slice(i,i+400).map(n=>n.id),['calls'])){
          const from=byId.get(edge.source),to=byId.get(edge.target)
          if(from && to && edge.kind==='calls') calls.push({from,to,line:edge.line})
        }
      }
      return {files:paths.length,nodes:entries.length,calls}
    } finally { sdk.close() }
  } catch (error) {
    if(import.meta.url.endsWith('.ts')) console.error(error instanceof Error ? error.message.slice(0,300) : 'Index error')
    throw new WorkbenchError(503,'本地结构引擎建库失败，请检查插件完整性和知识目录权限。已保留原索引。')
  } finally {
    if(await realpath(root)===root && dirname(root)===storage) await rm(root,{recursive:true,force:true,maxRetries:4})
  }
}
