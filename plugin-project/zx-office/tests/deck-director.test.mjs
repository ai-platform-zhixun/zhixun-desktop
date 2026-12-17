import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {editCopy,localRules} from '../src/page-copy.ts'
import {groupAsset} from '../scripts/group-report.mjs'
import {buildSheet,reflowSheet} from '../src/free-page.ts'
import {inspectScenes,auditAndFit} from '../src/deck-audit.ts'
import {directDeck,checkScope} from '../src/deck-director.ts'
import {renderReport} from '../src/report-engine.ts'
import {reuseReference} from '../src/reference-deck.ts'

const local=createRequire(new URL('../../../../KnowWork-research/GenOffice-KW/package.json',import.meta.url))
const codec={...local('fflate'),...local('@xmldom/xmldom')}
const title='经营例会'
const sheet={title,text:[title,'门店经营','核对客流口径'],idea:'右侧重点',boxes:[[74,20,700,64,28,'ink'],[70,112,510,187,36,'white'],[633,205,510,112,23,'deep']],shapes:[[46,102,550,300,'deep']]}
test('direct pages retain arbitrary geometry, repair contrast and reject text collisions',()=>{
  const a=buildSheet(sheet,false,'')
  assert.equal(a.elements.at(-1).x,633)
  const bad={...sheet,boxes:[sheet.boxes[0],sheet.boxes[1],sheet.boxes[1]]}
  assert.throws(()=>buildSheet(bad,false,''),/重叠/)
  const fixed=reflowSheet(bad,false,'')
  assert.deepEqual(fixed.text,sheet.text)
  const stats={adjusted:0}
  buildSheet({...sheet,shapes:[]},false,'',stats)
  assert.ok(stats.adjusted>0)
})
test('the director rewrites only a rejected page and freezes text in visual repair',async()=>{
  const calls=[]
  const model=async(_rules,_input,_signal,label)=>{
    calls.push(label)
    if(label==='大纲')return {ok:true,text:JSON.stringify({titles:[title,'复核口径']})}
    if(label==='第 2 页')return {ok:true,text:JSON.stringify({...sheet,text:['复核口径','已增长99人']})}
    const page={...sheet,text:[label.includes(' 2 ')?'复核口径':title,'门店经营','核对客流口径']}
    if(label.includes('返修'))page.text[2]='虚构999人'
    return {ok:true,text:JSON.stringify(page)}
  }
  const result=await directDeck('制作2页PPT《经营例会》',model,new AbortController().signal,()=>{},undefined,'free','')
  await result.repair(1,'重构')
  assert.equal(calls.filter(s=>s.includes(' 1 ')).length,1)
  assert.equal(result.counters.retries,2)
  assert.deepEqual(result.pages[1].text,['复核口径','门店经营','核对客流口径'])
})
test('claims about missing records and unchecked order cohorts fail',()=>{
  assert.throws(()=>checkScope(['余下预约需要跟进'],'预约20单，已取18单。'))
  assert.throws(()=>checkScope(['没有记录'],'材料未说明'))
  assert.doesNotThrow(()=>checkScope(['需先核实是否同批次'],'预约20单，已取18单。'))
})
test('visual repetition uses the body, not headings or decorations',()=>{
  const page=x=>({nodes:[{box:{x:40,y:8,w:1000,h:62}},{box:{x,y:200,w:500,h:240}}],findings:[]})
  const result=inspectScenes([page(50),page(50),page(710),page(50)])
  assert.equal(result[2].similar,undefined)
  assert.equal(result[3].similar,2)
})
test('local reuse copies only selected slide content and builds an auditable, editable deck',async()=>{
  const api={}
  const bundle=local('esbuild').buildSync({entryPoints:[local.resolve('@genoffice/pipelines/slides')],
    loader:{'.md':'text'},bundle:true,platform:'node',write:false,format:'cjs'})
  Function('module','require',bundle.outputFiles[0].text)(api,local)
  const build=async pages=>(await api.exports.buildDeckPptx({pages:pages.map(p=>{
    const result=api.exports.parsePageSpec(JSON.stringify(p))
    assert.equal(result.ok,true)
    return result.spec
  })},{fetchImage:async()=>null})).bytes
  for(const mode of ['free','brand']){
    const src=await renderReport(groupAsset(),JSON.stringify({mode,sheets:[sheet,sheet]}),codec,{adjusted:0},build)
    const selected=[]
    const changed=reuseReference(src,[{text:['销售进度','新议题','确认负责人']},{text:['经营安排','新任务','建议核对原单']}],codec,selected)
    assert.equal(selected.length,2)
    const files=codec.unzipSync(changed)
    const xml=Buffer.from(files['ppt/slides/slide1.xml']).toString()
    assert.ok(xml.includes('销售进度'))
    assert.doesNotMatch(xml,/经营例会|核对客流|门店经营/)
    assert.equal(Object.keys(files).some(k=>k.includes('notesSlides')),false)
    assert.equal(Object.keys(files).some(k=>k.includes('ppt/media/')),mode==='brand')
    assert.equal((await api.exports.auditDeck(changed)).length,2)
    assert.equal((await auditAndFit(src,codec,async b=>(await api.exports.auditDeck(b)).map(p=>({...p,nodes:[]})),{adjusted:0})).checks.length,2)
  }
  const plotted={...sheet,text:[title,'申请20单','复核15单'],shapes:[[80,415,540,50,'deep'],[80,504,405,50,'accent']]}
  const plotDeck=await renderReport(groupAsset(),JSON.stringify({mode:'free',sheets:[plotted,plotted,sheet]}),codec,{adjusted:0},build)
  const reused=[]
  const output=reuseReference(plotDeck,[{text:['新会议','建议先核对原单']}],codec,reused)
  assert.deepEqual(reused,[3],'Never carry over prior quantitative bars')
  assert.doesNotMatch(Buffer.from(codec.unzipSync(output)['ppt/slides/slide1.xml']).toString(),/申请20单|复核15单/)
  const unsafe=codec.zipSync({'ppt/vbaProject.bin':new Uint8Array([3])})
  assert.throws(()=>reuseReference(unsafe,[],codec,[]),/不支持/)
})

test('copy review removes duplicated claims and editorial instructions without losing commitments',()=>{
  const source='已确认下月由店长负责试行预约取书'
  const body=['安排','建议按预约时间核对取书记录','建议按预约时间核对取书记录。','原话（逐字保留）',source,'已确认事项不改写为建议；其他事项须注明。']
  const repaired=editCopy(body,source)
  assert.deepEqual(repaired.text,['安排','建议按预约时间核对取书记录',source])
  assert.equal(repaired.removed,true)
  assert.doesNotMatch(localRules('到店购买新会员'),/预约|库存|退款/)
  assert.match(localRules('预约已取'),/批次/)
})
