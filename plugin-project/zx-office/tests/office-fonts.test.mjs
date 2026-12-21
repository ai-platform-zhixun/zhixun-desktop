import test from 'node:test'
import assert from 'node:assert/strict'
import {editorFonts,fontAsset,fontStyle,isOfficeCjkFont} from '../src/office-fonts.ts'

test('only a host with bundled fonts adds HarmonyOS Sans SC and preserves system faces',()=>{
  const system=['SimSun','Noto Sans CJK SC']
  assert.equal(editorFonts(system,false),system)
  assert.deepEqual(editorFonts(null,true),['HarmonyOS Sans SC'])
  assert.deepEqual(editorFonts(system,true),['HarmonyOS Sans SC',...system])
  assert.equal(editorFonts(['harmonyos sans sc'],true).length,1)
  assert.equal(fontStyle(false),'')
})

test('two local faces use fixed authenticated URLs without exposing arbitrary files',()=>{
  const style=fontStyle(true)
  for(const [name,weight] of [['Regular',400],['Bold',700]]){
    assert.match(style,new RegExp('font-weight:'+weight))
    const url='/__office-fonts/'+name+'.ttf'
    assert.ok(style.includes(url))
    assert.equal(fontAsset(url),'HarmonyOS_Sans_SC_'+name+'.ttf')
  }
  for(const path of ['/__office-fonts/../foo','/__office-fonts/LICENSE.txt','/__office-fonts/Regular.ttf/other']){
    assert.equal(fontAsset(path),undefined)
  }
})

test('Word recognizes the Chinese family for layout and the DOCX East Asian font slot',()=>{
  for(const name of ['HarmonyOS Sans SC','harmonyos sans sc','HarmonyOS Sans SC Bold']){
    assert.ok(isOfficeCjkFont(name))
  }
  for(const name of ['HarmonyOS Sans','Arial','HarmonyOS Sans SC Latin']){
    assert.equal(isOfficeCjkFont(name),false)
  }
})
