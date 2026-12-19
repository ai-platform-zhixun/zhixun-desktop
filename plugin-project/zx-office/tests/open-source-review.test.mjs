import {requireKw as local} from '../scripts/dev-paths.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {locate,scope,createReport,reviewSkill} from '../src/skills/open-source-review/report.ts'
import {batches,generateAssessment} from '../src/skills/open-source-review/batch.ts'
import {officeSkills,wordPacks} from '../src/office-skills.ts'
import layout from '../src/skills/open-source-review/layout.json' with {type:'json'}
const {Schema}=local('@tiptap/pm/model')
const {EditorState}=local('@tiptap/pm/state')
const {undo,history}=local('@tiptap/pm/history')
const schema=new Schema({nodes:{
  doc:{content:'block*'},text:{group:'inline'},docParagraph:{group:'block',content:'inline*'},
  docTable:{group:'block',content:'row+'},row:{content:'cell+'},cell:{content:'docParagraph+'}
}})
const paragraph=t=>schema.node('docParagraph',null,t?schema.text(t):null)
function fixture(){
  const blocks=layout.map(d=>d.label?paragraph(d.label):schema.node('docTable',null,
    d.rows.map(row=>schema.node('row',null,row.map(value=>schema.node('cell',null,paragraph(value)))))))
  blocks.splice(4,0,paragraph('文件修订记录'))
  const doc=schema.node('doc',null,blocks)
  const editor={state:EditorState.create({doc,plugins:[history()]}),isEditable:true,schema,
    view:{dispatch:tr=>{editor.state=editor.state.apply(tr)}}}
  return editor
}

