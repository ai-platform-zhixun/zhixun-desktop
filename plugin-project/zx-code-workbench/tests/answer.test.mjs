import assert from 'node:assert/strict'
import test from 'node:test'
import { answerQuestion } from '../src/host/answer.ts'
import { desktopTopics } from '../src/host/topics.ts'

const symbol={uid:'src/run.ts#run',relativePath:'src/run.ts',name:'run',startLine:1,endLine:2}
const example={
  generation:'fixture',topics:[{id:'history',title:'Word 历史',summary:'编辑历史',evidence:[symbol]}],
  topicDefinitions:[{id:'history',terms:['Word','长对话']}],
  search:{find:()=>[symbol]},calls:new Map([[symbol.uid,{incoming:new Set(),outgoing:new Set()}]]),
}
test('method name substring does not count as an exact implementation match',()=>{
  assert.match(answerQuestion(example,'runtime 的选项由谁设置？').answer,/不足/)
})
test('one generic keyword cannot establish a topic answer',()=>{
  assert.match(answerQuestion(example,'Word 能制作三维模型吗？').answer,/不足/)
  assert.equal(answerQuestion(example,'Word 如何保留长对话？').answer,'编辑历史')
})
test('same symbol name asks for disambiguation rather than guessing the target',()=>{
  const alternate={...symbol,relativePath:'src/other.ts',uid:'src/other.ts#run'}
  const result=answerQuestion({...example,search:{find:()=>[symbol,alternate]}},'谁调用 run？')
  assert.match(result.answer,/同名/)
  assert.equal(result.candidates.length,2)
  assert.equal(result.view,undefined)
  assert.equal(result.path,undefined)
})

test('overlapping keywords cannot turn unrelated requests into business answers',()=>{
  const index={...example,topicDefinitions:desktopTopics,topics:desktopTopics.map(topic=>({...topic,evidence:[symbol]}))}
  for(const question of ['工作台抽屉的背景色是什么？','对话历史怎么找回之前编辑的文档？']){
    assert.equal(answerQuestion(index,question).topic,undefined)
  }
  assert.equal(answerQuestion(index,'工作台抽屉怎么固定入口？').topic.id,'drawer')
})
