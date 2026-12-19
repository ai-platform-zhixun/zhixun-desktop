/** Synthetic acceptance only. Keep model-generated inferences out of the trusted call index. */
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp, mkdir, realpath, rm, writeFile, readFile} from 'node:fs/promises'
import {join,dirname,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {createWorkbench} from '../../src/host/workbench.ts'

const lab=await realpath(resolve(import.meta.dirname,'../../../../../../AI_Project_Dev/RepoWiki-research/runtimes/codewiki-2'))
const output=execFileSync(join(lab,'.venv/Scripts/python.exe'),['-I','-X','utf8',join(import.meta.dirname,'codewiki.py'),'--bridge'],
  {cwd:lab,windowsHide:true,encoding:'utf8',timeout:60000})
const sample=JSON.parse(output.trim().split(/\r?\n/).at(-1))
const dir=await mkdtemp(join(lab,'binding-'))
const project=join(dir,'project')
const service=createWorkbench(project,join(dir,'knowledge'))
try{
  await mkdir(join(project,'src'),{recursive:true})
  for(const name of ['approval.ts','policy.ts']){
    await writeFile(join(project,'src',name),sample.files[name],{flag:'wx'})
  }
  const info=await service.dispatch({action:'project'})
  const meta=JSON.parse(await readFile(join(info.knowledgeDir,'current.json'),'utf8'))
  const bytes=await readFile(join(info.knowledgeDir,'snapshots',info.generation,'graph.json'))
  assert.equal(createHash('sha256').update(bytes).digest('hex'),meta.sha256)
  const graph=JSON.parse(bytes)
  const calls=new Map(graph.calls)
  const binding=new Map()
  for(const [key,name,line] of sample.nodes){
    const matches=graph.symbols.filter(n=>n.relativePath==='src/'+key.split('::')[0]&&n.startLine===line&&n.name===name)
    assert.equal(matches.length,1)
    binding.set(key,matches[0].uid)
  }
  assert.equal(binding.size,4)
  const supported=[],review=[]
  for(const [from,targets] of Object.entries(sample.graph))for(const to of targets){
    const list=calls.get(binding.get(from))??[]
    const category=list.includes(binding.get(to))?supported:review
    category.push([from,to])
  }
  assert.equal(supported.length,2)
  assert.deepEqual(review,[['approval.ts::indirect','policy.ts::rollback']])
  const affected=new Set(sample.changed)
  for(const key of sample.order)if(sample.graph[key].some(dep=>affected.has(dep)&&
      calls.get(binding.get(key))?.includes(binding.get(dep))))affected.add(key)
  assert.deepEqual([...affected],['policy.ts::valid','policy.ts::rollback','approval.ts::approve'])
  const suggestion={projectId:meta.projectId,generation:meta.generation,sourceHash:graph.sourceHash,
    wikiVersion:sample.version,review,refreshPages:[...affected].map(key=>binding.get(key))}
  const draft=join(info.knowledgeDir,'drafts',info.generation)
  await mkdir(draft,{recursive:true})
  await writeFile(join(draft,'review.json'),JSON.stringify(suggestion),{flag:'wx'})
  assert.deepEqual(JSON.parse(await readFile(join(draft,'review.json'))),suggestion)
  assert.equal((await service.dispatch({action:'project'})).notes.length,0)
  console.log('PASS',JSON.stringify({bound:binding.size,matched:supported.length,review,refresh:suggestion.refreshPages}))
} finally{
  await service.close()
  assert.equal(dirname(await realpath(dir)),lab)
  await rm(dir,{recursive:true,force:true})
}
