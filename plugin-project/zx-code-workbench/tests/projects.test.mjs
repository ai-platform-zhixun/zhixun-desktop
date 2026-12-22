import test from 'node:test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile, stat } from 'node:fs/promises'
import { ensureLocalDir } from '../src/host/knowledge.ts'
import { execFileSync } from 'node:child_process'
import { apply } from '../src/index.ts'

async function fixture(t) {
  const base = await realpath(tmpdir())
  const dir = await mkdtemp(join(base, 'zx-knowledge-'))
  const storageDir = join(dir, 'knowledge')
  const roots = ['one', 'two'].map(name => join(dir, name))
  let dispose, handler
  t.after(async () => {
    await dispose?.()
    assert.equal(await realpath(dir), dir)
    assert.equal(dir.startsWith(join(base,'zx-knowledge-')),true)
    await rm(dir, {recursive:true,force:true})
  })
  for (const root of roots) {
    await mkdir(join(root,'src'),{recursive:true})
    await mkdir(join(root,'packages/protocol/src'),{recursive:true})
    await writeFile(join(root,'packages/protocol/src/index.ts'), 'export const version = 1')
    await writeFile(join(root,'src/server.ts'), 'export function verifyToken(){ return "private source" }\nexport function openView(){return verifyToken()}')
  }
  apply({
    get: () => ({fetch:{register(route){handler=route.fetch;return async()=>{}}}}),
    logger:{warn(){}}, effect(setup){dispose=setup()},
  }, { projects:roots, storageDir })
  async function call(action, projectId, extra={}, expected=200) {
    const response=await handler(new Request('http://localhost/',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,projectId,...extra})}))
    const body=await response.json()
    assert.equal(response.status,expected,JSON.stringify(body).slice(0,250))
    return body
  }
  return {call,dir,roots,storageDir}
}

test('approved list, answer, isolated notes, same sources cannot share generation, offline CLI', async t => {
  const {call,roots,storageDir}=await fixture(t)
  const {projects}=await call('projects')
  assert.deepEqual(projects.map(p=>p.name),['one','two'])
  assert(!JSON.stringify(projects).includes('knowledge-'))
  const [one,two]=projects.map(p=>p.id)
  await call('project',roots[0],{},403)
  await call('project',undefined,{},403)
  const first=await call('project',one)
  const second=await call('project',two)
  assert.notEqual(first.generation,second.generation)
  assert.notEqual(first.knowledgeDir,second.knowledgeDir)
  assert(first.modules.some(m=>m.entry.uid))
  const found=await call('search',one,{question:'谁调用 verifyToken？'})
  assert.match(found.answer,/openView/)
  const uid=found.candidates[0].uid
  assert.equal(found.candidates[0].name,'verifyToken')
  const saved={uid,generation:first.generation,title:'检查',text:'private note'}
  await call('save',two,saved,409)
  await call('save',one,saved)
  assert.equal((await call('project',two)).notes.length,0)
  assert.match((await call('search',one,{question:'zzzzNotAnywhere987'})).answer,/未找到|没有/)
  const dir=join(storageDir,one)
  assert.match(await readFile(join(dir,'README.md'),'utf8'),/one/)
  assert.match(await readFile(join(storageDir,'README.md'),'utf8'),/one/)
  const manifest=JSON.parse(await readFile(join(dir,'current.json'),'utf8'))
  const generated=join(dir,'snapshots',manifest.generation)
  const human=await readFile(join(generated,'README.md'),'utf8')
  assert.match(human,/one/)
  const graph=await readFile(join(generated,'graph.json'),'utf8')
  assert(!graph.includes('private source')&&!graph.includes('private note'))
  const result=JSON.parse(execFileSync(process.execPath,['scripts/query.mjs',dir,'verifyToken'],{encoding:'utf8'}))
  assert.equal(result.generation,first.generation)
  assert.equal(result.results[0].callers[0].name,'openView')
  await writeFile(join(dir,'manual.md'),'keep')
  await writeFile(join(roots[0],'src/server.ts'),'export function moved(){return 1}')
  const next=await call('refresh',one)
  assert.notEqual(next.generation,first.generation)
  assert.equal(next.notes[0].text,'private note')
  await call('save',one,saved,409)
  assert.equal(await readFile(join(dir,'manual.md'),'utf8'),'keep')
})

test('reject linked output directory even if destination is writable', async t=>{
  const {call,roots,storageDir}=await fixture(t)
  const {projects:[project]}=await call('projects')
  await mkdir(storageDir)
  await symlink(roots[0],join(storageDir,project.id),'junction')
  await call('project',project.id,{},503)
  await assert.rejects(readFile(join(roots[0],'current.json')),{code:'ENOENT'})
})

