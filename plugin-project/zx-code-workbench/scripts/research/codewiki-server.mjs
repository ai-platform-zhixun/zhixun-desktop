/** Compare the approved server snapshot offline. Emit counts only. */
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFile,realpath,mkdtemp,mkdir,rm,writeFile} from 'node:fs/promises'
import {dirname,join,resolve,sep} from 'node:path'
import assert from 'node:assert/strict'
import {indexServer} from '../../src/host/project-index.ts'

const workspace=resolve(import.meta.dirname,'../../../../..')
const repo=await realpath(join(workspace,'zhixun-server'))
const dev=resolve(workspace,'../AI_Project_Dev')
const base=await realpath(join(dev,'RepoWiki-research/runtimes/codewiki-2'))
const hash=s=>createHash('sha256').update(s).digest('hex')
const storage=join(dev,'knowledge',hash(repo))
const pointer=JSON.parse(await readFile(join(storage,'current.json')))
assert.equal(pointer.projectId,hash(repo))
assert.match(pointer.generation,/^[0-9a-f]{64}$/)
const path=join(storage,'snapshots',pointer.generation,'graph.json')
assert.equal(await realpath(path),path)
const raw=await readFile(path)
assert.equal(hash(raw),pointer.sha256)
const snapshot=JSON.parse(raw)
const stage=await mkdtemp(join(base,'pilot-'))
try{
  const idx=await indexServer(repo)
  try{
    assert.equal(idx.generation,snapshot.sourceHash,'Refresh the project knowledge first')
    for(const [name,lines] of idx.lines){
      const file=join(stage,name)
      assert(file.startsWith(stage+sep))
      await mkdir(dirname(file),{recursive:true})
      await writeFile(file,lines.join('\n'),{flag:'wx'})
    }
  }finally{idx.search.close()}
  const output=execFileSync(join(base,'.venv/Scripts/python.exe'),['-I','-X','utf8',
    join(import.meta.dirname,'codewiki.py'),'--server',stage],{cwd:base,windowsHide:true,timeout:90000,encoding:'utf8',maxBuffer:8388608})
  const wiki=JSON.parse(output.trim().split(/\r?\n/).at(-1))
  const links=new Map(snapshot.calls)
  const mapped=new Map()
  for(const [key,name,line] of wiki.nodes){
    const path=key.split('::')[0].replaceAll('\\','/')
    const matches=snapshot.symbols.filter(s=>s.relativePath===path&&s.startLine===line&&s.name===name)
    if(matches.length===1)mapped.set(key,matches[0].uid)
  }
  let edges=0,both=0,confirmed=0
  for(const [from,targets] of Object.entries(wiki.graph))for(const to of targets){
    edges++
    if(!mapped.has(from)||!mapped.has(to))continue
    both++
    if(links.get(mapped.get(from))?.includes(mapped.get(to)))confirmed++
  }
  console.log({generation:pointer.generation.slice(0,10),files:idx.files,modules:wiki.modules,nodes:wiki.nodes.length,
    bound:mapped.size,edges,both,confirmed})
  assert(mapped.size>0&&confirmed>0)
}finally{
  assert.equal(dirname(await realpath(stage)),base)
  await rm(stage,{recursive:true,force:true,maxRetries:3})
}
