import test from 'node:test'
import assert from 'node:assert/strict'
import {asksMissingFields,writingMode,planMinutes} from '../src/word-draft.ts'
import {minuteFields} from '../src/skills/committee-minutes/scripts/check.ts'

const slots=Object.fromEntries(minuteFields.map(k=>[k,k==='主持人'?[1,2]:[1]]))
const plan=(text,items=[])=>planMinutes(items,text,slots)
const values=text=>Object.fromEntries(plan(text).values({}))
const seven='会议日期是2026年11月18日，期号是2026年第9期（总第104期），主持人方甲，记录人陈乙，单位云桥技术中心。请只填写会议日期、年度、期号、总期号、主持人、记录人和单位。'
test('meeting logistics from a direct employee instruction need no upload',()=>{
  assert.deepEqual(values(seven),{年度:'2026',期号:'9',总期号:'104',会议日期:'2026年11月18日',主持人:'方甲',记录人:'陈乙',单位:'云桥技术中心'})
  const text='会议是2026年11月18日开的，方甲主持，陈乙记录，其他不动。'
  assert.equal(writingMode(text,true,false),'minutes')
  assert.deepEqual(values(text),{会议日期:'2026年11月18日',主持人:'方甲',记录人:'陈乙'})
  assert.deepEqual(values('主持人方甲，记录人陈乙。请只填记录人，其他内容不动。'),{记录人:'陈乙'})
  assert.equal(writingMode('我确认会议日期为12月18日，其他先别动',true,false),'minutes')
  assert.match(plan('我确认会议日期为12月18日，其他先别动').notice,/年份/)
})
test('quoted facts, conflicting statements, questions and invalid dates do not grant a write',()=>{
  for(const text of ['有人建议方甲主持，请补会务','“主持人方甲”，请补会务','会议日期是2026年2月29日，请填写会议日期','主持人方甲，主持人李乙，请填主持人','请填写会议结论，会议决定通过','请填主持人，主持人待确认','如果方甲主持，请填会务','请填写会务，主持人方甲或陈乙'])assert.deepEqual(values(text),{},text)
  for(const text of ['其他不动','只告诉我还缺什么','主持人方甲，先不改正文','请只回答，会议日期是2026年11月18日吗？'])assert.equal(writingMode(text,true,false),'answer',text)
  assert.equal(writingMode('方甲主持，陈乙记录，其他不动',false,false),'normal')
  assert.equal(writingMode(seven,true,true),'selection')
})

test('questions are read-only without punctuation and placeholders never become names',()=>{
  for(const text of ['还有哪些没填','帮我看看还缺什么','纪要还缺哪些信息','请列出待填项','只说说哪些地方需要补'])assert.equal(writingMode(text,true,false),'answer',text)
  for(const word of ['未确定','按原样','按原记录','稍后补','暂缺','请示领导','同上','见附件','原样保留','待核实','不详','保持原状','是谁','需要核实','由谁担任'])assert.deepEqual(values('请填写会务，主持人'+word),{},word)
  assert.deepEqual(values('请填写会务，主持人方甲，记录人陈乙，会议日期为2026年11月18日'),{主持人:'方甲',记录人:'陈乙',会议日期:'2026年11月18日'})
})

test('a pure missing-field question does not intercept source reviews or writes',()=>{
  for(const text of ['还有哪些没填','请列出待填项','帮我看看这份纪要还缺什么？','会议纪要还有哪些字段没填写'])assert.ok(asksMissingFields(text),text)
  for(const text of ['根据附件看看还缺什么','请列出待填项的依据','还有哪些没填，帮我补上','我想看看会议记录'])assert.ok(!asksMissingFields(text),text)
})
