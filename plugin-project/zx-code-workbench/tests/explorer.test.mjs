import {test} from 'node:test'
import assert from 'node:assert/strict'
import {networkOf,layoutEngine,runQuery} from '../src/client/network.ts'
const nodes=['entry','load','save'].map((name,i)=>({uid:'src/a.ts#'+name,name,relativePath:'src/a.ts',startLine:i+1,endLine:i+2}))
const graph={nodes,edges:[{sourceUid:nodes[0].uid,targetUid:nodes[1].uid,type:'CALLS'}],focusUid:nodes[0].uid}
test('file definitions and calls remain distinct and filters keep endpoints',()=>{
  const n=networkOf(graph,[])
  assert.equal(n.nodes.length,4)
  assert.equal(n.edges.filter(e=>e.type==='Defines').length,3)
  assert.equal(networkOf(graph,['File']).edges.length,1)
  assert.equal(networkOf(graph,['Calls']).edges.length,3)
  assert.equal(networkOf(graph,['Function']).edges.length,0)
  assert.equal(runQuery(n,'MATCH (n:Function) RETURN n.name, n.filePath LIMIT 2').length,2)
  assert.throws(()=>runQuery(n,'MATCH (n) DELETE n'))
})
test('all three explorer layouts produce finite, distinct, stable coordinates',()=>{
  const n=networkOf(graph,[])
  const layouts=new Set()
  for(const kind of ['force','sequence','radial']){
    const engine=layoutEngine(n,kind)
    for(let i=0;i<90;i++)engine.step()
    const points=engine.positions(730,450)
    assert.equal(points.length,n.nodes.length)
    assert.ok(points.every(p=>p.x>=0&&p.x<=730&&p.y>=0&&p.y<=450))
    layouts.add(JSON.stringify(points))
  }
  assert.equal(layouts.size,3)
})