test('a redirected ancestor never creates directories inside the source', async t=>{
  const {roots,storageDir}=await fixture(t)
  await symlink(roots[0],storageDir,'junction')
  await assert.rejects(ensureLocalDir(join(storageDir,'absent','another')),{status:503})
  await assert.rejects(stat(join(roots[0],'absent')),{code:'ENOENT'})
})

test('an invalid note is preserved without blocking valid records or graph access', async t=>{
  const {call,storageDir}=await fixture(t)
  const {projects:[{id}]}=await call('projects')
  const view=await call('project',id)
  const dir=join(storageDir,id)
  const bad=join(dir,'31200344-23cf-433f-bae3-273f98a75f77.json')
  await writeFile(bad,'{invalid')
  const result=await call('project',id)
  assert.equal(result.generation,view.generation)
  assert.deepEqual(result.notes,[])
  assert.equal(result.unreadableNotes,1)
  assert.equal(await readFile(bad,'utf8'),'{invalid')
})

test('publication failure keeps the previous working index and leaves user files untouched', async t=>{
  const {call,roots,storageDir}=await fixture(t)
  const {projects:[{id}]}=await call('projects')
  const view=await call('project',id)
  const marker=join(storageDir,id,'current.json')
  await writeFile(marker,'{"ownedBy":"user"}')
  await writeFile(join(roots[0],'src/server.ts'),'export function other(){return 1}')
  await call('refresh',id,{},503)
  const result=await call('search',id,{question:'verifyToken'})
  assert.equal(result.generation,view.generation)
  assert.equal(result.candidates[0].name,'verifyToken')
  assert.equal(await readFile(marker,'utf8'),'{"ownedBy":"user"}')
})

test('scope is applied before the candidate limit and cannot leak unrelated results', async t=>{
  const {roots,call}=await fixture(t)
  for(let i=0;i<14;i++) await writeFile(join(roots[0],'src',i+'.ts'),'export function read(){}')
  await writeFile(join(roots[0],'packages/protocol/src/index.ts'),'export function read(){}')
  const {projects:[{id}]}=await call('projects')
  await call('search',id,{question:'read'},409)
  await call('project',id)
  const response=await call('search',id,{question:'read',module:'packages/protocol'})
  assert.equal(response.candidates[0].name,'read')
  assert.deepEqual([...new Set(response.candidates.map(c=>c.relativePath))],['packages/protocol/src/index.ts'])
  await call('search',id,{question:'read',module:'../'},400)
})

test('no supported source files reports the actionable reason to the host',async t=>{
  const {roots,call}=await fixture(t)
  for(const file of ['src/server.ts','packages/protocol/src/index.ts']) await rm(join(roots[0],file))
  const {projects:[{id}]}=await call('projects')
  const response=await call('project',id,{},422)
  assert.match(response.error,/未找到可索引/)
})

test('explorer returns indexed paths and bounded symbol hits for the active generation', async t=>{
  const {call}=await fixture(t)
  const {projects:[{id}]}=await call('projects')
  const {generation}=await call('project',id)
  const info=await call('explore',id,{generation,term:'verifyToken'})
  assert.ok((await call('explore',id,{generation})).files.includes('src/server.ts'))
  assert.equal(info.matches[0].name,'verifyToken')
  assert.ok(!JSON.stringify(info).includes('private source'))
  await call('explore',id,{generation:'obsolete'},409)
  await call('explore',id,{generation,term:123},400)
  const {projects}=await call('projects')
  assert.equal(projects[0].metrics.files,2)
  assert.equal(projects[1].metrics,undefined)
})

test('only a host workspace ID can select a new repository and withdrawal takes effect',async t=>{
  const {projectCatalog}=await import('../src/host/projects.ts')
  const {roots,storageDir}=await fixture(t)
  let allowed=true
  const service=projectCatalog([],storageDir,undefined,id=>allowed&&id==='host-id'?roots[0]:undefined)
  t.after(()=>service.close())
  const send=body=>service.dispatch(body,new AbortController().signal)
  assert.deepEqual((await send({action:'projects'})).projects,[])
  await assert.rejects(send({action:'connect',workspaceId:roots[0]}),{status:403})
  const {id}=await send({action:'connect',workspaceId:'host-id'})
  assert.equal((await send({action:'projects'})).projects[0].id,id)
  allowed=false
  await assert.rejects(send({action:'status',projectId:id}),{status:403})
})
