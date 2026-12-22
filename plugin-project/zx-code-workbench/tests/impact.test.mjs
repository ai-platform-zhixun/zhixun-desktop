import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, mkdir, writeFile, readdir, rm, realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { createWorkbench } from '../src/host/workbench.ts'

test('installed engine, all callers independent of canvas depth, cycle, unresolved dispatch and knowledge', async t => {
  const base = await realpath(tmpdir())
  const dir = await mkdtemp(join(base,'zx-impact-'))
  const project = join(dir,'project')
  const service = createWorkbench(project,join(dir,'notes'))
  t.after(async () => {
    service.close()
    assert.equal(dirname(await realpath(dir)),base)
    await rm(dir,{recursive:true,force:true})
  })
  await mkdir(join(project,'src'),{recursive:true})
  await writeFile(join(project,'src/core.ts'),[
    'export function save() { return 1 }',
    'function edit() { save(); openView() }',
    'function openView() { edit() }',
    'function launch() { openView() }',
    'function route() { launch() }',
    'function unknown(plugin: any) { plugin.save() }',
  ].join('\n'))
  const info = await service.dispatch({action:'project'})
  assert.equal(info.engine.name,'CodeGraph')
  assert.equal(info.engine.files,1)
  assert.ok(info.engine.calls >= 4)
  const uid='src/core.ts#save'
  const req={uid,generation:info.generation}
  const detail=await service.dispatch({...req,action:'inspect',depth:1,direction:'downstream'})
  assert.equal(detail.graph.edges.length,0)
  assert.ok(detail.background.nodes.length > 1)
  const impact=await service.dispatch({...req,action:'impact'})
  assert.deepEqual(impact.callers.map(x=>[x.symbol.name,x.depth]),[['edit',1],['openView',2],['launch',3],['route',4]])
  assert.equal(impact.callers[3].next,'src/core.ts#launch')
  assert.equal(impact.review[0].line,6)
  assert.ok(!impact.callers.some(x=>x.symbol.name==='unknown'))
  assert.deepEqual(await readdir(project),['src'])
  await assert.rejects(service.dispatch({...req,action:'impact',generation:'invalid'}),{status:409})
})
