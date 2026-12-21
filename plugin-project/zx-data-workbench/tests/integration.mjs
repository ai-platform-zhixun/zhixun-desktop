import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {createService} from '../dist/index.js'

const dir=await mkdtemp(join(import.meta.dirname,'../.work/integration-'))
const key=process.env.MIMO_API_KEY
const live=process.argv.includes('--live')
const describe=process.argv.includes('--pg')
const tables=['customers','customer_profiles','orders','order_lines','payments','allocations']
const gateway={id:'synthetic',async generate(system,input,signal){
  const metadata=JSON.parse(input)
  assert.deepEqual(metadata.map(t=>t.name).sort(),tables.slice().sort())
  if(!live)return JSON.stringify(metadata.map(t=>({tables:[t.name],name:t.name,definition:'待核',roles:[]})))
  // Only the local synthetic fixture is authorized for external inference.
  const allowed=await readFile(new URL('../worker/sample.sql',import.meta.url),'utf8')
  for(const t of metadata){
    assert.ok(t.columns.every(c=>allowed.includes(c.name)&&['TEXT','INTEGER','INT'].includes(c.type)))
    for(const link of t.links)assert.ok(tables.includes(link.target)&&[...link.left,...link.right].every(c=>allowed.includes(c)))
  }
  const r=await fetch('https://token-plan-cn.xiaomimimo.com/v1/chat/completions',{method:'POST',signal,
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify({model:'mimo-v2.6-flash',messages:[{role:'system',content:system},{role:'user',content:input}],thinking:{type:'disabled'}})})
  assert.equal(r.status,200)
  return (await r.json()).choices[0].message.content
}}
try{
  let service=createService(dir,()=>gateway)
  async function call(body,status=200){
    const r=await service(new Request('http://localhost/',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}))
    const data=await r.json()
    assert.equal(r.status,status,data.error)
    return data
  }
  const db=describe?{action:'scan',database:'postgres',schema:'public',tables,port:56192,user:'ontology_ro',password:process.env.ZX_ONTO_TEST_PASSWORD}:{action:'sample'}
  const {project}=await call({...db,revision:0})
  assert.equal(project.tables.length,6)
  assert.equal(project.tables.flatMap(t=>t.columns).length,24)
  assert.equal(project.tables.flatMap(t=>t.links).length,4)
  if(describe){
    await call({...db,revision:1,tables:['missing_table']},409)
    assert.ok(!(await readFile(join(dir,'draft.json'),'utf8')).includes(db.password))
  }
  const original=await readFile(join(dir,'draft.json'),'utf8')
  const duplicate=project.concepts.map((concept,i)=>i?concept:project.concepts[1])
  service=createService(dir,()=>({id:'invalid',async generate(){return JSON.stringify(duplicate)}}))
  const rejected=await call({action:'infer',revision:1,model:'invalid'},409)
  assert.match(rejected.error,/重复.*保留原稿.*重试/)
  assert.equal(await readFile(join(dir,'draft.json'),'utf8'),original)
  assert.deepEqual((await call({action:'load'})).project,project)
  service=createService(dir,()=>gateway)
  const {concepts}=await call({action:'infer',revision:1,model:'synthetic'})
  assert.equal(await readFile(join(dir,'draft.json'),'utf8'),original)
  console.log('model groups',concepts.map(c=>c.tables.join('+')))
  const orders=concepts.find(c=>c.tables.includes('orders'))
  orders.name='订单'
  orders.roles=[{label:'购买方',field:'orders.buyer_code',target:'customers'},{label:'收货方',field:'orders.receiver_code',target:'customers'}]
  await call({action:'save',revision:1,concepts,key:'code'})
  await call({action:'save',revision:1,concepts,key:'id'},409)
  service=createService(dir,()=>gateway)
  const restored=(await call({action:'load'})).project
  assert.equal(restored.concepts.find(c=>c.name==='订单').roles[1].field,'orders.receiver_code')
  if(!describe)assert.ok((await call({action:'verify',revision:2})).passed)
  const snapshot={tables:[{id:'20202020-1010-4040-8080-505050505050',name:'items',columns:[{name:'id',dataType:'INT'}]}]}
  await call({action:'catalog',data:{tables:[{}]},revision:2},409)
  const imported=await call({action:'catalog',data:snapshot,revision:2})
  assert.equal(imported.project.tables[0].name,'items')
  console.log('PASS',db.action,live?'real model':'stub', 'revision guard, evidence edits, reload, OpenMetadata')
}finally{await rm(dir,{recursive:true,force:true})}
