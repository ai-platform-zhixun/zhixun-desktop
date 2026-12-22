import test from 'node:test'
import assert from 'node:assert/strict'
import {parsePlan, parseQuestion, selectedNames, contextFor} from '../src/assistant.ts'
const names=['orders','payments','customers']
const plan={core:[{table:'orders',reason:'订单金额'}],extra:[{table:'payments',reason:'实收金额'}],question:'需要核对到账吗？'}
test('selection never invents or duplicates a table',()=>{
  const result=parsePlan(JSON.stringify(plan),names)
  assert.deepEqual(selectedNames(result,true),['orders','payments'])
  assert.deepEqual(selectedNames(result,false),['orders'])
  assert.throws(()=>parsePlan(JSON.stringify(plan),['orders']))
  assert.throws(()=>parsePlan(JSON.stringify({...plan,extra:plan.core}),names))
  assert.throws(()=>parsePlan('not JSON',names))
})
test('follow-up questions must cite valid columns and exclude manual notes',()=>{
  const tables=[{name:'orders',columns:[{name:'buyer'},{name:'receiver'}]}]
  const question={question:'订单归属哪个角色？',options:[{field:'orders.buyer',rule:'归属购买方'},{field:'orders.receiver',rule:'归属收货方'}]}
  assert.deepEqual(parseQuestion(JSON.stringify(question),tables),question)
  assert.throws(()=>parseQuestion(JSON.stringify(question).replace('orders.buyer','orders.fake'),tables))
  const project={scope:{goal:'核对订单',password:'secret'},concepts:[{definition:'secret'}],rules:[{question:'角色',field:'orders.buyer',rule:'购买方'}]}
  const context=contextFor(project)
  assert.ok(!JSON.stringify(context).includes('secret'))
  assert.equal(context.rules[0].field,'orders.buyer')
})
