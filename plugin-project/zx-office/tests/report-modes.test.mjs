import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {existsSync} from 'node:fs'
import {groupAsset} from '../scripts/group-report.mjs'
import {createsReport,reportMode} from '../src/report-style.ts'
import {composeReport} from '../src/report-compose.ts'
import {renderReport} from '../src/report-engine.ts'
import {layouts} from '../src/group-plan.ts'
import {OfficeSkillAccess} from '../src/skill-access.ts'
import {discoverOffice} from '../src/office-route.ts'
import {readInsights,topicQuery} from '../src/group-business.ts'
import {topics,assign,topicAdvice} from '../src/group-sequence.ts'

const base=new URL('../../../../KnowWork-research/GenOffice-KW/package.json',import.meta.url)
const cover={layout:'cover',text:['经营复盘','运营组','工作会议']}
test('a confirmed assignment is never presented as a new proposal in the topic footer',()=>{
  const source='已确认下月由店长负责试行预约取书，其他新增行动标明建议。'
  assert.equal(topicAdvice('建议店长试行预约取书，另建议核对台账',source),'建议核对台账')
  assert.equal(topicAdvice('店长试行预约取书并逐单核对',source),'建议逐单核对')
  assert.equal(topicAdvice('建议下月由店长负责试行预约取书',source),'已确认下月由店长负责试行预约取书')
  assert.equal(topicAdvice('店长试行预约取书','尚未确认下月由店长负责试行预约取书。'),'建议店长试行预约取书')
  assert.equal(topicAdvice('试行预约取书提醒',source),'建议试行预约取书提醒')
  assert.equal(topicAdvice('店长下月试行、逐单核对',source,'预约取书'),'建议逐单核对')
  assert.equal(topicAdvice('店长试行，逐单核对取书登记',source,'预约取书'),'建议逐单核对取书登记')
  assert.equal(topicAdvice('店长下月试行、逐单核对',source,'线上商城'),'建议店长下月试行、逐单核对')
  assert.equal(topicAdvice('店长下月试行新流程',source,'预约取书'),'建议店长下月试行新流程')
})
const metrics={layout:'metrics',text:['门店经营','到店与成交需要对照','320人','到店','核对客流','128人','购买','核对小票','40%','转化率','确认口径','36人','新会员','比对注册时间']}
test('automatic design respects custom visuals, group intent and manual override',()=>{
  for(const [query,expected] of [['生成10页PPT','standard'],['做一份集团风格PPT，自由排版','brand'],
    ['生成PPT，不用模板','free'],['生成PPT，不基于模板','free'],['生成一份PPT，暗色','free'],['生成集团标准模板PPT','standard']]){
    assert.ok(createsReport(query))
    assert.equal(reportMode(query,'auto'),expected)
    assert.equal(reportMode(query,'brand'),'brand')
  }
  assert.ok(!createsReport('修改现有PPT，改为自由设计'))
})
test('semantic compatibility and spacing win over requested repetition',()=>{
  const pages=[cover,...Array.from({length:4},()=>({...metrics,composition:'hero:2'}))]
  const result=composeReport(pages,'brand')
  assert.equal(result[0].spec,null)
  assert.equal(result[1].name,'主数拆解')
  assert.equal(new Set(result.slice(1).map(d=>d.name)).size,4)
  for(const {spec} of result.slice(1))for(const value of metrics.text)assert.ok(JSON.stringify(spec).includes(value))
})
test('the bundled visual skill has its own permissions and free mode excludes group skills',async()=>{
  const query='制作集团经营复盘PPT，沿用集团视觉规范'
  const request=(query,select)=>discoverOffice({},undefined,{query,select,kind:'slides',hidden:[]},new AbortController().signal)
  const skills=new OfficeSkillAccess(request)
  await skills.reset(query,[])
  const [id]=skills.catalog.find(([,name])=>name==='集团视觉规范')
  assert.equal(skills.rules,'')
  await skills.load([id])
  assert.match(skills.rules,/母版/)
  assert.doesNotMatch(skills.rules,/base64|image\/|\.potx|\.pptx/)
  await skills.reset(query,[])
  skills.exclude(['集团视觉规范','集团汇报选版'])
  assert.doesNotMatch(skills.systemPrompt,/集团视觉规范|集团汇报选版/)
  assert.match(skills.systemPrompt,/经营复盘/)
  assert.equal(skills.rules,'')
})
test('an attendance insight cannot use sales volume as a proxy',()=>{
  const plan={layout:'lanes',topic:{name:'活动',facts:[{label:'签到',unit:'人'},{label:'售书',unit:'册'}]}}
  const input={lead:'分开验证',insights:{签到:'核对册数',售书:'核查付款'},check:'对照登记表',action:'按场次复核'}
  assert.throws(()=>readInsights(JSON.stringify(input),plan,'活动'),/单位不匹配/)
})
test('topic writers retain constraints, without unrelated source rows or wrong units',()=>{
  const query='各占一页，不推断原因。\n东街店：到店320人，购买128人。\n少儿读物：销售245册，期末库存98册。'
  const jobs=assign(['汇报','东街店','少儿读物'],topics(query),[],query)
  const plan=jobs[2]
  const input=topicQuery(query,plan,jobs)
  assert.match(input,/不推断原因/)
  assert.match(input,/销售245册/)
  assert.doesNotMatch(input,/东街店|320人/)
  const read=(lead,insight='核对小票')=>readInsights(JSON.stringify({lead,insights:{销售:insight,期末库存:'核对实物'},
    check:'盘点单',action:'核查补货周期'}),plan,'少儿读物')
  assert.throws(()=>read('六专题复盘聚焦可核查证据'),/全稿/)
  assert.throws(()=>read('补货需核对消耗周期','到店人数｜核对名单'),/单位不匹配/)
  assert.throws(()=>read('销售98册'),/数字/)
  assert.throws(()=>read('245人销售'),/数字/)
  assert.equal(read('销售245册').text[1],'销售245册')
})
test('all approved field sets support unbranded, bounded, editable shapes',()=>{
  for(const [layout,[index,,spec]] of Object.entries(layouts)){
    const text=spec.split(',').map((s,i)=>('项'+i+'数'.repeat(80)).slice(0,Number(s.match(/\d+$/)[0])))
    if(index===2)text[0]='1'
    if(index===7)text.splice(5,2,'12%','18%')
    if(index===16){text[3]='3人';text[5]='7人';text[7]='10人'}
    const page={layout,text}
    if([8,14,15,17,20,21].includes(index))page.rows=Array.from({length:4},(_,i)=>
      Array.from({length:index===8?8:index===20?3:2},(_,j)=>j?String(i+2):'数'+i))
    const [{spec:canvas}]=composeReport([page],'free')
    for(const e of canvas.elements){
      assert.ok(e.x>=0&&e.y>=0&&e.w>0&&e.h>0&&e.x+e.w<=1280.01&&e.y+e.h<=720.01,layout)
      assert.ok(['shape','text'].includes(e.type))
    }
    const visible=canvas.elements.flatMap(e=>e.paragraphs||[]).flatMap(p=>p.runs.map(r=>r.text)).join('')
    for(const s of text.slice(index===2?1:0))assert.ok(visible.includes(s),layout+' '+s)
  }
})
test('GenOffice render, local master reuse and clean free output',{skip:!existsSync(base)},async()=>{
  const local=createRequire(base)
  const codec={...local('fflate'),...local('@xmldom/xmldom')}
  const bundle=local('esbuild').buildSync({entryPoints:[local.resolve('@genoffice/pipelines/slides')],
    loader:{'.md':'text'},bundle:true,platform:'node',write:false,format:'cjs'})
  const api={}
  Function('module','require',bundle.outputFiles[0].text)(api,local)
  const build=async pages=>(await api.exports.buildDeckPptx({pages},{fetchImage:async()=>null})).bytes
  const source=groupAsset()
  for(const mode of ['standard','brand','free']){
    const plan=JSON.stringify({mode,pages:[cover,metrics,metrics]})
    const files=codec.unzipSync(await renderReport(source,plan,codec,{adjusted:0},build))
    assert.equal(Object.keys(files).some(k=>k.startsWith('ppt/media/')),mode!=='free')
    for(const i of [2,3]){
      const xml=Buffer.from(files['ppt/slides/slide'+i+'.xml']).toString()
      assert.match(xml,/320人/)
      assert.doesNotMatch(xml,/<a:t>(?:Slot\d+|小标题)/)
    }
  }
})
