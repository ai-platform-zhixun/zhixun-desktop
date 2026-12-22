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
import {acceptTestInstaller} from '../../../apps/desktop/scripts/installer-retention.ts'

const require=createRequire(import.meta.url)
const {chromium}=require('../../../node_modules/.pnpm/playwright@1.61.1/node_modules/playwright')
const root=resolve(import.meta.dirname,'../../..')
const dir=await realpath(join(root,'apps/desktop/.desktop-build/governance-060/delivery'))
const installer=join(dir,'DCE SUPER HARNESS.exe')
const hash=createHash('sha256')
for await(const bytes of createReadStream(installer))hash.update(bytes)
const expected=hash.digest('hex')
const listener=createServer().listen(0,'127.0.0.1')
await once(listener,'listening')
const {port}=listener.address()
await new Promise(done=>listener.close(done))
const endpoint='http://127.0.0.1:'+port
const profile=await mkdtemp(join(dir,'dce-preview-acceptance-governance-'))
const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>!/KEY|TOKEN|PASSWORD|SECRET|^DSH_|^WEKNORA_|^NODE_OPTIONS$|^ELECTRON_RUN_AS_NODE$/i.test(key)))
let runner,browser,output='',page,closed
try{
  runner=spawn(process.execPath,['--import','tsx','apps/desktop/scripts/preview-pilot.ts','--installer',installer,'--preview-root',profile],
    {cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...env,DSH_TELEMETRY_DISABLED:'1',DSH_PREVIEW_DEBUG_PORT:String(port),ZHIXUN_MARKET_URL:'http://127.0.0.1:1'}})
  closed=once(runner,'close')
  runner.stdout.on('data',bytes=>{output+=bytes})
  runner.stderr.on('data',bytes=>{if(/governance|preview root|已有预览/i.test(String(bytes)))console.warn(String(bytes).slice(0,260))})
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
  const entry=drawer.getByRole('button',{name:/数据治理工作台|Data governance/i})
  if(!await entry.isVisible())await drawer.getByRole('button',{name:/^(工作台|Worktable)$/}).click()
  await entry.click()
  const panel=page.locator('.gov')
  await panel.waitFor()
  const click=name=>panel.getByRole('button',{name,exact:true}).first().click()
  const see=text=>panel.getByText(text,{exact:true}).first().waitFor()
  const shot=async name=>{
    if(process.env.ZX_GOV_REPORT)await panel.screenshot({path:join(process.env.ZX_GOV_REPORT,'desktop-'+name+'.png')})
  }
  await see('语料待办')
  await shot('entry')
  await click('公开制度演练')
  await see('确认来源')
  await click('智询助手')
  await click('找出期限和金额')
  await click('定位原文第 2 行')
  await panel.locator('.gv-mark[data-gv-line="2"]').waitFor()
  const composer=panel.getByLabel('给智询助手发消息')
  await composer.fill('查找 交易密码')
  await composer.press('Enter')
  await see('查找 交易密码')
  await shot('chat')
  const session=await page.context().newCDPSession(page)
  try{
    await session.send('Emulation.setDeviceMetricsOverride',{width:1100,height:820,mobile:false,deviceScaleFactor:1})
    await page.emulateMedia({colorScheme:'dark'})
    await page.waitForTimeout(350)
    const overflow=await panel.locator('main,aside').evaluateAll(nodes=>nodes.some(n=>n.scrollWidth>n.clientWidth+2))
    assert.equal(overflow,false)
    await shot('compact')
  }finally{
    await page.emulateMedia({colorScheme:null})
    await session.send('Emulation.clearDeviceMetricsOverride')
    await session.detach()
  }
  await click('返回智询')
  await entry.click()
  await click('智询助手')
  await see('查找 交易密码')
  await click('收起助手')
  console.log('PASS Windows 智询对话、行号定位和关闭重开')
  for(const label of ['确认来源','确认条款','确认评测集','建立演练索引','开始评测'])await click(label)
  await see('待判分')
  await see('仅看异常 0')
  await shot('review')
  for(let i=1;i<=10;i++){
    await click('判对')
    await see('已复核 '+i+' / 10')
  }
  await click('确认验收')
  await click('开通演练查询')
  await see('查询制度')
  await click('返回智询')
  await entry.click()
  await panel.getByPlaceholder('输入制度问题').fill('交易密码泄露的后果谁承担？')
  await click('查询制度')
  await see('第二十六条')
  await shot('answer')
  await click('实库治理')
  await see('未配置 WeKnora')
  await click('公开制度演练')
  await see('查询制度')
  await click('语料库')
  await see('批量导入')
  const seed={name:'test.txt',mimeType:'text/plain',buffer:Buffer.from('第一条 合成样品验收。')}
  await panel.locator('input[multiple]').setInputFiles([seed,{...seed,name:'copy.txt'}])
  await see('已收件 1 份，未导入 1 份')
  await panel.getByLabel('这批语料要检查什么').fill('查找 样品')
  await click('开始检查')
  await see('1 / 1 份命中，共 1 段')
  await shot('evidence')
  await panel.locator('.gv-hit button').click()
  await panel.locator('.gv-paper [data-gv-line="1"].gv-mark').waitFor()
  await click('语料库')
  await click('返回工作区')
  await click('粘贴正文')
  await panel.getByLabel('制度名称').fill('合成仓库值班制度')
  await panel.getByLabel('版本 / 文号').fill('试验版 1')
  await panel.getByLabel('来源记录').fill('仅限模拟验收')
  await panel.locator('#gov-body').fill('第一条 开班登记。\n第 1 页 共 2 页\n第二条 当班复核。\n第 2 页 共 2 页')
  await click('确认来源')
  await see('待处理 2')
  await shot('queue')
  await click('检索预览')
  await panel.locator('.gv-sheet').getByText('开班登记。').waitFor()
  await shot('projection')
  await click('原件')
  await click('智询助手')
  await click('列出待核对段落')
  await click('定位原文第 2 行')
  await panel.locator('.gv-annotated [data-gv-line="2"].gv-mark').waitFor()
  await shot('cleaning')
  await panel.getByText('核对并批量排除 2 个连续页码',{exact:true}).click()
  await click('已逐项核对，排除以上页码')
  await see('待处理 0')
  await see('清洗稿　2 条')
  await click('语料库')
  await shot('library')
  await click('打开 合成仓库值班制度')
  await see('待处理 0')
  await click('撤销上一步')
  await see('待处理 2')
  await panel.getByText('核对并批量排除 2 个连续页码',{exact:true}).click()
  await click('已逐项核对，排除以上页码')
  await see('待处理 0')
  await click('确认清洗稿并处理下一份')
  await see('确认来源')
  await see('test')
  await click('语料库')
  await click('打开 合成仓库值班制度')
  await see('确认评测集')
  await click('公开制度演练')
  await see('查询制度')
  console.log('PASS Windows 语料库、合成收件、成组页码核对、任务续办、撤销和签收')
  console.log('PASS Windows 抽屉、独立主面板、六步演练、回访、条文查询、实库隔离')
}catch(error){
  if(page)console.error('页面状态',await page.locator('.gov').innerText({timeout:1000}).then(s=>s.slice(0,230)).catch(()=>''),await page.locator('.dsh-wt_publishedDrawer').innerText({timeout:1000}).catch(()=>''))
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
await acceptTestInstaller(root,installer,expected)
