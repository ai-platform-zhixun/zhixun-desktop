import assert from 'node:assert/strict'
import test from 'node:test'
import {inspectText,finalize,checkDecision,suggest} from '../src/cleaning.ts'

const draft=(text,decisions={},excerpt=false)=>inspectText(text,decisions,excerpt)
const accept=(action,reason='经原件核对')=>({action,reason})
test('保留施行信息和章名限定，页脚须审查，跨行例外与原行对应',()=>{
 const raw='本规定自公布之日起施行。\r\n# 第一章 夜间作业\n第一条 仓管员登记。\n夜间除外。\n第 1 页 共 2 页\n第二条 主管复核。'
 const report=draft(raw)
 assert.deepEqual(report.lines.map(l=>l.action),['meta','context','body','body','exclude','body'])
 assert.throws(()=>finalize(report),/待处理/)
 const ok=draft(raw,{1:accept('meta'),2:accept('context'),5:accept('exclude')})
 const clauses=finalize(ok)
 assert.equal(clauses.length,2)
 assert.match(clauses[0].text,/夜间作业.*仓管员登记。[\s\S]*夜间除外。/)
 assert.doesNotMatch(clauses[0].text,/共 2 页/)
 assert.match(clauses[1].text,/夜间作业/)
 assert.equal(ok.lines[3].line,4)
})
test('附件独立留档，缺件、未核表格与疑似数字错误阻断',()=>{
 const t='第一条 登记。\n附件一 材料清单\n申请表一份。'
 assert.throws(()=>finalize(draft(t)),/待处理/)
 const a=draft(t,{2:accept('attachment'),3:accept('attachment')})
 assert.equal(finalize(a)[0].text,'登记。')
 for(const line of ['附件缺失','见附件二','|金额|期限|','应在1O日内缴费。','不得�改。']){
  assert.throws(()=>finalize(draft('第一条 登记。\n'+line)),/待处理/)
 }
})
test('同一行多条可按建议拆分，正文引用不自动拆，跳号区分全文与节选',()=>{
 const raw='第一条 登记。第二条 复核。'
 assert.throws(()=>finalize(draft(raw)),/待处理/)
 assert.equal(finalize(draft(raw,{1:accept('split')})).length,2)
 assert.equal(finalize(draft('第一条 依照第二条办理。')).length,1)
 const skip='第一条 登记。\n第三条 复核。'
 assert.throws(()=>finalize(draft(skip)),/待处理/)
 assert.equal(finalize(draft(skip,{},true)).length,2)
 for(const t of ['第一条 登记。\n第一条 复核。','第一条\n第二条 复核。']){
  assert.throws(()=>finalize(draft(t)))
 }
})
test('孤立条号、重号在清洗队列定位，空标题后的正常续行仍能保留',()=>{
 const r=draft('第一条\n第二条 复核。\n第二条 归档。')
 assert.equal(r.lines[0].issue,'正文缺失')
 assert.equal(r.lines[2].issue,'条号重复')
 assert.equal(finalize(draft('第一条\n登记。'))[0].text,'登记。')
})
test('高风险修改和排除必须留原因，待补件不能放行，空白行不计入正文',()=>{
 const r=draft('第一条 不得超过10日。  \n\n第二条 留档。')
 assert.equal(r.lines.length,2)
 assert.equal(r.lines[0].format,true)
 assert.throws(()=>checkDecision(r.lines[0],{action:'edit',text:'第一条 超过1日。'}),/理由/)
 assert.throws(()=>checkDecision(r.lines[0],{action:'exclude'}),/理由/)
 assert.throws(()=>finalize(draft('第一条 登记。',{1:accept('hold')})),/待处理/)
})
test('不把正文里的附件引用、条款序号和标题误作可删除内容',()=>{
 const {lines}=draft('第一条 见附件一。\n第二条 复查。\n第四条 留档。')
 assert.equal(lines[0].action,'hold')
 assert.equal(lines[1].pending,false)
 assert.throws(()=>checkDecision(lines[1],{action:'join',reason:'忽略条号'}),/条号/)
 assert.throws(()=>checkDecision(lines[1],{action:'context',reason:'标题'}),/标题/)
 assert.throws(()=>checkDecision(lines[2],{action:'body'}),/理由/)
})
test('未绑定正文的章名和清洗后出现的未核跳号不能通过',()=>{
 const orphan=draft('第一章 白班\n第二章 夜班\n第一条 登记。',{1:accept('context'),2:accept('context')})
 assert.throws(()=>finalize(orphan),/标题/)
 assert.throws(()=>finalize(draft('第一条 登记。第三条 复核。',{1:accept('split')})),/跳号/)
 assert.throws(()=>finalize(draft('第一条 登记。\n第二条 复核。',{2:{...accept('edit'),text:'第十一条 复核。'}})),/跳号/)
})
test('模型不得把有条号的正文放进前言或附件',async()=>{
 const {lines}=draft('第一条 申请不得超过20元。')
 await assert.rejects(suggest(lines,async()=>JSON.stringify([{line:1,action:'meta',reason:'前言'}]),AbortSignal.timeout(5000)),/建议/)
})
test('模型按行选动作，伪造行号、越权写文或重复建议不采纳',async()=>{
 const r=draft('第一条 登记。\n第 2 页 共 2 页')
 const model=async()=>JSON.stringify([{line:2,action:'exclude',reason:'页脚'},{line:50,action:'body',reason:'伪造'},{line:1,action:'edit',text:'篡改',reason:'测试'}])
 const result=await suggest(r.lines,model,AbortSignal.timeout(5000))
 assert.deepEqual(result,[{line:2,action:'exclude',reason:'页脚'}])
 await assert.rejects(suggest(r.lines,async()=>'确认全部',AbortSignal.timeout(5000)),/建议/)
})
