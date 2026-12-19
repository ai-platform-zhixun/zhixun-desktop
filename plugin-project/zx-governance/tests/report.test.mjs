import assert from 'node:assert/strict'
import test from 'node:test'
import {qualityReport} from '../scripts/quality-report.ts'

const q={query:'谁管理？',ref:'第一条',answeredRef:'第一条',hits:[{ref:'第一条',text:'仓管员。'}],expected:'仓管员',correct:null}
const negative={...q,ref:'',query:'[费用](https://example.com) | <img>',expected:'无依据'}
const sample={scope:'pilot',source:'合成',version:'1',fingerprint:'a'.repeat(64),rows:[q,negative],metrics:{refusal:1}}

test('报告按行复算，区分选条和判分，外来文本不能插入 Markdown 或 HTML',()=>{
  const text=qualityReport(sample)
  assert.match(text,/应拒未拒/)
  assert.match(text,/待复核 2 题/)
  assert.match(text,/无依据拒答.*0 \/ 1/)
  assert.doesNotMatch(text,/\[费用\]|<img>|可投产/)
  assert.match(qualityReport({...sample,rows:[{...q,correct:false}]}),/人工判错/)
})
test('非法引用、伪造判对及重复样本不会被记入报告',()=>{
  for(const rows of [[{...q,hits:[]}],[{...negative,correct:true}],[q,q],[]]){
    assert.throws(()=>qualityReport({...sample,rows}))
  }
})
