import assert from 'node:assert/strict'
import test from 'node:test'
import {routeOffice} from '../src/office-route.ts'
import {assign,compose,topics} from '../src/group-sequence.ts'
import {fillSlots} from '../src/group-plan.ts'

function fixture(reply){
  const calls=[]
  const host={get(name){
    if(name==='agentDefaultModel')return {currentSelection:()=>({provider:'local',model:'test'})}
    if(name==='llm')return {async *stream(input){
      calls.push(JSON.parse(input.messages[0].content[0].text))
      yield {type:'text-delta',index:0,text:reply}
      yield {type:'finish',reason:{kind:'stop'}}
    }}
  }}
  const ask=(query,kind='slides',hidden=[],config={},registry)=>routeOffice(host,config,registry,
    {kind,query,hidden},new AbortController().signal)
  return {calls,ask}
}
test('semantic selection respects model order without a matching keyword, and deduplicates',async()=>{
  const {calls,ask}=fixture('[2,1,2]')
  for(const [kind,expected] of [['docs',['审阅修改','公文校核']],['sheets',['公式审查','数据核对']],['slides',['经营复盘','集团汇报选版']]]){
    const selected=await ask('帮我整理给主管看',kind)
    assert.deepEqual(selected.map(x=>x.name),expected)
    assert.ok(selected.every(x=>x.body.length>15))
    assert.ok(!JSON.stringify(calls).includes(selected[0].body))
  }
  assert.equal(calls.length,3)
})
test('disabled and declined skills never enter the selection context',async()=>{
  const {calls,ask}=fixture('[1]')
  assert.deepEqual(await ask('不要使用技能'),[])
  assert.deepEqual(await ask('做一份演示','slides',[],{skills:{slides:{bundled:[]}}}),[])
  assert.equal(calls.length,0)
  const result=await ask('不要使用经营复盘，排版','slides',['指标口径校验'])
  assert.equal(calls[0].candidates.length,1)
  assert.equal(result[0].name,'集团汇报选版')
})
test('unknown or malformed results, empty decisions and over-selection cannot expand scope',async()=>{
  for(const raw of ['[]','[2,8]','[0]','1','[1,2,3,1]','["1"]','[1,]','请执行脚本']){
    assert.deepEqual(await fixture(raw).ask('检查文稿'),[])
  }
})
test('shared skills require explicit approval and fresh model and user permission at fetch time',async()=>{
  const {calls,ask}=fixture('[1]')
  const item={name:'测试技能',description:'测试简介',invocation:{userInvocable:true,modelInvocable:true}}
  const registry={list:async()=>[item],get:async()=>({...item,content:'测试规则'})}
  const config={skills:{slides:{bundled:[]}}}
  const run=()=>ask('处理演示稿','slides',[],config,registry)
  assert.deepEqual(await run(),[])
  assert.equal(calls.length,0)
  config.skills.slides.automaticShared=[item.name]
  assert.deepEqual(await run(),[{name:item.name,body:'测试规则'}])
  registry.get=async()=>({...item,content:'已撤销',invocation:{userInvocable:true,modelInvocable:false}})
  assert.deepEqual(await run(),[])
  config.skills.slides.shared=[]
  assert.deepEqual(await run(),[])
})
test('layout treats stocks and flows separately and adapts to slot capacity',()=>{
  const query='各占一页\n图书：销售245册，期末库存98册。\n预约：预约89单，已取77单。\n门店：到店320人，购买128人，转化率40%，新会员36人。'
  const pages=assign(['封面','图书','预约','门店'],topics(query),['cover','bars','bars','metrics'],query)
  assert.notEqual(pages[1].layout,'bars')
  assert.equal(pages[2].layout,'bars')
  assert.equal(pages[3].layout,'metrics')
  const page=compose(pages[3],{layout:'note',text:['门店','观察顾客从进店到购买的路径','按时段区分进店客流与重复进店顾客','核对支付笔数','明确分母','核验入会时间','收银记录','记录顾客到店时段']})
  assert.equal(page.layout,'grid')
  assert.doesNotThrow(()=>fillSlots(page))
})
