import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, writeFile, mkdir, readdir, readFile, realpath, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'
import {Socket} from 'node:net'
import {createWorkbench} from '../src/host/workbench.ts'

test('offline JS and TSX syntax runtime, unchanged source reuse, damaged graph recovery',async t=>{
  const base=await realpath(tmpdir())
  const dir=await mkdtemp(join(base,'zx-structure-'))
  const project=join(dir,'demo'), storage=join(dir,'knowledge')
  let service
  t.after(async()=>{
    await service?.close()
    assert.equal(dirname(await realpath(dir)),base)
    await rm(dir,{recursive:true,force:true})
  })
  const network=t.mock.method(Socket.prototype,'connect',()=>{throw Error('Network denied')})
  const fetch=t.mock.method(globalThis,'fetch',()=>{throw Error('Remote loading denied')})
  await mkdir(join(project,'src'),{recursive:true})
  await writeFile(join(project,'src/api.js'),'export function readOrder(){return 1}\n')
  await writeFile(join(project,'src/view.tsx'),"import {readOrder} from './api.js'\nexport function Receipt(){return <p>{readOrder()}</p>}\n")
  service=createWorkbench(project,storage)
  const first=await service.dispatch({action:'project'})
  assert.equal(first.engine.files,2)
  assert.equal(first.cached,false)
  assert.ok(first.engine.matched>=1)
  const check=async()=>assert.equal((await service.dispatch({
    action:'impact',generation:first.generation,uid:'src/api.js#readOrder'
  })).callers[0].symbol.name,'Receipt')
  await check()
  await service.close()
  service=createWorkbench(project,storage)
  assert.equal((await service.dispatch({action:'project'})).cached,true)
  await check()
  const graph=join(first.knowledgeDir,'snapshots',first.generation,'graph.json')
  await writeFile(graph,'{"invalid":true}')
  assert.equal((await service.dispatch({action:'refresh'})).cached,false)
  assert.equal(JSON.parse(await readFile(graph,'utf8')).generation,first.generation)
  await check()
  assert.ok(!(await readdir(first.knowledgeDir)).some(name=>name.startsWith('.structure-')))
  assert.equal(network.mock.callCount(),0)
  assert.equal(fetch.mock.callCount(),0)
})
