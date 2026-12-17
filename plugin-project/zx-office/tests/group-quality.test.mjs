import assert from 'node:assert/strict'
import test from 'node:test'
import {fitText} from '../src/group-fit.ts'
import {sourceFacts} from '../src/group-review.ts'
import {planReport} from '../src/group-author.ts'

const source='请做10页PPT。\n东街店：到店320人，购买128人，新会员36人。\n南门店：到店450人，购买175人。'
const review=sourceFacts(source)
test('a lack of benchmarks and mixed measurement units do not prove losses',()=>{
  const check=sourceFacts('没有提供业绩目标、历史基线和原因。\n见面会：报名165人，签到143人，售书97册。')
  assert.throws(()=>check(pair('报名到售书的减少发生在哪段','见面会')),/不同单位/)
  assert.throws(()=>check(pair('转化偏低原因待查','见面会')),/基线/)
  assert.doesNotThrow(()=>check(pair('按报名与签到记录安排入场服务','见面会')))
})
test('reject comparisons across units and unsupported trends even inside otherwise correct pages',()=>{
  const check=sourceFacts('活动记录：报名63人，签到55人，借阅93册。')
  for(const claim of ['借阅量高于报名','报名签到基本顺畅，借阅带动明显','动销相对稳定']){
    assert.throws(()=>check(pair(claim,'活动记录')),/不同单位|趋势/)
  }
  for(const claim of ['报名人数高于签到人数','借阅93册，报名63人','建议核对动销是否保持稳定']){
    assert.doesNotThrow(()=>check(pair(claim,'活动记录')))
  }
})
const pair=(detail,title='东街店复盘')=>({layout:'pair',text:[title,'到店情况','实绩',detail,'建议','建议复盘']})
test('keep numerals and their units together and never clip long fields',()=>{
  const fit=fitText('购买128人占到店320人',173,98,18)
  assert.equal(fit.lines.join(''),'购买128人占到店320人')
  assert.equal(fit.lines.length,2)
  assert.ok(fit.lines.every(s=>s.length>1&&s.includes('人')))
  assert.throws(()=>fitText('甲'.repeat(100),32,20,18),/容纳/)
})
test('match metric, entity, unit and sign and exclude slide counts from evidence',()=>{
  for(const invalid of ['到店128人','到店450人','购买320人','购买128万元','购买10人','购买-128人','客流不是问题','排队导致未购买'])
    assert.throws(()=>review(pair(invalid)),invalid)
  assert.doesNotThrow(()=>review(pair('到店320人，购买128人')))
  assert.doesNotThrow(()=>review(pair('320−128=192人')))
  assert.doesNotThrow(()=>review(pair('128÷320=40%')))
  for(const invalid of ['320−128=191人','128÷320=40元','128÷450=30%','999−807=192人'])
    assert.throws(()=>review(pair(invalid)),invalid)
})
test('new actions are distinguished from confirmed obligations',()=>{
  const page={layout:'action',text:['复盘','现状','指标','到店320人','安排','收集意见','试行预约']}
  assert.equal(review(page).marked,1)
  assert.equal(page.text[4],'行动建议')
})
test('explicit original-only briefs reject computed figures even if the arithmetic is true',()=>{
  const audit=sourceFacts('不要自行计算新数值。\n预约取书：预约89单，已取77单。')
  assert.throws(()=>audit(pair('已取77单；89−77=12单未取','预约取书分析')),/仅引用原值/)
  assert.doesNotThrow(()=>audit(pair('预约89单，已取77单','预约取书分析')))
})
const titles=['试运行汇报','首期反馈','问卷回访','问题登记','改进计划','范围确认','实施安排','交付标准','培训计划','建议事项']
test('long decks retain correct pages, repair only the invalid one, and preserve order',async()=>{
  let bad=true,active=0,peak=0
  const requests=[]
  const model=async (system,query,signal,label)=>{
    if(label==='大纲')return {ok:true,text:JSON.stringify({titles})}
    peak=Math.max(peak,++active)
    await new Promise(resolve=>setImmediate(resolve))
    active--
    const indices=label.split(' 页')[0].match(/\d+/g).map(Number)
    requests.push(indices)
    const pages=indices.map(i=>{
      if(i===1)return {layout:'cover',text:[titles[0],'项目组','试运行']}
      if(i===3&&bad){bad=false;return pair('到店5555人',titles[i-1])}
      return pair('到店320人',titles[i-1])
    })
    return {ok:true,text:JSON.stringify({pages})}
  }
  const progress=[]
  const result=await planReport(source,model,new AbortController().signal,(_,done)=>progress.push(done))
  assert.ok(progress.includes(9),'The last finished batch must refresh progress while another page is pending')
  assert.equal(progress.at(-1),10)
  assert.equal(peak,2)
  assert.deepEqual(requests.flat().sort((a,b)=>a-b),[2,3,3,4,5,6,7,8,9,10])
  assert.deepEqual(result.pages.map(p=>p.text[0]),titles)
  assert.equal(result.retries,1)
  assert.equal(result.calls,11)
})
test('one empty page can recover without resubmitting the outline, accepted pages or the cover',async()=>{
  const run=async failure=>{
    const attempts=new Map()
    const result=planReport(source,async(system,_,signal,label)=>{
      const page=Number(label.match(/第 (\d+) 页/)?.[1]||0)
      attempts.set(page,(attempts.get(page)||0)+1)
      if(!page)return {ok:true,text:JSON.stringify({titles})}
      if(page===5){
        if(failure)return failure
        if(attempts.get(page)===1)return {ok:false,errKind:'empty',error:'空输出'}
        assert.match(system,/没有返回正文/)
      }
      return {ok:true,text:JSON.stringify({pages:[pair('到店320人',titles[page-1])]})}
    },new AbortController().signal,()=>{})
    if(failure)await assert.rejects(result,/第 5 页/)
    else{
      const report=await result
      assert.equal(report.retries,1)
      assert.deepEqual(report.pages.map(p=>p.text[0]),titles)
    }
    assert.equal(attempts.get(0),1)
    assert.equal(attempts.has(1),false)
    for(const [page,count] of attempts)assert.equal(count,page===5&&failure?.errKind!=='blocked'?2:1)
  }
  await run()
  await run({ok:true,text:'  '})
  await run({ok:false,errKind:'blocked',error:'请求不允许'})
})
test('duplicate outlines and aborted responses cannot become final pages',async()=>{
  await assert.rejects(planReport(source,async()=>({ok:true,text:JSON.stringify({titles:Array(10).fill('重复')})}),new AbortController().signal,()=>{}),/标题重复/)
  const c=new AbortController()
  let count=0
  await assert.rejects(planReport(source,async()=>{
    if(++count===2)c.abort()
    return {ok:true,text:JSON.stringify({titles})}
  },c.signal,()=>{}),{name:'AbortError'})
  assert.equal(count,2)
})
