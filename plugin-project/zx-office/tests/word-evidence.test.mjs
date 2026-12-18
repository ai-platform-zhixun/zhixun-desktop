import {test} from 'node:test'
import assert from 'node:assert/strict'
import {evidenceRequest,identify,lines,resolveFinding} from '../src/word-evidence.ts'

const original='会议同意按申请范围上线。'
function source(name,text){
  return {name,purpose:identify(name,text),pieces:lines(text).map((p,i)=>({...p,id:name+i}))}
}
const a=source('a','山岚组件试点申请\n项目组申请在 7 个系统试点并申请生产接入。')
const b=source('b','初步讨论\r\n\r\n委员建议 同意上线。\r\n主持人总结  山岚组件本次仅同意在测试环境对 4 个系统开展验证，未批准接入生产环境。\n主持人总结  另一组件本次同意全部上线。')
const c=source('上期范例','上期申请上线')
const response={status:'difference',proposal:'a1',decision:'b2'}
const check=(items,patch={})=>resolveFinding(JSON.stringify({...response,...patch}),items,original)

test('only original sentence and active primary sources go to the model',()=>{
  const request=evidenceRequest(original,[a,b,c],['判断会议决议'])
  assert.deepEqual(Object.keys(request),['system','user'])
  assert.ok(!request.user.includes('上期'))
  assert.equal(JSON.parse(request.user).原句,original)
  const result=check([b,c,a])
  assert.equal(result.replacement,'会议仅同意在测试环境对 4 个系统开展验证，未批准接入生产环境。')
  assert.equal(result.quotes[1].location,'第 4 行')
  assert.equal(result.quotes[0],a.pieces[1])
})
test('proposal alone, conflict, invented references and extra tools never yield an edit',()=>{
  assert.match(check([a]).reason,/缺少/)
  for(const patch of [{decision:'b1'},{decision:'b3'},{decision:'a1'},{decision:'missing'},{proposal:'b2'},
    {status:'missing'},{status:'conflict'},{tool:'replace_selection'},{replacement:'全部上线'}])
    assert.equal(check([a,b],patch).replacement,undefined)
  for(const items of [[a],[a,b,b],[c,b],[a,source('b','主持人总结  山岚组件本次同意上线。')]])
    assert.equal(check(items).replacement,undefined)
  for(const raw of ['{}','{"decision":','null','[]','操作已完成'])assert.equal(resolveFinding(raw,[a,b],original).replacement,undefined)
})