test('review skill is available offline and respects the bundled allowlist',async()=>{
  await assert.rejects(officeSkills({},undefined,'docs',reviewSkill))
  assert.deepEqual(wordPacks({skills:{docs:{bundled:[]}}}),[])
  const body=wordPacks({}).find(p=>p.id==='docs.assessment').body
  assert.match(body,/不能代替会议/)
  await assert.rejects(officeSkills({skills:{docs:{bundled:[]}}},undefined,'docs',reviewSkill))
})
test('one table or the title alone cannot activate report mode',()=>{
  const doc=schema.node('doc',null,[paragraph('项目'),paragraph('组件 开源技术准入评估报告')])
  assert.equal(locate(doc),undefined)
  const real=fixture().state.doc
  assert.ok(locate(real))
  const wrong=EditorState.create({doc:real}).tr
  real.descendants((node,pos)=>{
    if(node.isText&&node.text==='比较维度')wrong.insertText('未知表头',pos,pos+node.nodeSize)
  })
  assert.equal(locate(wrong.doc),undefined)
})
test('scope protects the other chapters, allows a two-cell correction, and forbids review writes',()=>{
  const editor=fixture(),doc=editor.state.doc,rows=locate(doc)
  assert.deepEqual(scope(rows,'只审阅，不要改正文'),[])
  assert.deepEqual(scope(rows,'请先审阅，确认后再修改全文'),[])
  assert.deepEqual([...new Set(scope(rows,'只写第二章除2.4外的内容，不动安全表。').map(r=>r.group))],['选型'])
  const answer=createReport(doc,rows,'只审阅这份报告',[],'',false)
  assert.equal(answer.tools().length,0)
  assert.equal(answer.apply(editor,{}).mutated,false)
  assert.equal(doc,editor.state.doc)
  const run=createReport(doc,rows,'只改性能与稳定性行的两项候选峰值',[],'',false)
  const keys=run.tools()[0].inputSchema.required
  assert.equal(keys.length,2)
  assert.equal(run.apply(editor,{[keys[0]]:'20 MB',P0:'越界'}).mutated,false)
  assert.equal(doc,editor.state.doc)
  assert.equal(run.apply(editor,{[keys[1]]:'80 MB'}).mutated,true)
  const after=locate(editor.state.doc)
  assert.deepEqual(after.find(r=>r.key==='T4R3').cells.map(c=>c.value),['【基准值】','20 MB','80 MB'])
  assert.equal(after[0].cells[0].value,'【单位标识】')
  assert.ok(undo(editor.state,editor.view.dispatch))
  assert.ok(editor.state.doc.eq(doc))
})
test('reject stale editors and preserve manually completed content',()=>{
  const editor=fixture(),doc=editor.state.doc
  const run=createReport(doc,locate(doc),'填写完整报告',[],'',false)
  editor.view.dispatch(editor.state.tr.insertText('手填项目',1,doc.firstChild.nodeSize-1))
  assert.equal(run.apply(editor,{P0:'丢弃'}).mutated,false)
  const next=createReport(editor.state.doc,locate(editor.state.doc),'填写完整报告',[],'',false)
  assert.ok(!next.tools()[0].inputSchema.required.includes('P0'))
  assert.throws(()=>createReport(doc,locate(doc),'填写完整报告',[],'',true))
})
test('partial streams are combined once and cannot inject a key into another batch',async()=>{
  const doc=fixture().state.doc
  const run=createReport(doc,locate(doc),'填写完整报告',[],'',false)
  const tool=run.tools()[0],parts=batches(tool)
  assert.equal(parts.length,6)
  assert.ok(parts.every(p=>p.inputSchema.required.length<=26))
  const events=[]
  for await(const e of generateAssessment(tool,new AbortController().signal,async function*(p){
    yield {type:'reasoning',text:'不显示内部内容'}
    yield {type:'tool-call',toolCall:{name:tool.name,input:{...Object.fromEntries(p.inputSchema.required.map(k=>[k,k])),outside:'禁止'}}}
  }))events.push(e)
  const calls=events.filter(e=>e.type==='tool-call')
  assert.equal(calls.length,1)
  assert.deepEqual(Object.keys(calls[0].toolCall.input).sort(),tool.inputSchema.required.sort())
  assert.doesNotMatch(JSON.stringify(events),/不显示内部内容|禁止/)
  await assert.rejects(async()=>{
    for await(const e of generateAssessment(tool,AbortSignal.abort(),async function*(){yield {type:'done'}}))assert.fail(e.type)
  })
})

