import {preview} from './dev.mjs'
import {randomUUID} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import {once} from 'node:events'
import {createRequire} from 'node:module'
import {mkdtemp,rm,realpath,readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {tmpdir} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import assert from 'node:assert/strict'

const {chromium}=createRequire(import.meta.url)('../../../node_modules/.pnpm/playwright@1.61.1/node_modules/playwright')
const executablePath=process.env.CHROME_PATH||join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-win64/chrome-headless-shell.exe')
const questions=Array.from({length:25},(_,i)=>({
  query:'样本 '+(i+1)+(i>=20?' 收费标准是多少？':i%2?' 销毁需要几人签字？':' 谁负责保管？'),
  ref:i>=20?'':i%2?'第二条':'第一条',expected:'人工判分点 '+i
}))
const key=randomUUID()
const errors=[],searches=[],advice=[]
const document={id:'mock-doc',type:'manual',knowledge_base_id:'mock-kb',parse_status:'completed',metadata:{}}
const kb='/api/v1/knowledge-bases/mock-kb'
let writes=0,rerun=false
const hold=Promise.withResolvers()
const started=Promise.withResolvers()
const preflight=Promise.withResolvers()
const server=createServer(async(req,res)=>{
  try{
    assert.equal(req.headers['x-api-key'],key)
    let raw=''
    req.setEncoding('utf8')
    for await(const part of req)raw+=part
    const body=raw?JSON.parse(raw):{}
    let data
    if(req.url===kb)data={id:'mock-kb',name:'本机合成验收库'}
    else if(req.url===kb+'/knowledge/manual'){
      writes++
      assert.equal(body.status,'publish')
      assert.doesNotMatch(body.content,/样本|人工判分点|仓发|页首文号/)
      document.metadata={content:body.content,status:'publish'}
      data=document
    }else if(req.url==='/api/v1/knowledge/mock-doc')data=document
    else if(req.url===kb+'/hybrid-search'){
      assert.deepEqual(body.knowledge_ids,['mock-doc'])
      assert.equal(body.match_count,5)
      searches.push(body.query_text)
      if(searches.length===3){started.resolve();await hold.promise}
      data=[{knowledge_id:'mock-doc',score:1,content:document.metadata.content}]
    }else throw Error('未预期的候选库请求')
    res.setHeader('content-type','application/json')
    res.end(JSON.stringify({success:true,data}))
  }catch(e){errors.push(e.message);res.writeHead(500).end()}
})
const host={
  agentDefaultModel:{currentSelection:()=>({model:'mock-only',provider:'dce-litellm'})},
  llm:{async *stream({messages,system}){
    const input=messages[0].content[0].text
    let text
    if(system.startsWith('提取制度登记字段')){
      if(input.includes('检查门窗'))await preflight.promise
      text=JSON.stringify({version:'仓发〔2026〕1号',effective:'虚构日期'})
    }else if(system.startsWith('你是制度原文校对员')){
      text=JSON.stringify([{line:1,action:'meta',reason:'页首文号'}])
    }else if(system.startsWith('复核制度摘录')){
      assert.equal(JSON.parse(input).evidence.length,1)
      text=JSON.stringify([{item:1,quote:'检查门窗',advice:'核实值班范围'}])
    }else if(system.startsWith('仅做数据质量分析')){
      if(input.includes('这一行需要入库吗'))text='模拟逐段答复'
      else{
      advice.push(input)
      text='模拟助手已复核第 '+advice.length+' 步'
      }
    }else{
      const {query,candidates}=JSON.parse(input)
      if(input.includes('人工判分点')||candidates.length!==2)errors.push('选条输入不合规')
      text=/收费/.test(query)?'0':/销毁/.test(query)?'2':'1'
      if(!rerun && /^样本 (2|21) /.test(query))text='1'
    }
    yield {type:'text-delta',index:0,text}
    yield {type:'finish',index:0,reason:{kind:'stop'}}
  }}
}
const parent=await realpath(tmpdir())
const profile=await mkdtemp(join(parent,'zx-gov-http-'))
let app,browser,page
try{
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  app=await preview(resolve(import.meta.dirname,'..'),profile,0,{port:server.address().port,key,host})
  browser=await chromium.launch({executablePath})
  page=await browser.newPage({viewport:{width:1360,height:900}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(!r.url().startsWith(app.url+'/'))errors.push(r.url())})
  page.on('dialog',dialog=>dialog.accept())
  page.setDefaultTimeout(7000)
  const click=name=>page.getByRole('button',{name,exact:true}).first().click()
  const see=text=>page.getByText(text,{exact:true}).first().waitFor()
  const assist=async step=>{
    if(!await page.locator('.gov aside').isVisible())await click('智询助手')
    await click('请 AI 复核')
    await see('模拟助手已复核第 '+step+' 步')
  }
  await page.goto(app.url)
  await see('语料待办')
  await page.getByRole('checkbox').check()
  await page.locator('input[multiple]').setInputFiles([
    {name:'另一份.txt',mimeType:'text/plain',buffer:Buffer.from('第一条 先登记。')},
    {name:'合成预审.txt',mimeType:'text/plain',buffer:Buffer.from('仓发〔2026〕1号\n第一条 检查门窗。')}])
  await see('停止 AI 预审')
  await page.getByLabel('筛选语料').locator('option').filter({hasText:'全部 2'}).waitFor({state:'attached'})
  await click('打开 另一份')
  await see('确认来源')
  assert.equal(await page.getByLabel('制度名称').inputValue(),'另一份')
  await click('语料库')
  await click('打开 合成预审')
  await see('企业 AI 预审中，可继续核对原件')
  assert.equal(await page.getByRole('button',{name:'AI 提取登记项'}).count(),0)
  await page.getByLabel('来源记录').fill('复核中草稿')
  preflight.resolve()
  await see('填入版本 / 文号')
  assert.equal(await page.getByLabel('来源记录').inputValue(),'复核中草稿')
  await click('保存草稿')
  await see('保存语料草稿')
  await click('语料库')
  await click('企业 AI 分析')
  await page.getByLabel('这批语料要检查什么').fill('查找 门窗')
  await click('开始检查')
  await page.getByText('核实值班范围').first().waitFor()
  await click('返回工作区')
  console.log('通过 · 整批先收齐、按问题排序、后台预审、跨件操作、前台草稿保留')
  await click('打开 合成预审')
  await click('填入版本 / 文号')
  await page.getByLabel('来源记录').fill('合成试验')
  await click('确认来源')
  await see('采用建议并预览')
  await page.getByLabel('追问当前段落').fill('这一行需要入库吗')
  await click('发送问题')
  await page.locator('.gv-review-pane').getByText('模拟逐段答复',{exact:true}).waitFor()
  assert.equal(await page.getByLabel('复核理由').inputValue(),'')
  await see('待处理 1')
  await click('新建治理任务')
  await see('WeKnora 已配置')
  await page.getByLabel('制度名称').fill('模拟仓库规定')
  await page.getByLabel('版本 / 文号').fill('合成版 1')
  await page.getByLabel('来源记录').fill('仅供测试')
  await page.locator('#gov-body').fill('仓发〔2026〕1号\n第一条 仓管员负责保管。\n第二条 销毁需要两人签字。')
  await click('智询助手')
  const chat=page.getByLabel('给智询助手发消息')
  await chat.fill('提取登记项')
  await chat.press('Enter')
  await click('填入版本 / 文号')
  assert.equal(await page.getByLabel('版本 / 文号').inputValue(),'仓发〔2026〕1号')
  assert.equal(await page.getByLabel('施行日期（选填）').inputValue(),'')
  await assist(1)
  await click('确认来源')
  await see('确认清洗稿')
  await chat.fill('逐行诊断')
  await click('发送')
  await page.locator('.gv-thread .gv-ref').first().click()
  await page.locator('.gv-annotated [data-gv-line="1"].gv-mark').waitFor()
  await click('采用建议并预览')
  await see('待处理 1')
  assert.equal(await page.getByLabel('复核理由').inputValue(),'')
  await page.getByLabel('复核理由').fill('核对页首文号')
  await click('保存并看下一项')
  await see('待处理 0')
  await assist(2)
  await click('确认清洗稿')
  await page.locator('input[accept=".json"]').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(questions))})
  await see('25 道题 · 5 道拒答')
  await assist(3)
  await click('确认评测集')
  await see('查看授权库')
  await assist(4)
  await click('查看授权库')
  await click('写入候选库')
  await click('检查解析状态')
  await see('文档 mock-doc · 已解析')
  await click('确认入库')
  await click('开始评测')
  await Promise.race([started.promise,wait(7000,null,{ref:false}).then(()=>{throw Error('未进入第三题')})])
  await click('暂停评测')
  await see('本题完成后暂停')
  hold.resolve()
  await see('继续评测')
  await page.reload()
  await see('已测 3 / 25')
  await click('继续评测')
  await see('重新评测')
  assert.deepEqual(searches,questions.map(q=>q.query))
  await see('仅看异常 2')
  await assist(5)
  assert.match(advice[4],/应拒未拒/)
  assert.match(advice[4],/选错条款/)
  rerun=true
  await click('重新评测')
  await see('改善 2 · 退步 0 · 持平 23 · 不可比 0')
  await see('已复核 0 / 25')
  for(let i=1;i<=25;i++){
    await click('判对')
    await see('已复核 '+i+' / 25')
  }
  await click('确认验收')
  await click('开通本版查询')
  await see('查询制度')
  const ask=async q=>{
    await page.getByPlaceholder('输入制度问题').fill(q)
    await click('查询制度')
  }
  await ask('销毁需要几人签字？')
  await see('第二条')
  await assist(6)
  assert.match(advice[5],/销毁需要几人签字/)
  await ask('收费标准是什么？')
  await see('本版资料没有足够依据，请转人工核实。')
  const download=page.waitForEvent('download')
  await click('导出评测记录')
  const raw=await readFile(await (await download).path(),'utf8')
  assert.ok(!raw.includes(key))
  const report=JSON.parse(raw)
  assert.deepEqual(report.delta.improved,[1,20])
  assert.equal(report.rows.length,25)
  assert.ok(report.rows.every(r=>r.correct===true))
  document.metadata.content+='未经确认的修订'
  await ask('谁负责保管？')
  await page.getByRole('alert').filter({hasText:'撤回验收'}).waitFor()
  await see('3 / 6')
  assert.equal(await page.getByRole('button',{name:'查询制度'}).count(),0)
  assert.equal(writes,1)
  assert.equal(searches.length,53)
  assert.deepEqual(errors,[])
  console.log('通过 · 模拟 WeKnora HTTP、六阶段模拟模型辅助、第三题暂停重开、25 题续跑、重测、导出、改版撤回，共写入 1 次、检索 53 次')
}catch(error){
  console.error(errors,await page?.locator('.gov').innerText({timeout:800}).then(s=>s.slice(0,250)).catch(()=>''))
  throw error
}finally{
  hold.resolve()
  server.close()
  server.closeAllConnections()
  preflight.resolve()
  await browser?.close()
  await app?.close()
  const actual=await realpath(profile)
  assert.ok(actual===profile && dirname(actual)===parent)
  await rm(actual,{recursive:true,force:true})
}
