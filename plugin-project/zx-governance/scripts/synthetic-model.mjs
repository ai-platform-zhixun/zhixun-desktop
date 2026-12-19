// Developer diagnostic only. Fixed synthetic input, no access to governance records.
import {createRequire} from 'node:module'
import {copyFile,constants,mkdir,mkdtemp,readFile,realpath,rm} from 'node:fs/promises'
import {dirname,join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {hostModel,selectEvidence} from '../src/model.ts'
import {inspectText,extractFields,suggest} from '../src/cleaning.ts'
import {openWorkbench} from '../src/workflow.ts'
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
const triage=process.argv.includes('--triage-proof')
const proof=triage||process.argv.includes('--dialog-proof')
const ctx=new Context()
try{
  await ctx.plugin(runtime)
  await ctx.plugin(adapter,{providers:{[provider]:profile}})
  const model=hostModel({get:key=>key==='llm'?ctx.llm:{currentSelection:()=>({provider,model:'mimo-v2.6-flash'})}})
  const hits=[{ref:'第一条',text:'样品登记后由仓管员保管。'},{ref:'第二条',text:'样品销毁前应经两名复核员签字。'}]
  const signal=AbortSignal.timeout(100000)
  const synthetic='样品室值班规定\n样发〔2026〕3号\n本规定自2026年5月1日起施行。\n第一章 夜间作业\n第一条 仓管员登记。\n第 1 页 共 2 页\n第二条 主管复核。'
  if(!proof){
    const fields=await extractFields(synthetic,model.generate,signal)
    assert.equal(fields.version,'样发〔2026〕3号')
    assert.equal(fields.effective,'2026年5月1日')
    console.log('合成来源提取',fields)
    const adviceLines=await suggest(inspectText(synthetic).lines,model.generate,signal)
    console.log('合成诊断',adviceLines.map(l=>[l.line,l.action]))
    assert.ok(adviceLines.some(l=>l.line===6&&l.action==='exclude'))
    assert.ok(adviceLines.some(l=>l.line===4&&l.action==='context'))
    const value=await selectEvidence(model.generate,'样品销毁前需要多少位复核员签字？',hits,signal)
    assert.equal(value,'第二条')
    console.log('合成问题正确定位第二条')
    assert.equal(await selectEvidence(model.generate,'保管费是多少？',hits,signal),'')
    console.log('无依据的费用问题已拒答')
    const prompt=reviewPrompt({source:{title:'样品管理模拟规范',version:'模拟版',origin:'合成',text:hits.map(h=>h.ref+h.text).join('\n')},questions:[],rows:[]},2)
    const advice=await model.generate('只给出复核建议。',prompt,signal)
    assert.match(advice,/复核员|仓管员/)
    console.log('编题辅助生成有效建议，字数',advice.length)
  }
  const parent=await realpath(tmpdir())
  const root=proof?await mkdtemp(join(parent,'zx-gov-chat-')):undefined
  try{
    if(root)await mkdir(join(root,'zx-governance'))
    const bench=openWorkbench(root?join(root,'zx-governance','work.sqlite'):':memory:',{model:()=>model})
    try{
      let {state}=await bench.run({action:'new'},signal)
      const send=async(action,params)=>{
        const response=await bench.run({action,mode:'remote',task:state.task,revision:state.revision,...params},signal)
        state=response.state
        return response.advice
      }
      if(triage){
        const fixtures=[['样品交接办法（合成）','第一条 交接时应填写记录，见附件一。'],['仪器借用管理（合成）','第一条 仪器借用流程详见附件二。']]
        let recorded
        const check=openWorkbench(':memory:',{model:()=>({id:model.id,generate:async(system,input,signal)=>{
          const output=await model.generate(system,input,signal)
          recorded={system,input,output}
          return output
        }})})
        try{
          const ids=[]
          let current=(await check.run({action:'new'},signal)).state
          for(const [title,text] of fixtures){
            current=(await check.run({action:'collect',mode:'remote',task:current.task,revision:current.revision,
              source:{title,text,origin:'合成测试',version:'合成版'}},signal)).state
            ids.push(current.task)
          }
          const {survey}=await check.run({action:'survey',request:'整理补件清单',ids,ai:true,mode:'remote',task:current.task,revision:current.revision},signal)
          assert.equal(survey.matched,2)
          assert.equal(survey.analyzed,2)
          assert.ok(survey.hits.every(h=>h.raw.includes(h.quote)&&h.advice))
          console.log('通过 · 两份合成制度，真实模型给出逐字引文与补件建议',survey.hits.map(h=>h.advice).join(' / '))
        }finally{check.close()}
        if(process.env.ZX_GOV_REPORT)await inspectSurvey(root,fixtures,recorded)
        await send('collect',{source:{title:'样品室值班规定（合成）',version:'',origin:'合成测试',text:synthetic}})
        await send('prepare',{background:true})
        assert.equal(state.prepared.fields.version,'样发〔2026〕3号')
        assert.equal(state.prepared.fields.effective,'2026年5月1日')
        assert.ok(state.prepared.suggestions.some(s=>s.line===4&&s.action==='context'))
        assert.ok(state.prepared.suggestions.some(s=>s.line===6&&s.action==='exclude'))
        assert.equal(state.source.version,'')
        assert.equal(state.step,0)
        console.log('通过 · 真实模型预审合成件，核对文号、施行日、章节限定和页码，无自动填写或确认')
      }else{
        await send('collect',{source:{title:'合成样品管理',version:'模拟版',origin:'合成测试',text:hits.map(h=>h.ref+' '+h.text).join('\n')}})
        const first=await send('assist',{request:'本条在销毁前要求谁签字？只回答人员和人数。',line:2})
        assert.match(first,/复核员/)
        const next=await send('assist',{request:'继续上一问，哪句话能证明你说的人数？用「」逐字引用完整原句，不要其他解释。'})
        assert.match(next,/两名复核员/)
        assert.ok(state.thread.at(-1).lines.includes(2),'追问未返回可核实的逐字引文')
        assert.equal(state.step,0)
        console.log('通过 · 固定合成材料，真实模型连续追问、逐字引文回链、无自动确认')
      }
    }finally{bench.close()}
    if(root)await inspectSavedDialog(root)
    // Explicit export of a newly generated synthetic fixture only. Never open an employee DB.
    if(root&&triage&&process.env.ZX_GOV_REPORT&&process.argv.includes('--seed-new')){
      const output=join(process.env.ZX_GOV_REPORT,'preview','zx-governance')
      await mkdir(output,{recursive:true})
      await copyFile(join(root,'zx-governance','work.sqlite'),join(output,'work.sqlite'),constants.COPYFILE_EXCL)
      console.log('已保存仅含合成材料的预审样本，演练环境保持离线')
    }
  }finally{
    if(root&&dirname(await realpath(root))===parent)await rm(root,{recursive:true,force:true})
  }
}finally{await ctx.fiber.dispose()}

// Reopen recorded turns offline. The browser never gets an external model connection.
async function inspectSavedDialog(root){
  const {preview}=await import('./dev.mjs')
  const {chromium}=createRequire(import.meta.url)('../../../node_modules/.pnpm/playwright@1.61.1/node_modules/playwright')
  const app=await preview(resolve(import.meta.dirname,'..'),root)
  let browser
  try{
    const executablePath=process.env.CHROME_PATH||join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-win64/chrome-headless-shell.exe')
    browser=await chromium.launch({executablePath})
    const page=await browser.newPage({viewport:{width:1360,height:900}})
    page.setDefaultTimeout(5000)
    await page.goto(app.url)
    const click=name=>page.getByRole('button',{name,exact:true}).first().click()
    if(triage){
      await page.getByText('原文中的候选值',{exact:true}).waitFor()
      if(process.env.ZX_GOV_REPORT)await page.screenshot({path:join(process.env.ZX_GOV_REPORT,'model-intake.png')})
      await click('填入版本 / 文号')
      await click('填入施行日期')
      await click('确认来源')
      await page.getByText('采用建议并预览',{exact:true}).waitFor()
      await page.locator('.gv-queue [aria-pressed=true][aria-label="复核第 4 行"]').waitFor()
      assert.equal(await page.getByLabel('复核理由').inputValue(),'')
      if(process.env.ZX_GOV_REPORT)await page.screenshot({path:join(process.env.ZX_GOV_REPORT,'model-cleaning.png'),animations:'disabled'})
      console.log('通过 · 重新打开后复用候选字段、优先复核章节限定、保留人工判断')
      return
    }
    await click('智询助手')
    await page.locator('.gv-turn').nth(1).getByRole('button',{name:'定位原文第 2 行'}).click()
    await page.locator('.gv-paper .gv-mark[data-gv-line="2"]').waitFor()
    await page.getByText('0 / 6',{exact:true}).waitFor()
    await page.getByText('本机规则 · 模型未连接',{exact:true}).waitFor()
    if(process.env.ZX_GOV_REPORT)await page.screenshot({path:join(process.env.ZX_GOV_REPORT,'model-history.png')})
    console.log('通过 · 模型断开后重开并从第二轮引文定位原件')
  }finally{
    await browser?.close()
    await app.close()
  }
}

// Offline rendering of the fixed probe. Never forward anything from a browser to MiMo.
async function inspectSurvey(parent,fixtures,recorded){
  const {preview}=await import('./dev.mjs')
  const {chromium}=createRequire(import.meta.url)('../../../node_modules/.pnpm/playwright@1.61.1/node_modules/playwright')
  const expected=JSON.parse(recorded.input)
  const host={
    agentDefaultModel:{currentSelection:()=>({model:'fixed-replay',provider:'dce-litellm'})},
    llm:{async *stream({messages,system}){
      const {request,evidence}=JSON.parse(messages[0].content[0].text)
      assert.equal(system,recorded.system)
      assert.equal(request,expected.request)
      assert.deepEqual(evidence,expected.evidence)
      const text=recorded.output
      yield {type:'text-delta',index:0,text}
      yield {type:'finish',index:0,reason:{kind:'stop'}}
    }}
  }
  const app=await preview(resolve(import.meta.dirname,'..'),join(parent,'survey'),0,{port:1,key:'local-replay',host})
  let browser
  try{
    const executablePath=process.env.CHROME_PATH||join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-win64/chrome-headless-shell.exe')
    browser=await chromium.launch({executablePath})
    const page=await browser.newPage({viewport:{width:1360,height:920}})
    page.setDefaultTimeout(8000)
    const click=name=>page.getByRole('button',{name,exact:true}).first().click()
    await page.goto(app.url)
    await page.locator('input[multiple]').setInputFiles(fixtures.toReversed().map(([name,text])=>({name:name+'.txt',mimeType:'text/plain',buffer:Buffer.from(text)})))
    await page.getByText('已收件 2 份，未导入 0 份',{exact:true}).waitFor()
    await click('企业 AI 分析')
    await click('整理补件清单')
    await page.getByText(/AI 已补充 2 条意见/).waitFor()
    assert.equal(await page.locator('.gv-hit mark').count(),2)
    await page.mouse.move(0,0)
    await page.screenshot({path:join(process.env.ZX_GOV_REPORT,'model-survey.png'),animations:'disabled'})
    const download=page.waitForEvent('download')
    await click('导出复核清单')
    await (await download).saveAs(join(process.env.ZX_GOV_REPORT,'合成制度补件清单.txt'))
    console.log('通过 · 合成摘录离线回放，核对两处引文与导出的补件清单')
  }finally{
    await browser?.close()
    await app.close()
  }
}
