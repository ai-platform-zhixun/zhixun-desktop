import { test } from 'node:test'
import assert from 'node:assert/strict'
import { arrange, curve, impactSlice, placeLabels } from '../src/client/graph-layout.ts'

const nodes = Array.from({length: 520}, (_, i) => ({uid:String(i),relativePath:'file'+(i%20),name:'symbol'+i,startLine:1,endLine:2}))
const edges = [[1,0],[2,1],[0,3],[3,0],[0,0]].map(([a,b])=>({sourceUid:String(a),targetUid:String(b)}))
const graph = {nodes:nodes.slice(0,4),edges,focusUid:'0',partial:false,truncated:false}

test('layouts preserve identifiers, fit narrow and wide canvases and give different views', () => {
  for (const [w,h] of [[272,355],[930,600]]) {
    const snapshots = new Set()
    for(const mode of ['cluster','ripple','chord']){
      const context=mode==='ripple'?graph:{...graph,nodes}
      const result=arrange(mode,graph,context,w,h)
      assert.equal(result.positions.size,context.nodes.length)
      assert.deepEqual(result,arrange(mode,graph,context,w,h))
      for(const {x,y} of result.positions.values()) assert.ok(x>=0&&x<=w&&y>=0&&y<=h)
      snapshots.add(JSON.stringify([...result.positions].slice(0,4)))
      if(mode==='ripple'){
        assert.equal(result.positions.get('0').x,w/2)
        assert.equal(result.rings.length,2)
        assert.equal(result.depth.get('2'),2)
      }
    }
    assert.equal(snapshots.size,3)
  }
})
test('recursion, opposing edges and chord controls produce finite curved paths',()=>{
  const a={x:80,y:55},b={x:145,y:120},center={x:160,y:180}
  const forward=curve(a,b),back=curve(b,a)
  assert.notDeepEqual(forward.control,back.control)
  assert.notDeepEqual(forward.control,curve(a,b,center).control)
  for(const c of [forward,back,curve(a,a),curve(a,b,center)]){
    assert.match(c.d,/[QC]/i)
    assert.doesNotMatch(c.d,/NaN|Infinity/)
  }
})
test('impact preview preserves the selected chain outside the sample and the full caller list',()=>{
  const callers=nodes.slice(1).map((symbol,i)=>({symbol,depth:i===518?2:1,next:i===518?'518':'0'}))
  const slice=impactSlice(nodes[0],callers,'519')
  assert.deepEqual(slice.path,['519','518','0'])
  assert.ok(slice.graph.truncated)
  assert.ok(slice.graph.nodes.length<=120)
  assert.ok(slice.graph.edges.some(e=>e.sourceUid==='519' && e.targetUid==='518'))
  assert.equal(callers.length,519)
})

test('labels avoid other nodes, zoom controls and reserve the selected path first',()=>{
  const positions=new Map([['0',{x:340,y:185}],['1',{x:340,y:210}],['2',{x:550,y:260}],['3',{x:260,y:310}]])
  const labels=placeLabels(graph,positions,['2','0'],620,400)
  assert.ok(labels.has('0')&&labels.has('2'))
  for(const {x,y,width} of labels.values()){
    assert.ok(x+width/2<550||y<258)
    for(const p of positions.values())assert.ok(Math.abs(x-p.x)>width/2+8||Math.abs(y-p.y)>21)
  }
})
