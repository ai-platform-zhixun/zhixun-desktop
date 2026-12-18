// Developer diagnostic only. Fixed synthetic input, no access to governance records.
import {createRequire} from 'node:module'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {hostModel,selectEvidence} from '../src/model.ts'
import {reviewPrompt} from '../src/shared.ts'

const cli=createRequire(new URL('../../../apps/cli/package.json',import.meta.url))
const {load}=cli('js-yaml')
const {Context}=await import(pathToFileURL(cli.resolve('@deepseek-ai/cordis')))
const {default:runtime}=await import(pathToFileURL(cli.resolve('@deepseek-ai/dsh-llm')))
const adapter=await import(pathToFileURL(cli.resolve('@deepseek-ai/dsh-llm-pi-ai')))
const patch=load(await readFile(new URL('../../../apps/desktop/resources/desktop-pilot.patch.yml',import.meta.url),'utf8'))
const provider='mimo-token-plan'
const profile=patch.find(p=>p.id==='llm-pi-ai').config.providers[provider]
assert.equal(profile.baseURL,'https://token-plan-cn.xiaomimimo.com/v1')
assert.ok(process.env[profile.apiKeyEnv],'Missing development key')
const ctx=new Context()
try{
  await ctx.plugin(runtime)
  await ctx.plugin(adapter,{providers:{[provider]:profile}})
  const model=hostModel({get:key=>key==='llm'?ctx.llm:{currentSelection:()=>({provider,model:'mimo-v2.6-flash'})}})
  const hits=[{ref:'第一条',text:'样品登记后由仓管员保管。'},{ref:'第二条',text:'样品销毁前应经两名复核员签字。'}]
  const signal=AbortSignal.timeout(100000)
  const value=await selectEvidence(model.generate,'样品销毁前需要多少位复核员签字？',hits,signal)
  assert.equal(value,'第二条')
  console.log('合成问题正确定位第二条')
  assert.equal(await selectEvidence(model.generate,'保管费是多少？',hits,signal),'')
  console.log('无依据的费用问题已拒答')
  const prompt=reviewPrompt({source:{title:'样品管理模拟规范',version:'模拟版',origin:'合成',text:hits.map(h=>h.ref+h.text).join('\n')},questions:[],rows:[]},2)
  const advice=await model.generate('只给出复核建议。',prompt,signal)
  assert.match(advice,/复核员|仓管员/)
  console.log('编题辅助生成有效建议，字数',advice.length)
}finally{await ctx.fiber.dispose()}
