import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {locate,scope,createReport,reviewSkill} from '../src/skills/open-source-review/report.ts'
import {batches,generateAssessment} from '../src/skills/open-source-review/batch.ts'
import {officeSkills,wordPacks} from '../src/office-skills.ts'
import layout from '../src/skills/open-source-review/layout.json' with {type:'json'}
const local=createRequire(new URL('../../../../../AI_Project_Dev/KnowWork-research/GenOffice-KW/package.json',import.meta.url))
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