function fillHistory(editor,records,sources=[]){
  const doc=editor.state.doc
  const rows=locate(doc).filter(row=>row.key.startsWith('T1R'))
  const materials=sources.map(text=>({name:'登记单',purpose:'申请',pieces:[{text}]}))
  const run=createReport(doc,rows,'填写修订记录',materials,'',false)
  const fields={}
  for(const key of run.tools()[0].inputSchema.required){
    const [,row,column]=/^T1R(\d+)C(\d+)$/.exec(key)
    fields[key]=records[row-1]?.[column-1]??''
  }
  assert.ok(run.apply(editor,fields).mutated)
  return locate(editor.state.doc).filter(row=>row.key.startsWith('T1R')).map(row=>row.cells.map(c=>c.value))
}
test('blank revision table orders unique entries, leaves unused cells blank and undoes once',()=>{
  const editor=fixture(),initial=editor.state.doc
  const created=['V0.9','C','起草需求和选型','2026-06-02','乙']
  const modified=['V1.0','M','补充实测及审查意见','2026-06-08','甲']
  assert.deepEqual(fillHistory(editor,[modified,created,modified]),[created,modified,Array(5).fill('')])
  assert.ok(undo(editor.state,editor.view.dispatch))
  assert.ok(editor.state.doc.eq(initial))
  const other=[...modified]
  other[2]='补充费用说明'
  assert.deepEqual(fillHistory(editor,[modified,other,created]),[created,modified,other])
})
test('manual history is never moved and a partial amendment cannot erase a row',()=>{
  const editor=fixture()
  const fixed=['V2','M','人工已核定','2026-06-18','甲']
  const prior=['V1','C','起草','2026-06-01','乙']
  fillHistory(editor,[fixed])
  assert.deepEqual(fillHistory(editor,[null,prior]),[fixed,prior,Array(5).fill('')])
})
test('uncertain dates and partially filled rows keep their positions on a fresh template',()=>{
  const later=['V2','M','复核','2026-06-18','甲']
  const earlier=['V1','C','起草','2026-06-01','乙']
  const invalid=['V3','M','补录','2026-02-30','丙']
  const incomplete=['V3','M','补录','2026-06-19','']
  assert.deepEqual(fillHistory(fixture(),[later,invalid,earlier]),[later,invalid,earlier])
  assert.deepEqual(fillHistory(fixture(),[later,incomplete,earlier]),[later,incomplete,earlier])
})
test('revision conflicts require a uniquely attributed source entry, never a guessed author',()=>{
  const first=['V1.1','C','起草方案','2026年7月1日','林甲']
  const change=['V1.2','M','补充审查','2026年7月5日','郑乙']
  const wrong=[...change.slice(0,4),'林甲']
  const verbose=[...change]
  verbose[2]='为项目补充审查意见'
  const entries=[first,wrong,verbose]
  const register='修订登记。7 月 1 日林甲创建 V1.1（起草方案），7 月 5 日郑乙修订 V1.2（补充审查）。'
  assert.deepEqual(fillHistory(fixture(),entries,[register]),[first,change,Array(5).fill('')])
  for(const material of [[],[register,register.replace('郑乙','林甲')],[register.replace('7 月 5 日','2025年7月5日')]])
    assert.deepEqual(fillHistory(fixture(),entries,material),entries)
})
test('status labels and expanded explanations still refer to a single source amendment',()=>{
  const first=['V2','C','起草','2026-03-01','杨甲']
  const change=['V2.1','M','补充对照记录','2026-03-05','叶乙']
  const expanded=['V2.1','M（修改）','补充核对证据、修正申请','2026年3月5日','叶乙']
  const register='3 月 5 日叶乙修订 V2.1（补充对照记录）。'
  assert.deepEqual(fillHistory(fixture(),[first,[...change.slice(0,2),'补充对照记录，形成上会稿',change[3],change[4]],expanded],[register]),
    [first,change,Array(5).fill('')])
})

test('two launch requirements bind deliverables to independent reviewers on an empty form only',()=>{
  const editor=fixture(),initial=editor.state.doc
  const text='8 月 15 日前设备组提交巡检单、韩甲提交清单副本，分别由费乙和稽核岗复核，当前均未完成。未完成不得启动。'
  const rows=()=>locate(editor.state.doc).filter(row=>row.key.startsWith('T13R'))
  const fill=sources=>{
    const run=createReport(editor.state.doc,rows(),'填写附录',sources.map(text=>({name:'实施',purpose:'待确认',pieces:[{text}]})),'',false)
    const output=['待核事项','需补充材料','相关人员','待核','启动前置条件','巡检单和清单副本','设备组和韩甲','费乙和稽核岗，均未完成']
    assert.ok(run.apply(editor,Object.fromEntries(run.tools()[0].inputSchema.required.map((k,i)=>[k,output[i]]))).mutated)
    return rows().map(row=>row.cells.map(cell=>cell.value).join(' '))
  }
  const [one,two]=fill([text])
  assert.match(one,/巡检单.*设备组.*8月15日前.*费乙.*未完成/)
  assert.doesNotMatch(one,/韩甲|稽核岗/)
  assert.match(two,/清单副本.*韩甲.*8月15日前.*稽核岗.*未完成/)
  assert.ok(undo(editor.state,editor.view.dispatch))
  assert.ok(editor.state.doc.eq(initial))
  assert.match(fill([text,text.replace('韩甲','方乙')])[0],/待核事项/)
})
