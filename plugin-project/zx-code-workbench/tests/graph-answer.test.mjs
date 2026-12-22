import assert from 'node:assert/strict'
import test from 'node:test'
import {loadCallGraph} from '../src/host/graph.ts'
import {answerChain, buildEvidence, refersToNode} from '../src/client/graph-answer.ts'
const nodes=['entry','load','parse'].map((name,i)=>({name,uid:name,relativePath:'src/'+name+'.ts',startLine:i+1,endLine:i+2,text:'SECRET'}))
const graph={focusUid:'load',nodes,edges:[{sourceUid:'entry',targetUid:'load'},{sourceUid:'load',targetUid:'parse'}]}
test('a path requires current focus and verified directed edges',()=>{
  assert.deepEqual(answerChain(graph,['load','parse']),nodes.slice(1))
  for(const path of [['load','entry'],['other','load'],['entry','parse'],['load','parse','stale']]){
    assert.deepEqual(answerChain(graph,path),[])
  }
})
test('draft includes only bounded graph metadata, tests and selected path',()=>{
  const context=buildEvidence({project:'example',generation:'abc',focus:nodes[1],chain:nodes,checks:['核对恢复'],pending:1})
  assert.match(context,/src\/entry.ts:1.*→.*src\/load.ts:2.*→.*src\/parse.ts:3/)
  assert.match(context,/核对恢复/)
  assert.match(context,/abc/)
  assert.ok(!context.includes('SECRET'))
  const long=buildEvidence({project:'example',generation:'abc',focus:nodes[1],chain:Array(900).fill(nodes[0]),checks:[],pending:0})
  assert.ok(long.length<=3200)
  assert.match(long,/截断/)
})
test('followups keep local focus only for references to the selected symbol',()=>{
  assert.ok(refersToNode('删除它会影响什么？'))
  assert.ok(refersToNode('这个函数依赖哪些模块？'))
  assert.ok(!refersToNode('谁调用 loadSessionWorkbench？'))
  assert.ok(!refersToNode('我想找其他文件'))
})

test('an answer survives a crowded upstream graph without fabricating a reverse edge',async()=>{
  const read = async uid=>({symbol:nodes.find(n=>n.uid===uid),
    incoming:uid==='load'?['entry']:[],outgoing:uid==='load'?['parse']:[]})
  const result=await loadCallGraph('load',read,{nodeLimit:2,preferred:['load','parse']})
  assert.equal(result.truncated,true)
  assert.deepEqual(answerChain(result,['load','parse']),nodes.slice(1))
  const filtered=await loadCallGraph('load',read,{direction:'upstream',preferred:['load','parse']})
  assert.deepEqual(answerChain(filtered,['load','parse']),[])
  assert.deepEqual(answerChain(filtered,['entry','load']),nodes.slice(0,2))
})
