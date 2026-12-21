// Offline model double. Standard input is supplied only by the disposable database fixture.
import {readFile, mkdtemp, rm} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {createService} from '../dist/index.js'
import {sampleModel} from '../src/assistant.ts'
const dir=await mkdtemp(join(import.meta.dirname,'../.work/scope-'))
let body=''
for await(const chunk of process.stdin)body+=chunk
const db=JSON.parse(body)
const modelInputs=[]
const goal='按客户核对订单金额'
let mode='invalid'
const model={id:'offline',async generate(system,input){
  const request=JSON.parse(input)
  modelInputs.push(request)
  if(request.names)return JSON.stringify({
    core:[{table:'orders',reason:'订单金额'},{table:'customers',reason:'客户'}],
    extra:[{table:mode==='invalid'?'payments':'order_lines',reason:'明细'}],question:'是否查看明细？'
  })
  if(mode==='ask')return JSON.stringify({question:'客户归属？',options:[
    {rule:'按购买方归属',field:'orders.buyer_code'},{rule:'按收货方归属',field:'orders.receiver_code'}
  ]})
  return JSON.stringify(request.tables.map(t=>({tables:[t.name],name:t.name,definition:'已按归属口径建模',roles:[]})))
}}
try{
  let service=createService(dir,()=>model)
  async function call(action,revision,args={},expected=200){
    const response=await service(new Request('http://localhost/',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({action,revision,...args})}))
    const result=await response.json()
    assert.ok(!JSON.stringify(result).includes(db.password))
    assert.equal(response.status,expected,result.error)
    return result
  }
  const {names,id}=await call('discover',0,db)
  assert.deepEqual(names,['customers','order_lines','orders'])
  const advise={id,names,goal,model:model.id}
  assert.equal(modelInputs.length,0)
  await call('advise',0,{...advise,names:[...names,'other']},409)
  model.id=sampleModel
  await call('advise',0,{...advise,model:model.id},409)
  assert.equal(modelInputs.length,0)
  model.id='offline'
  await call('advise',0,{...advise,...db},409)
  assert.deepEqual(modelInputs[0],{names,goal})
  mode='valid'
  const {planId}=await call('advise',0,advise)
  assert.equal((await call('load',0)).project,undefined)
  await call('scan',0,{...db,goal,planId,directoryId:id,include:false,tables:['customers','orders']})
  const project=(await call('load',1)).project
  assert.equal(project.scope.answer,'否')
  assert.deepEqual(project.tables.map(t=>t.name).sort(),['customers','orders'])
  assert.deepEqual(Object.keys(project.scope).sort(),['answer','goal','question'])
  mode='ask'
  const query=await call('ask',1,{model:model.id})
  await call('resolve',1,{id:query.id,index:99},409)
  await call('resolve',1,{id:query.id,index:0})
  await call('resolve',1,{id:query.id,index:1},409)
  service=createService(dir,()=>model)
  mode='infer'
  await call('infer',2,{model:model.id})
  const input=modelInputs.at(-1)
  assert.equal(input.context.rules[0].field,'orders.buyer_code')
  assert.equal(input.context.goal,goal)
  assert.equal(input.context.answer,'否')
  assert.ok(!JSON.stringify(modelInputs).includes(db.password))
  const saved=await readFile(join(dir,'draft.json'),'utf8')
  assert.ok(!saved.includes(db.password))
  assert.ok(!saved.includes('reader'))
  await call('forget',2,{index:0})
  assert.equal((await call('load',3)).project.rules.length,0)
  console.log('PASS local PG, bounded plan, assistant feedback, reload, stale writes, no credentials')
}finally{
  await rm(dir,{recursive:true,force:true})
}
