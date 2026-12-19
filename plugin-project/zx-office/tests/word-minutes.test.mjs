import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {identify,lines,evidenceScope,resolveFinding} from '../src/word-evidence.ts'
import * as draft from '../src/word-draft.ts'

function source(name){
  const text=readFileSync(new URL('./word/templates/committee-minutes/数据/材料/'+name+'.txt',import.meta.url),'utf8')
  return {name,purpose:identify(name,text),pieces:lines(text).map((p,i)=>({...p,id:name+(i+1)}))}
}
const [a,b,e,f,g,k,application,oral]=['A','B','E','F','G','K','自然申请','自然转录'].map(source)
const topic='松桥日志归档试点'
const input={topic,report:'项目组申请在 5 个系统的生产环境启用松桥日志归档试点。',decision:'B4'}
const result=items=>draft.minutesFields(items,{decision:'',topic:'',report:''},['会议结论及意见']).get('会议结论及意见')

test('02 reject wrong units, objects, environment, unsupported assignments and cross-agenda evidence',()=>{
  for(const report of ['项目组申请投资 5 亿元','项目组申请在 5 个节点启用','项目组申请在 5 个系统的测试环境启用','项目组申请在 5 个系统启用，由项目组负责实施。'])
    assert.throws(()=>draft.minutesFields([a,b],{...input,report}),/依据|单位|分工|环境/)
  assert.throws(()=>draft.minutesFields([f,g],{topic:'青港检索扩容',report:'运维组申请增加 3 个节点。',decision:'G3'}),/议题/)
  assert.match(draft.minutesFields([a,b],input).get('会议结论及意见'),/测试环境对 2 个系统/)
})

test('01 decisions keep the scope, actor and deadline of each chair statement independently',()=>{
  for(const materials of [[f,g],[g,f],[f,{...g,pieces:[...g.pieces].reverse()}]]){
    const text=result(materials)
    assert.match(text,/松桥日志归档试点.*2 个系统/)
    assert.doesNotMatch(text,/项目组|由.*负责/)
    assert.match(text,/青港检索扩容暂缓，运维组须于2026年6月18日前补齐费用测算后再议/)
  }
  const one=draft.minutesFields([f,g],{topic:'青港检索扩容',report:'',decision:'G4'},['会议结论及意见'],'仅补青港检索扩容的决定')
  assert.doesNotMatch(one.get('会议结论及意见'),/松桥/)
  assert.throws(()=>draft.minutesFields([f,g],{topic:'青港检索扩容',report:'',decision:'G3'},['会议结论及意见'],'只补青港检索扩容的结论'),/议题/)
  assert.doesNotMatch(result([f,{...g,pieces:g.pieces.slice(0,3)}]),/运维组|青港/)
})
test('02 explicit invalid decision never falls back to an unrelated conclusion',()=>{
  for(const decision of ['B2','forged']){
    const result=draft.minutesFields([a,b],{...input,decision},['会议结论及意见'])
    assert.equal(result.size,0)
  }
  const other={topic:'青港检索扩容',report:'运维组申请增加 5 个系统。',decision:'G4'}
  assert.throws(()=>draft.minutesFields([f,g],other),/依据/)
})
test('12 single-sentence review cannot reintroduce a superseded number',()=>{
  const {selected}=evidenceScope([a,b,k])
  const result=resolveFinding(JSON.stringify({proposal:'A3',decision:'B4',status:'difference'}),selected,'原申请通过。')
  assert.doesNotMatch(result.replacement??'',/2 个系统/)
  assert.ok(result.quotes.some(q=>q.text.includes('听录错误')))
})

test('09 distinguish fillable topic, missing meeting date and conflicting conclusions',()=>{
  const slots={议题:[],会议日期:[],会议结论及意见:[]}
  assert.match(draft.minutesReview([a,b],slots),/议题.*可补.*松桥/)
  assert.match(draft.minutesReview([a,b],slots),/会议日期.*缺少依据/)
  assert.match(draft.minutesReview([a,e],slots),/会议结论及意见.*冲突/)
  assert.equal(result([a,e]),undefined)
})

test('12 natural final denial, deferral, transcript alone and approved scoped correction',()=>{
  assert.equal(oral.purpose,'会议记录')
  assert.equal(k.purpose,'勘误')
  for(const items of [[oral],[application,oral],[oral,application]]){
    assert.match(result(items),/不通过/)
    assert.doesNotMatch(result(items),/同意|暂缓|先找一个点/)
  }
  assert.match(result([g]),/暂缓/)
  assert.match(result([b]),/2 个系统/)
  assert.equal(result([a]),undefined)
  assert.match(result([k,a,b]),/测试环境对 1 个系统/)
  assert.match(result([a,b]),/测试环境对 2 个系统/)
  assert.match(draft.minutesFields([a,k,b],input).get('汇报情况'),/5 个系统/)
  assert.match(b.pieces[2].text,/3 个系统/)
  assert.equal(result([a,b,{...k,pieces:k.pieces.slice(1)}]),undefined)
})
