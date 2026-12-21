import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, realpath, rm } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { createWorkbench } from '../src/host/workbench.ts'

test('reserved adapters can only return scoped suggestions, never graph mutations', async () => {
  const { engines, reviewSuggestion } = await import('../src/host/engines.ts')
  assert.deepEqual(engines.list().map(x => [x.id,x.state]), [
    ['codegraph','active'], ['gitnexus','reserved'], ['codewiki','reserved'],
  ])
  assert.throws(() => engines.require('gitnexus'), /未接入/)
  assert.throws(() => engines.require('codewiki'), /未接入/)
  const scope = { projectId:'a', generation:'1', symbols:new Set(['foo','bar']) }
  for (const [id,kind] of [['gitnexus','path'], ['codewiki','wiki']]) {
    const result = { projectId:'a', generation:'1', refs:['foo','bar'], text:'检查依赖', kind, calls:[1] }
    const mock = { id, version:'test', suggest:async () => result }
    const item = await reviewSuggestion(mock,scope)
    assert.equal(item.state,'review')
    assert.equal(item.engine,id)
    assert.ok(!('calls' in item))
    for (const patch of [{generation:'2'}, {projectId:'b'}, {refs:['unknown']}, {refs:[]}, {kind:'structure'}]) {
      await assert.rejects(reviewSuggestion({...mock,suggest:async()=>({...result,...patch})},scope))
    }
  }
})

test('building, verification and switching are distinct, preserve previous index and reject stale code', async t => {
  const base=await realpath(tmpdir())
  const dir=await mkdtemp(join(base,'zx-candidate-'))
  const root=join(dir,'demo'), storage=join(dir,'data'), file=join(root,'src','main.ts')
  let service=createWorkbench(root,storage)
  t.after(async()=>{
    await service.close()
    assert.equal(dirname(await realpath(dir)),base)
    await rm(dir,{recursive:true,force:true})
  })
  await mkdir(dirname(file),{recursive:true})
  const change=n=>writeFile(file,'export function total(){return '+n+'}\nexport function order(){return total()}\n')
  await change(1)
  const run=(action,id)=>service.dispatch({action,candidateId:id})
  assert.equal((await run('status')).project,undefined)
  await assert.rejects(service.dispatch({action:'search',question:'total'}))
  const cancelled=new AbortController()
  cancelled.abort()
  await assert.rejects(service.dispatch({action:'prepare'},cancelled.signal),{name:'AbortError'})
  const starting=run('prepare')
  await assert.rejects(run('prepare'),/正在处理/)
  const first=(await starting).candidate
  await assert.rejects(run('verify','foreign-id'),/失效/)
  assert.equal(first.tasks.length,7)
  assert.equal(first.verified,false)
  await assert.rejects(run('activate',first.id),/验证/)
  assert.equal((await run('verify',first.id)).candidate.verified,true)
  assert.equal((await run('status')).project,undefined)
  const previous=(await run('activate',first.id)).project
  await assert.rejects(run('activate',first.id),/失效/)
  const pointer=join(previous.knowledgeDir,'current.json')
  assert.equal(previous.engine.id,'codegraph')
  const handoff=()=>service.dispatch({action:'handoff',generation:previous.generation,uid:'src/main.ts#total'})
  assert.equal((await handoff()).direct,1)
  await change(2)
  await assert.rejects(handoff(),/源码已变化/)
  const second=(await run('prepare')).candidate
  assert.equal((await run('verify',second.id)).candidate.verified,true)
  assert.equal((await service.dispatch({action:'search',question:'total'})).generation,previous.generation)
  await change(3)
  await assert.rejects(run('activate',second.id),/源码/)
  assert.equal(JSON.parse(await readFile(pointer,'utf8')).generation,previous.generation)
  assert.equal((await run('status')).stale,true)
  const next=(await run('prepare')).candidate
  await run('verify',next.id)
  const current=(await run('activate',next.id)).project
  assert.notEqual(current.generation,previous.generation)
  await service.close()
  service=createWorkbench(root,storage)
  assert.equal((await run('status')).project.cached,true)
  await service.close()
  const meta=JSON.parse(await readFile(pointer,'utf8'))
  await writeFile(pointer,JSON.stringify({...meta,pipeline:'obsolete'}))
  service=createWorkbench(root,storage)
  assert.equal((await run('status')).project,undefined)
})
