import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, mkdirSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {apply,name} from '../src/index.ts'

test('H039 binds POST to the active profile and cancels on switch and disposal', async t=>{
  const dir=mkdtempSync(join(tmpdir(),'zx-identity-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const profile={}
  let route,dispose,stopped=false
  const connection={fetch:{register(value){route=value;return async()=>{stopped=true}}}}
  apply({get:key=>({profileContext:profile,connection})[key],effect:setup=>{dispose=setup()}})
  const load=()=>route.fetch(new Request('http://localhost'+route.path,{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'load'}),
  }))
  assert.deepEqual(route.methods,['POST'])
  assert.equal(route.path,'/api/zx-data-workbench/v1')
  assert.equal((await load()).status,403)
  profile.dir='relative'
  assert.equal((await load()).status,403)
  for(const revision of [1,2]){
    profile.dir=join(dir,String(revision))
    const data=join(profile.dir,name)
    mkdirSync(data,{recursive:true})
    writeFileSync(join(data,'draft.json'),JSON.stringify({revision}))
    const response=await load()
    assert.equal(response.headers.get('cache-control'),'no-store')
    assert.equal((await response.json()).project.revision,revision)
  }
  const previous=load()
  profile.dir=undefined
  assert.equal((await load()).status,403)
  assert.notEqual((await previous).status,200)
  profile.dir=join(dir,'1')
  const pending=load()
  await dispose()
  assert.equal(stopped,true)
  assert.notEqual((await pending).status,200)
  assert.equal((await load()).status,403)
})
