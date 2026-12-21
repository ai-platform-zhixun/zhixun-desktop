import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {createReadStream} from 'node:fs'
import {mkdtemp,realpath,rm} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {createServer} from 'node:net'
import {dirname,join,resolve} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'

const require=createRequire(import.meta.url)
const {chromium}=createRequire(new URL('../../../apps/web/package.json',import.meta.url))('playwright')
const root=resolve(import.meta.dirname,'../../..')
const dir=await realpath(join(root,'apps/desktop/.desktop-build/ontology-013/delivery'))
const installer=join(dir,'DCE SUPER HARNESS.exe')
const hash=createHash('sha256')
for await(const bytes of createReadStream(installer))hash.update(bytes)
const expected=hash.digest('hex')
const listener=createServer().listen(0,'127.0.0.1')
await once(listener,'listening')
const {port}=listener.address()
await new Promise(done=>listener.close(done))
const endpoint='http://127.0.0.1:'+port
const live=process.argv.includes('--live')
if(live)assert.ok(process.env.MIMO_API_KEY,'No MiMo credential')
const profile=await mkdtemp(join(dir,'dce-preview-acceptance-ontology-'))
const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>!/KEY|TOKEN|PASSWORD|SECRET|^DSH_|^WEKNORA_|^NODE_OPTIONS$|^ELECTRON_RUN_AS_NODE$/i.test(key)))
if(live)env.MIMO_API_KEY=process.env.MIMO_API_KEY
let runner,browser,output='',page,closed
try{
  runner=spawn(process.execPath,['--import','tsx','apps/desktop/scripts/preview-pilot.ts','--installer',installer,'--preview-root',profile],
    {cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...env,DSH_TELEMETRY_DISABLED:'1',DSH_PREVIEW_DEBUG_PORT:String(port),ZHIXUN_MARKET_URL:'http://127.0.0.1:1'}})
  closed=once(runner,'close')
  runner.stdout.on('data',bytes=>{output+=bytes})
  runner.stderr.on('data',bytes=>{if(/ontology|preview root|已有预览/i.test(String(bytes)))console.warn(String(bytes).slice(0,260))})
  let skipped=false
  for(let i=0;i<200;i++){
    if(runner.exitCode!==null)throw Error('预览提前退出 '+runner.exitCode)
    const tabs=await fetch(endpoint+'/json/list',{signal:AbortSignal.timeout(1500)}).then(r=>r.json()).catch(()=>[])
    const welcome=tabs.find(t=>t.url.includes('/welcome.html'))
    if(welcome&&!skipped){
      const socket=new WebSocket(welcome.webSocketDebuggerUrl)
      try{
        await once(socket,'open')
        const reply=once(socket,'message',{signal:AbortSignal.timeout(5000)})
        socket.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:"Boolean(document.querySelector('#preview-skip')?.click() ?? document.querySelector('#preview-skip'))"}}))
        skipped=JSON.parse((await reply)[0].data).result?.result?.value
      }finally{socket.close()}
    }
    if(tabs.some(t=>t.url.startsWith('dsh-app://app/')))break
    await wait(500)
  }
  assert.ok(output.toLowerCase().includes(expected),'Installer hash mismatch')
  console.log('SHA256',expected)
  browser=await chromium.connectOverCDP(endpoint)
  for(let i=0;i<120&&!page;i++){
    for(const current of browser.contexts().flatMap(c=>c.pages())){
      if(await current.locator('.dsh-wt_publishedDrawer').count().catch(()=>0))page=current
    }
    if(!page)await wait(400)
  }
  assert.ok(page,'未发现工作台抽屉')
  page.setDefaultTimeout(10000)
  const drawer=page.locator('.dsh-wt_publishedDrawer')
  const entry=drawer.getByRole('button',{name:/业务本体工作台|Business ontology/i})
  if(!await entry.isVisible())await drawer.getByRole('button',{name:/^(工作台|Worktable)$/}).click()
  if(!await entry.isVisible()){
    const more=drawer.getByRole('button',{name:/展开更多|查看更多|显示更多|更多工作台|Show more/})
    if(await more.count())await more.first().click()
  }
  await entry.waitFor()
  await drawer.screenshot({path:join(dir,'drawer.png')})
  await entry.click()
  const panel=page.locator('.zx-onto')
  await panel.waitFor()
  const click=name=>panel.getByRole('button',{name}).first().click()
  const see=text=>panel.getByText(text,{exact:true}).first().waitFor({timeout:50000})
  await see('载入六表样本')
  await see('2 让 AI 归纳')
  await panel.screenshot({path:join(dir,'home.png')})
  await click('连接 PostgreSQL')
  await see('查看可用表')
  await panel.getByLabel('数据库',{exact:true}).fill('demo')
  await panel.getByLabel('只读用户名',{exact:true}).fill('reader')
  await panel.getByRole('dialog').screenshot({path:join(dir,'connection.png')})
  await click('关闭')
  await click('体验 AI 选表')
  await click('查看可用表')
  await panel.getByLabel('orders',{exact:true}).waitFor({timeout:30000})
  const expectModel=async locator=>{
    const alert=panel.getByRole('alert').first()
    await locator.or(alert).first().waitFor({timeout:105000})
    if(!await locator.isVisible())throw Error('Model not ready: '+(await alert.innerText()).slice(0,90))
  }
  if(live){
    const dialog=panel.getByRole('dialog')
    await dialog.getByText(/发送上方目标/).waitFor()
    assert.ok((await dialog.innerText()).includes('mimo-token-plan/mimo-v2.6-flash'),'需要授权的 MiMo 合成样本环境')
    await click('请 AI 推荐')
    await expectModel(panel.getByRole('button',{name:'重新选范围'}))
    await dialog.screenshot({path:join(dir,'live-plan.png')})
    const no=panel.getByRole('button',{name:'否，只选核心表'})
    if(await no.count())await no.click()
  }
  await click('清空选择')
  assert.equal(await panel.getByRole('button',{name:'导入所选表'}).isDisabled(),true)
  for(const table of ['customers','orders'])await panel.getByLabel(table,{exact:true}).check()
  await panel.getByRole('dialog').screenshot({path:join(dir,'tables.png')})
  await click('导入所选表')
  await see('按客户核对订单金额')
  await panel.getByText(/buyer_code、receiver_code/).first().waitFor()
  assert.equal(await panel.getByRole('button',{name:'核对订单归属'}).count(),0)
  if(live){
    await click('请 AI 找疑点')
    await click('请助手提问')
    await expectModel(panel.locator('.zo-option').first())
    await panel.getByRole('dialog').screenshot({path:join(dir,'live-question.png')})
    await panel.locator('.zo-option').first().click()
    await panel.getByText(/已确认的业务规则/).first().waitFor()
    await click('AI 归纳')
    await see('将发送已确认的回答')
    await click('开始归纳')
    await expectModel(panel.getByRole('button',{name:'采纳为草稿'}))
    await panel.getByRole('dialog').screenshot({path:join(dir,'live-review.png')})
    await click('采纳为草稿')
    await click('保存草稿')
    await panel.getByText(/已保存 · 草稿/).first().waitFor()
    console.log('PASS live desktop synthetic selection, question and inference')
  }
  await click('换源')
  await click('载入六表样本')
  await see('核对订单归属')
  await panel.locator('.react-flow__node').first().waitFor()
  await click('使用指南')
  await see('下单的人和收货的人是同一位吗？')
  await click('关闭')
  await click('修改关系与来源')
  await click('返回草稿')
  await panel.getByLabel('业务名称').fill('分摊事件')
  await click('保存草稿')
  await click('核对订单归属')
  await see('订单凭证吻合')
  await click('关闭')
  await panel.getByLabel('购买方关联到客户').selectOption('id')
  await click('保存草稿')
  await click('核对订单归属')
  await see('金额合计正确，客户归属错误')
  await panel.screenshot({path:join(dir,'verification.png')})
  await click('关闭')
  await click('返回会话')
  await entry.click()
  await see('分摊事件')
  assert.equal(await panel.getByLabel('购买方关联到客户').inputValue(),'id')
  console.log('PASS packaged Windows client: drawer, graph, edit, verification and reload')
}catch(error){
  if(page)console.error('页面状态',await page.locator('.zx-onto').innerText({timeout:1000}).then(s=>s.slice(0,230)).catch(()=>''),await page.locator('.dsh-wt_publishedDrawer').innerText({timeout:1000}).catch(()=>''))
  throw error
}finally{
  if(runner&&runner.exitCode===null){
    const pid=Number(/started with Electron PID (\d+)/.exec(output)?.[1])
    if(Number.isSafeInteger(pid)){
      const guard="$p=Get-CimInstance Win32_Process -Filter 'ProcessId="+pid+" AND ParentProcessId="+runner.pid+"'\n"+
        'if ($p -and $p.Name -eq "DCE SUPER HARNESS.exe" -and $p.ExecutablePath -like "*\\DCE-Preview-*\\DCE SUPER HARNESS.exe")'
      const close=command=>execFileSync('powershell.exe',['-NoProfile','-Command',guard+' { '+command+' }'],{windowsHide:true})
      close('[void](Get-Process -Id '+pid+').CloseMainWindow()')
      for(let i=0;i<40&&runner.exitCode===null;i++){
        const exit=page?.getByRole('button',{name:/^(直接退出|Exit)$/}).first()
        if(await exit?.isVisible().catch(()=>false))await exit.click({timeout:1500}).catch(()=>{})
        await wait(200)
      }
      if(runner.exitCode===null)close('Stop-Process -Id '+pid)
    }
  }
  await browser?.close().catch(()=>{})
  if(closed)await closed
  assert.equal(dirname(await realpath(profile)),dir)
  await rm(profile,{recursive:true,force:true,maxRetries:10,retryDelay:400})
}
