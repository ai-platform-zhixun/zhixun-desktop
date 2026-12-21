import test from 'node:test'
import assert from 'node:assert/strict'
import {validate, materials, initial} from '../src/domain.ts'
const tables=['customers','customer_profiles'].map(name=>({name,title:name,columns:[{name:'id',type:'int',pk:true,kind:'identifier'}],links:[]}))
test('coverage and invented evidence',()=>{
  const single={name:'客户',definition:'购买者',tables:['customers'],roles:[]}
  assert.throws(()=>validate([single],tables))
  assert.throws(()=>validate([{...single,tables:['customers','missing']}],tables))
  assert.throws(()=>validate([{...single,tables:['customers','customer_profiles'],roles:[{label:'买方',target:'customers',field:'customers.fake'}]}],tables))
  assert.equal(validate([{...single,tables:tables.map(t=>t.name)}],tables).length,1)
})
test('no rows, passwords or comments in model input',()=>{
  const input=materials(tables.map(t=>({...t,title:'secret',password:'secret',rows:['secret']})))
  assert.ok(!JSON.stringify(input).includes('secret'))
  assert.equal(initial(tables).length,2)
})
test('merged tables cannot reappear or reference another object’s source column',()=>{
  const source=[...tables,{...tables[0],name:'orders'}]
  const merged={name:'客户',tables:['customers','customer_profiles'],definition:'',roles:[]}
  const order={name:'订单',tables:['orders'],definition:'',roles:[]}
  const duplicate={...merged,tables:['customers']}
  const reverse={...merged,roles:[{label:'下单',field:'orders.id',target:'orders'}]}
  assert.throws(()=>validate([duplicate,merged,order],source),/重复/)
  assert.throws(()=>validate([reverse,order],source),/来源/)
  assert.equal(validate([merged,order],source).length,2)
})
