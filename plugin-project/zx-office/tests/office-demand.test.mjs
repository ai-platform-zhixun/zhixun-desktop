import assert from 'node:assert/strict'
import test from 'node:test'
import {OfficeSkillAccess} from '../src/skill-access.ts'
import {discoverOffice} from '../src/office-route.ts'
import {planReport} from '../src/group-author.ts'
import {readInsights,businessQuestion,reportCover} from '../src/group-business.ts'
import {assign,topics} from '../src/group-sequence.ts'

const signal=new AbortController().signal
test('sequencing instructions never become a recipient on the cover',()=>{
  assert.deepEqual(reportCover('PPT《经营复盘》，供运营例会讨论。专题按给定顺序，给出建议。','汇报').text,
    ['经营复盘','复盘材料','运营例会'])
  assert.equal(reportCover('汇报对象：运营部门，按给定顺序','主题').text[1],'运营部门')
})
test('short reports can request instructions once or finish directly without a selector round',async()=>{
  const query='制作一页经营分析PPT'
  const access=new OfficeSkillAccess((query,select)=>discoverOffice({},undefined,{query,select,kind:'slides',hidden:[]},signal))
  const page={layout:'pair',text:['经营简报','下期服务安排','反馈','登记顾客意见','到店','了解来访需求']}
  for(const requested of [true,false]){
    await access.reset(query,[])
    let calls=0
    const result=await planReport(query,async system=>{
      calls++
      if(calls===1){
        assert.match(system,/needSkills/)
        assert.doesNotMatch(system,/区分时点数和期间数/)
        if(requested)return {ok:true,text:'{"needSkills":[3]}'}
      }else{
        assert.doesNotMatch(system,/needSkills/)
        assert.match(system,/区分时点数和期间数/)
      }
      return {ok:true,text:JSON.stringify({pages:[page]})}
    },signal,()=>{},access)
    assert.equal(result.calls,requested?2:1)
    assert.equal(result.retries,0)
    assert.deepEqual(access.used,requested?['指标口径校验']:[])
  }
})
test('catalog exposure does not read instructions, and permissions are checked again by name',async()=>{
  const entry={name:'合同风险',description:'核对条款',invocation:{userInvocable:true,modelInvocable:true}}
  let reads=0
  const registry={list:async()=>[entry],get:async()=>{reads++;return {...entry,content:'内部规则'}}}
  const request=(query,select)=>discoverOffice({skills:{docs:{automaticShared:[entry.name]}}},registry,
    {kind:'docs',query,hidden:['公文校核'],select},signal)
  const access=new OfficeSkillAccess(request)
  await access.reset('检查合同风险',[])
  assert.equal(reads,0)
  assert.doesNotMatch(access.systemPrompt,/内部规则|公文校核/)
  const id=access.catalog.find(([,name])=>name===entry.name)[0]
  entry.invocation.modelInvocable=false
  assert.deepEqual(await access.load([id]),[])
  assert.equal(reads,0)
  entry.invocation.modelInvocable=true
  await access.reset('检查合同风险',[])
  const result=await access.executeTool({input:{ids:[id,id]}},signal)
  assert.equal(reads,1)
  assert.doesNotMatch(result.output,/内部规则/)
  assert.match(access.systemPrompt,/内部规则/)
  await access.reset('只用手选',['审阅修改'])
  assert.deepEqual(access.tools,[])
  assert.equal(access.systemPrompt,'')
  await access.reset('不用技能',[])
  assert.equal(access.systemPrompt,'')
})

test('late results and invalid or excessive skill requests cannot affect another turn',async()=>{
  let resume
  const entries=['甲','乙','丙','丁'].map(name=>({name,description:name}))
  const access=new OfficeSkillAccess(async(_,names)=>names.length?new Promise(r=>{resume=r}):entries)
  await access.reset('第一轮',[])
  for(const ids of [[1,2,3,4],[1,5],[0],['1']])assert.deepEqual(await access.load(ids),[])
  const pending=access.load([1,2,3])
  assert.deepEqual(access.tools,[])
  assert.deepEqual(await access.load([4]),[])
  await access.reset('第二轮',[])
  resume([{name:'甲',body:'第一轮正文'}])
  assert.deepEqual(await pending,[])
  assert.deepEqual(access.used,[])
  assert.doesNotMatch(access.systemPrompt,/第一轮正文/)
})

test('outline selects skills and local cover frees both workers for content pages',async()=>{
  const access=new OfficeSkillAccess((query,select)=>discoverOffice({},undefined,{query,select,kind:'slides',hidden:[]},signal))
  const query='制作5页经营分析PPT《经营简报》，给店长开会用，供运营例会讨论。'
  await access.reset(query,[])
  const titles=['经营简报','概况','到店','复购','行动方案']
  let release
  const gate=new Promise(r=>{release=r})
  const finished=[]
  const result=await planReport(query,async(system,_,signal,label)=>{
    if(label==='大纲'){
      assert.match(system,/经营复盘/)
      assert.doesNotMatch(system,/区分时点数和期间数/)
      return {ok:true,text:JSON.stringify({titles,skills:[2,3]})}
    }
    assert.match(system,/区分时点数和期间数/)
    assert.doesNotMatch(system,/排名用横向条形/)
    const i=Number(label.match(/\d+/)[0])
    assert.notEqual(i,1)
    if(i===2)await gate
    finished.push(i)
    if(i===5)release()
    const page=i===1?{layout:'cover',text:[titles[0],'运营组','例会']}:
      {layout:'pair',text:[titles[i-1],'讨论下期安排','顾客','了解需求','反馈','登记意见']}
    return {ok:true,text:JSON.stringify({pages:[page]})}
  },signal,()=>{},access)
  assert.equal(result.calls,5)
  assert.deepEqual(finished,[3,4,5,2])
  assert.deepEqual(result.pages[0],{layout:'cover',text:['经营简报','店长','运营例会']})
  assert.deepEqual(result.pages.map(p=>p.text[0]),titles)
  assert.deepEqual(access.used,['经营复盘','指标口径校验'])
})

test('metric commentary follows names, not response order, and excludes invented numbers',()=>{
  const query='各占一页\n少儿读物：销售245册，期末库存98册。'
  const plan=assign(['报告','少儿读物'],topics(query),[],query)[1]
  assert.match(businessQuestion('少儿读物',plan),/时点存量/)
  const read=insights=>readInsights(JSON.stringify({lead:'补货需要判断消耗速度',insights,check:'库存快照',action:'按书目比对动销'}),plan,'少儿读物')
  assert.deepEqual(read({期末库存:'可售数量',销售:'售出书目'}).text.slice(2,4),['售出书目','可售数量'])
  assert.throws(()=>read({销售:'售出书目',库存:'尚有存货'}),/逐项对应/)
  assert.throws(()=>read({销售:'售出书目',期末库存:'还剩5册'}),/数字/)
})
