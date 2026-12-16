import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {existsSync} from 'node:fs'
import {groupAsset} from '../scripts/group-report.mjs'
import {layouts} from '../src/group-plan.ts'
import {assign,topics,compose} from '../src/group-sequence.ts'
import {buildGroupDeck} from '../src/group-template.ts'
import {officeSkills} from '../src/office-skills.ts'
import {bookSample} from '../scripts/slides-long-fixture.mjs'

const base=new URL('../../../../KnowWork-research/GenOffice-KW/package.json',import.meta.url)
const cover={layout:'cover',text:['合成演示','办公室','汇报']}
const local={skip:!existsSync(base)}
function render(pages){
  const require=createRequire(base)
  const codec={...require('fflate'),...require('@xmldom/xmldom')}
  const files=codec.unzipSync(buildGroupDeck(groupAsset(),JSON.stringify({pages}),codec))
  const text=k=>Buffer.from(files[k]).toString()
  return {text,files,codec}
}
test('expanded layouts replace sample content, clone chart parts and bind workbooks independently',local,()=>{
  const pages=[cover,...Object.entries(layouts).slice(12).map(([layout,[index,,spec]])=>{
    const text=spec.split(',').map((_,i)=>'项目'+i)
    const rows=[['项目','数据'],['甲','20'],['乙','35']]
    if(index===20)rows.forEach((r,i)=>r.push(i?'45':'数据乙'))
    if(index===16){text[3]='3人';text[5]='7人';text[7]='10人'}
    return {layout,text,rows}
  })]
  pages.push({...pages[5],rows:[['收入','元'],['甲','555'],['乙','800']]})
  const {text,files,codec}=render(pages)
  assert.equal(Object.keys(files).filter(k=>k.endsWith('.xlsx')).length,5)
  for(const k of Object.keys(files).filter(k=>k.endsWith('.xml')))assert.doesNotMatch(text(k),/青禾|文学读物|门店经营|购买人数|图书修复|建议按书名/)
  const embeds=Object.keys(files).filter(k=>k.endsWith('.xlsx')).map(k=>Buffer.from(codec.unzipSync(files[k])['xl/worksheets/sheet1.xml']).toString())
  assert.equal(embeds.filter(s=>s.includes('555')).length,1)
  assert.match(text('ppt/charts/chart17.xml'),/555/)
  assert.doesNotMatch(text('ppt/charts/chart6.xml'),/555/)
})
test('book topics retain source order, values and units without importing sample rows',local,()=>{
  const {records,prompt}=bookSample(35)
  const sources=topics(prompt)
  assert.equal(sources.length,31)
  const a=assign(['合成',...records.map(r=>r[0])],sources,[],prompt)
  const pages=[cover,...records.map(([name,...facts],i)=>compose(a[i+1],{layout:'note',text:[name,'业务情况',...facts.map(()=> '检查对应原始记录'),'按业务明细逐项核对','建议确认交易记录']}))]
  const {text}=render(pages)
  assert.ok(new Set(pages.map(p=>p.layout)).size>=8)
  for(const [j,[name,...facts]] of records.entries()){
    const xml=text('ppt/slides/slide'+(j+2)+'.xml')
    assert.ok(xml.includes(name))
    for(const f of facts)assert.ok(xml.includes(f.match(/\d+.+/)[0]),f)
  }
})
test('private skills remain scoped and only currently user-invocable shared skills can be read',async()=>{
  const enabled={name:'demo',description:'demo',content:'demo body',invocation:{userInvocable:true}}
  const hidden={...enabled,name:'hidden',invocation:{userInvocable:false}}
  const registry={list:async()=>[enabled,hidden],get:async()=>enabled}
  const config={skills:{sheets:{shared:[]},docs:{bundled:[]}}}
  assert.deepEqual((await officeSkills(config,registry,'docs')).entries.map(s=>s.name),['demo'])
  assert.equal(await officeSkills(config,registry,'slides','demo'),'demo body')
  await assert.rejects(officeSkills(config,registry,'slides','hidden'))
  await assert.rejects(officeSkills(config,registry,'sheets','demo'))
  await assert.rejects(officeSkills(config,registry,'docs','经营复盘'))
  enabled.invocation.userInvocable=false
  await assert.rejects(officeSkills(config,registry,'slides','demo'))
  assert.match(await officeSkills(config,undefined,'slides','经营复盘'),/经营/)
})
