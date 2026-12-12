import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHistory, recordChange, moveHistory, restoreColors } from '../src/client/app/canvasHistory.ts'
import { rankedColors } from '../src/client/components/charts/rankedColors.ts'

const start = { id: 'a', pages: [{ id: 'p', blocks: [{id: 'bar', props: {orientation:'horizontal'}, style: {}}, {id:'table', height: 300}] }] }
const changed = structuredClone(start)
Object.assign(changed.pages[0].blocks[0].props, {highlightTop: 2, highlightColor: '#dc2626'})
const after = structuredClone(changed)
after.pages[0].blocks[1].height = 340
after.pages[0].blocks[0].props.showGrid = true
after.interactions = [{id:'link'}]

test('manual changes, selective color restore and later redo preserve unrelated work', () => {
  const h = recordChange(recordChange(createHistory(), start, changed), changed, after)
  const restored = restoreColors(h,after,'p',['bar'])
  assert.deepEqual(restored.doc.pages[0].blocks[0].props, {orientation:'horizontal',showGrid:true})
  assert.equal(restored.doc.pages[0].blocks[1].height,340)
  assert.equal(restored.doc.interactions[0].id,'link')
  const next = recordChange(h,after,restored.doc)
  const undo = moveHistory(next,'undo')
  assert.equal(undo.doc,after)
  assert.equal(moveHistory(undo.history,'redo').doc,restored.doc)
  assert.equal(moveHistory(recordChange(undo.history,after,start),'redo'),undefined)
  assert.equal(restoreColors(h,after,'p',['table']).doc,undefined)
  const other = structuredClone(after)
  other.pages[0].blocks[0].props.highlightColor='#eeeeee'
  assert.equal(restoreColors(h,other,'p',['bar']).conflict,true)
})
test('highlight follows values through sort and resolves ties by label', () => {
  assert.deepEqual([...rankedColors(['3','1','2','4'],[2.35,3,6.53,8.24],{highlightTop:2,highlightColor:'#dc2626'}).keys()],[3,2])
  assert.deepEqual([...rankedColors(['b','a'],[3,3],{highlightTop:1}).keys()],[1])
  assert.equal(rankedColors(['a'],[1],{}).size,0)
})
