import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {createRequire} from 'node:module'
import test from 'node:test'
import {parseReport,requestedCount,fillSlots,isReportRequest,planningPrompt} from '../src/group-plan.ts'
import {buildGroupDeck} from '../src/group-template.ts'
import {groupAsset} from '../scripts/group-report.mjs'

const fields=(layout,n)=>({layout,text:Array.from({length:n},(_,i)=>'字'+i)})
const cover={layout:'cover',text:['A & B <一期>','项目组','年会']}
const agenda={layout:'agenda',text:['1','实施情况']}
const change=fields('change',16)
change.text.splice(5,2,'48%','35%')
const rows=Array.from({length:4},(_,i)=>Array.from({length:8},(_,j)=>i+'-'+j))
const pages=[cover,agenda,fields('pair',6),fields('metrics',14),fields('stages',9),fields('annual',9),
  change,{...fields('table',4),rows},fields('roles',7),fields('action',7),fields('request',4),fields('end',1)]
const plan=JSON.stringify({pages})

test('creation intent respects explicit styling, existing edits and outline requests',()=>{
  assert.equal(isReportRequest('做一份四页中文PPT'),true)
  for(const text of ['仅修改PPT','做一份PPT，自由设计','请先给PPT大纲','做一份墨绿的PPT','如何制作PPT'])assert.equal(isReportRequest(text),false)
  assert.equal(requestedCount('共三十五页'),35)
  assert.equal(requestedCount('4 页'),4)
  assert.equal(requestedCount('做一份汇报'),undefined)
  assert.doesNotMatch(planningPrompt,/集团|书店|data:image|base64/)
})
test('twelve layouts are selectable and percentages are computed locally',()=>{
 const result=parseReport(plan,12).map(fillSlots)
  assert.deepEqual(result.map(p=>p.index),Array.from({length:12},(_,i)=>i+1))
  assert.equal(result[1].title,'实施情况')
  assert.equal(result[7].rows[3][7],'3-7')
  assert.ok(Object.values(result[6].slots).includes('下降'))
  assert.ok(Object.values(result[6].slots).includes('13'))
})
test('reject mismatched counts, invalid fields, incomplete agenda and malformed tables before writing',()=>{
  assert.throws(()=>parseReport(plan,4),/总页数/)
  for(const page of [fields('constructor',3),fields('metrics',3),{layout:'end',text:['甲'.repeat(17)]},
    {layout:'end',text:['甲\u0001']},{...fields('table',4),rows:rows.slice(1)}])assert.throws(()=>fillSlots(page))
  assert.throws(()=>parseReport(JSON.stringify({pages:[cover,{...agenda,text:['1','甲','乙']},pages[2]]})),/缺少章节/)
})

const base=new URL('../../../../KnowWork-research/GenOffice-KW/package.json',import.meta.url)
test('local template renders every layout and clones only requested pages',{
  skip:existsSync(base)?false:'Requires local office engine and approved corporate template'
},()=>{
  const require=createRequire(base)
  const codec={...require('fflate'),...require('@xmldom/xmldom')}
  const input=groupAsset()
  const rendered=codec.unzipSync(buildGroupDeck(input,plan,codec))
  const xml=(files,k)=>Buffer.from(files[k]).toString('utf8')
  assert.match(xml(rendered,'ppt/slides/slide1.xml'),/A &amp; B &lt;一期/)
  assert.match(xml(rendered,'ppt/slides/slide2.xml'),/实施情况/)
  assert.match(xml(rendered,'ppt/slides/slide8.xml'),/3-7/)
  assert.doesNotMatch(xml(rendered,'[Content_Types].xml'),/template.main/)
  const short=codec.unzipSync(buildGroupDeck(input,JSON.stringify({pages:[cover,pages[5],pages[5]]}),codec))
  assert.equal(Object.keys(short).filter(k=>/^ppt\/slides\/slide\d+\.xml$/.test(k)).length,3)
  assert.equal((xml(short,'ppt/presentation.xml').match(/<p:sldId /g)||[]).length,3)
  assert.match(xml(short,'ppt/slides/slide3.xml'),/type="slidenum"[^]*?<a:t>3<\/a:t>/)
})
