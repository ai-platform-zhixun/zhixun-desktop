import test from 'node:test'
import assert from 'node:assert/strict'
import { compare, candidate, insufficient } from '../scripts/retrieval-lab.ts'

const clauses=[
  {ref:'第一条',text:'公司收到申请后在五个交易日内批复。'},
  {ref:'第二条',text:'申请人须缴纳设备使用费。'},
  {ref:'第三条',text:'每台设备使用费为人民币九十元。'},
  {ref:'第四条',text:'员工负责保管交易密码。'},
]

test('候选排序后按证据筛选，金额、数量和期限不能混用',()=>{
  assert.ok(insufficient('使用费多少钱？',clauses[1].text))
  assert.equal(insufficient('使用费多少钱？',clauses[2].text),undefined)
  assert.ok(insufficient('最多允许几台设备？',clauses[0].text))
  assert.equal(insufficient('多久能批复？',clauses[0].text),undefined)
  assert.equal(candidate('设备使用费是多少元？',clauses).selected,'第三条')
  assert.equal(candidate('设备使用费是多少元？',clauses.slice(0,2)).selected,'')
})

test('改写只影响检索，不修改证据，显式条号不跨条',()=>{
  assert.equal(candidate('谁负责保管交易口令？',clauses).selected,'第四条')
  assert.equal(candidate('第二条规定使用费多少钱？',clauses).selected,'')
  assert.equal(candidate('第五条',clauses).selected,'')
  assert.equal(clauses[3].text,'员工负责保管交易密码。')
})

test('检索不接触期望答案，改变标签只能影响评分',()=>{
  const questions=[{query:'谁负责保管交易口令？',ref:'第四条',expected:'员工'}]
  const a=compare(clauses,questions)
  const b=compare(clauses,[{...questions[0],ref:'第一条',expected:'另一个答案'}])
  assert.deepEqual(a.rows[0].candidate,b.rows[0].candidate)
  assert.equal(a.summary.candidate.selected,1)
  assert.equal(b.summary.candidate.selected,0)
  assert.equal(b.summary.candidate.negative,0)
})
