import test from 'node:test'
import assert from 'node:assert/strict'
import {makeIndex} from './impact-model.mjs'
function fixture(){
  const nodes=Array.from({length:1450},(_,i)=>({name:'fn'+i,path:'src/group'+i%8+'.ts',line:i+1,kind:'function'}))
  const links=nodes.slice(1).map((_,i)=>[i+1,i])
  return makeIndex({nodes,links:[...links,[1,0],[0,2]],references:[[12,0,'imports']],review:[['fn0','src/group1.ts',9,[]],['fn0','src/group1.ts',6,[0]]]})
}
test('full traversal stays exact when the graph is clipped and has a cycle',()=>{
  const result=fixture().inspect(0,0)
  assert.equal(result.upstream.length,1449)
  assert.equal(result.upstream[0].depth,1)
  assert.equal(result.upstream.at(-1).depth,1449)
  assert.ok(result.view.nodes.length<=750)
  assert.ok(result.view.edges.length<=1800)
})
test('depth, direction, imports and pending matches stay separate',()=>{
  const result=fixture().inspect(0,2)
  assert.deepEqual(result.upstream.map(s=>s.id),[1,2])
  assert.equal(result.review.length,1)
  assert.equal(result.refs[0].id,12)
  assert.equal(result.downstream[0].id,2)
  assert.equal(result.upstream[1].parent,1)
})
