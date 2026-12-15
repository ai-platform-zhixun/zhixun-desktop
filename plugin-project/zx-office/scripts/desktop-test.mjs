/** Isolated Windows acceptance of the versioned installer, using only a synthetic contract. */
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { createReadStream } from 'node:fs'
import { copyFile, mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { dirname, join, resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { wordVerificationMs } from './writing.mjs'
import { version } from './version.mjs'
import { nativePicker } from './history-test.mjs'

const root = resolve(import.meta.dirname,'../../..')
const lab = resolve(root,'../KnowWork-research')
const {chromium} = createRequire(join(lab,'GenOffice-KW/package.json'))('playwright')
const dir = await realpath(process.argv.includes('--published') ? join(root,'dist/dce-super-harness') :
  join(root,'apps/desktop/.desktop-build/zx-office-'+version,'unsigned-artifacts'))
const installer = join(dir,'DCE SUPER HARNESS.exe')
const demo=process.argv.includes('--demo')
const review=process.argv.includes('--review')
const showReview=review&&process.argv.includes('--show')
const evidence=resolve(import.meta.dirname,'../.evidence')
assert.ok(!(review&&demo),'Select either a saved review or a new live demo')
const live = demo || process.argv.includes('--live')
if (live) assert.ok(process.env.MIMO_API_KEY,'No MiMo credential')
async function digest() {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(installer)) hash.update(chunk)
  return hash.digest('hex')
}
const expected = await digest()
const socket = createServer().listen(0,'127.0.0.1')
await once(socket,'listening')
const {port} = socket.address()
await new Promise(resolve=>socket.close(resolve))
const endpoint = 'http://127.0.0.1:'+port
const profile = await mkdtemp(join(dir,'dce-preview-acceptance-office-'))
let runner, browser, page, exited
let output = ''
try {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    !/KEY|TOKEN|SECRET|PASSWORD|^DSH_|^NODE_OPTIONS$|^ELECTRON_RUN_AS_NODE$/i.test(key)))
  if (live) env.MIMO_API_KEY = process.env.MIMO_API_KEY
  runner = spawn(process.execPath,['--import','tsx','apps/desktop/scripts/preview-pilot.ts',
    '--installer',installer,'--preview-root',profile],{cwd:root,windowsHide:true,
    stdio:['ignore','pipe','pipe'],env:{...env,DSH_TELEMETRY_DISABLED:'1',DSH_PREVIEW_DEBUG_PORT:String(port)}})
  exited = once(runner,'close')
  runner.stdout.on('data',data=>{output += data})
  runner.stderr.resume()
  for (let i=0;i<150;i++) {
    if (runner.exitCode !== null) throw Error('Preview launch failed, exit '+runner.exitCode)
    if (await fetch(endpoint+'/json/version',{signal:AbortSignal.timeout(800)}).then(r=>r.ok,()=>false)) break
    await wait(400)
  }
  assert.ok(output.toLowerCase().includes(expected))
  console.log('Installer SHA256',expected)
  browser = await chromium.connectOverCDP(endpoint)
  const engine = join(profile,'local-data/profile/zx-office/word-preview')
  const file = demo||showReview ? join(evidence,(demo?'同写演示-':'修订详情-')+Date.now()+'.docx') : join(profile,'contract.docx')
  await mkdir(engine,{recursive:true})
  if(demo||review){
    await writeFile(join(engine,'app-settings.json'),JSON.stringify({authorName:'人工编辑',mcpEnabled:false,mcpBackground:false}))
    console.log('Demo',port,file)
  }
  if(review){
    const {copyReviewSample}=await import('./review-test.mjs')
    await copyReviewSample(evidence,file)
  }else await copyFile(join(lab,'DualWriteLab/word-run-q6UhC4/original.docx'),file)
  await writeFile(join(engine,'recent.json'),JSON.stringify([file]))
  for (let i=0;i<100&&!page;i++) {
    for (const p of browser.contexts().flatMap(c=>c.pages())) {
      const skip=p.locator('#preview-skip,#skip-key').first()
      if (await skip.isVisible().catch(()=>false)) await skip.click().catch(()=>{})
      if (await p.locator('.dsh-wt_publishedDrawer').count().catch(()=>0)) page=p
    }
    if (!page) await wait(400)
  }
  assert.ok(page,'Missing worktable')
  page.setDefaultTimeout(20000)
  const drawer=page.locator('.dsh-wt_publishedDrawer')
  const entry=drawer.getByRole('button',{name:/文档工作台|Document workbench/})
  if (!await entry.isVisible()) await drawer.getByRole('button',{name:/^(工作台|Worktable)$/}).click()
  const icon=entry.locator('.dsh-wt_publishedIcon')
  const captureIcon=async (label,locator)=>{
    await icon.locator('svg').waitFor()
    assert.equal(await icon.locator('img').count(),0)
    const dimensions=await icon.evaluate(el=>{
      const svg=el.querySelector('svg')
      const outer=el.getBoundingClientRect()
      const inner=svg.getBoundingClientRect()
      return {width:inner.width,height:inner.height,fits:inner.width<=outer.width&&inner.height<=outer.height,
        lines:svg.querySelectorAll('path[stroke]').length}
    })
    assert.deepEqual(dimensions,{width:20,height:20,fits:true,lines:1})
    await locator.screenshot({path:join(import.meta.dirname,'../.evidence/drawer-'+version+'-'+label+'.png')})
  }
  await entry.waitFor()
  if(process.argv.includes('--drawer')){
    for(const colorScheme of ['light','dark']){
      await page.emulateMedia({colorScheme})
      await page.waitForTimeout(450)
      await captureIcon(colorScheme,drawer)
    }
    await page.emulateMedia({colorScheme:'light'})
    const toggle=page.getByRole('button',{name:/^(收起侧边栏|收起侧栏|Collapse sidebar)$/i}).first()
    await toggle.click()
    await page.waitForTimeout(550)
    if(await entry.isVisible()){
      await captureIcon('rail',entry)
      console.log('PASS collapsed document icon')
    }else console.log('Sidebar hidden by desktop shell')
    await page.getByRole('button',{name:/^(打开侧边栏|展开侧边栏|展开侧栏|Open sidebar|Expand sidebar)$/i}).first().click()
    await page.waitForTimeout(550)
    await entry.waitFor()
    console.log('PASS expanded document icon, light and dark')
  }
  assert.equal(await drawer.getByRole('button',{name:/^(Excel|PPT) (工作台|workbench)$/}).count(),0)
  const home=async()=>{
    if(!await entry.isVisible())await drawer.getByRole('button',{name:/^(工作台|Worktable)$/}).click()
    await entry.click()
    await page.getByRole('button',{name:'文档首页',exact:true}).click()
  }
  if(process.argv.includes('--slides')){
    await home()
    await page.getByRole('button',{name:'新建 PPT 演示文稿'}).click()
    const {verifySlides}=await import('./slides-test.mjs')
    await verifySlides({page,out:resolve(import.meta.dirname,'../.evidence'),live})
    const back=page.locator('.zx-slides').getByRole('button',{name:'返回智询'})
    await back.click()
    await page.locator('.zx-slides-frame').waitFor({state:'hidden'})
    if(!await entry.isVisible())await drawer.getByRole('button',{name:/^(工作台|Worktable)$/}).click()
    await entry.click()
    await page.locator('.zx-slides .zx-book-title').filter({hasText:'3 / 3'}).waitFor()
    await back.click()
    if(!await entry.isVisible())await drawer.getByRole('button',{name:/^(工作台|Worktable)$/}).click()
    console.log('PASS desktop PPT, retained deck and page on return')
  }
  if(process.argv.includes('--sheets')){
    await page.addInitScript(()=>{if(location.pathname==='/sheets/')window.__genofficeDebugHooks=true})
    let created=false
    const show=async()=>{
      if(created){
        if(!await entry.isVisible())await drawer.getByRole('button',{name:/^(工作台|Worktable)$/}).click()
        await entry.click()
      }else{
        await home()
        await page.getByRole('button',{name:'新建 Excel 工作簿'}).click()
        created=true
      }
      await page.locator('.zx-book-title').filter({hasText:/xlsx/i}).waitFor({timeout:35000})
    }
    await show()
    const sheet=page.frameLocator('.zx-sheets-frame')
    const grid=sheet.locator('#univer-container')
    const action=name=>page.locator('.zx-sheets').getByRole('button',{name,exact:true}).click()
    assert.match(await sheet.locator('.ai-panel-title').innerText(),/智询/)
    const name='desktop-'+Date.now()+'.xlsx'
    const target=resolve(import.meta.dirname,'../.evidence',name)
    await grid.evaluate(()=>{
      const ws=window.__genofficeDebug.univerAPI.getActiveWorkbook().getActiveSheet()
      ws.getRange('A1:C2').setValues([['编号','数量','金额'],['ZX-DESK',4,'=B2*20']])
      ws.getRange('A2:B2').activate()
    })
    await page.locator('.zx-book-title').getByText('A2:B2').waitFor()
    await action('返回智询')
    await page.locator('.zx-sheets-frame').waitFor({state:'hidden'})
    await show()
    await page.locator('.zx-book-title').getByText('未保存').waitFor()
    await Promise.all([action('另存为'),nativePicker(target)])
    const saved=page.locator('.zx-book-title').filter({hasText:name})
    await saved.waitFor()
    await action('新建')
    await saved.waitFor({state:'hidden'})
    await Promise.all([action('打开'),nativePicker(target)])
    await saved.waitFor()
    await grid.evaluate(async()=>{
      const ws=window.__genofficeDebug.univerAPI.getActiveWorkbook().getActiveSheet()
      for(let i=0;i<60;i++){
        if(ws.getRange('A2').getValue()==='ZX-DESK'&&ws.getRange('C2').getFormula()==='=B2*20'&&Number(ws.getRange('C2').getValue())===80)return
        await new Promise(resolve=>setTimeout(resolve,150))
      }
      throw Error('Desktop workbook did not recalculate')
    })
    if(live){
      await grid.evaluate(()=>window.__genofficeDebug.univerAPI.getActiveWorkbook().getActiveSheet().getRange('A2:B2').activate()&&true)
      await page.locator('.zx-book-title').getByText('A2:B2').waitFor()
      const composer=sheet.locator('.ai-composer textarea:visible').first()
      await composer.fill('只在当前选区内将编号 ZX-DESK 的数量改为数字 6，调用 propose_operations，仅修改 B2，保留金额公式。')
      await composer.press('Enter')
      const busy=page.locator('.zx-book-title').getByText('智询处理中')
      await busy.waitFor()
      await busy.waitFor({state:'hidden',timeout:160000})
      const read=()=>grid.evaluate(()=>{
        const ws=window.__genofficeDebug.univerAPI.getActiveWorkbook().getActiveSheet()
        return [ws.getRange('A2').getValue(),Number(ws.getRange('B2').getValue()),ws.getRange('C2').getFormula(),Number(ws.getRange('C2').getValue())]
      })
      for(let i=0;i<25&&(await read())[3]!==120;i++)await wait(200)
      assert.deepEqual(await read(),['ZX-DESK',6,'=B2*20',120])
      await action('保存')
      await page.locator('.zx-book-title').getByText('未保存').waitFor({state:'hidden'})
      await action('新建')
      await saved.waitFor({state:'hidden'})
      await action('最近工作簿')
      await page.locator('.zx-books .zx-file').filter({hasText:name}).click()
      await saved.waitFor()
      await sheet.locator('.copilot').getByText(/仅修改 B2/).first().waitFor()
      for(let i=0;i<45&&(await read())[3]!==120;i++)await wait(200)
      assert.deepEqual(await read(),['ZX-DESK',6,'=B2*20',120])
      console.log('PASS installed Excel live edit, recalc 120, history and recent reopen')
    }
    if(process.argv.includes('--analysis')){
      const {verifyAnalysis}=await import('./sheets-analysis.mjs')
      await action('新建')
      await saved.waitFor({state:'hidden'})
      await page.locator('.zx-sheets fieldset:not([disabled])').waitFor()
      await verifyAnalysis({page,frame:sheet,grid,title:page.locator('.zx-book-title'),click:action,
        out:resolve(import.meta.dirname,'../.evidence'),live})
      console.log('PASS installed multi-sheet analysis')
    }
    await action('返回智询')
    await page.locator('.zx-sheets-frame').waitFor({state:'hidden'})
    if(!await entry.isVisible())await drawer.getByRole('button',{name:/^(工作台|Worktable)$/}).click()
    console.log('PASS desktop Excel, selection, return, native save as, open, formula 80',name)
  }
  await home()
  const recent=page.locator('.zx-docs button').filter({hasText:demo?'同写演示-':showReview?'修订详情-':'contract.docx'}).first()
  await page.locator('.zx-start .zx-brand[src="/icon.png"]').waitFor()
  await recent.click()
  const frame=page.frameLocator('iframe.zx-office-frame:not(.zx-sheets-frame):not(.zx-slides-frame)')
  const editor=frame.locator('.ProseMirror').first()
  await editor.getByText(/30 天内付款/).first().waitFor()
  const panel=frame.locator('.ai-dock')
  assert.equal(await panel.locator('.ai-msg-user').count(),0)
  console.log('PASS drawer, home, synthetic DOCX and independent conversation')
  if(review){
    const {verifyReview}=await import('./review-test.mjs')
    if(showReview){
      const cdp=await page.context().newCDPSession(page)
      try{
        const {windowId}=await cdp.send('Browser.getWindowForTarget')
        await cdp.send('Browser.setWindowBounds',{windowId,bounds:{windowState:'maximized'}})
      }finally{await cdp.detach()}
      await page.bringToFront()
    }
    await verifyReview({page,frame,editor,out:evidence,select:!showReview})
    if(showReview){
      console.log('Window remains open until closed by the viewer.')
      await exited
    }
  }else if(demo){
    try{
      const {showCoauthoring}=await import('./word-demo.mjs')
      await showCoauthoring({page,frame,editor,panel,file})
    }catch(error){
      console.error('Demo issue',error.message.slice(0,450))
      process.exitCode=1
    }
    console.log('Window remains open until closed by the viewer.')
    await exited
  }else{
  if (process.argv.includes('--ribbon')) {
    const cdp=await page.context().newCDPSession(page)
    try {
      await cdp.send('Emulation.setDeviceMetricsOverride',{width:1024,height:800,deviceScaleFactor:1,mobile:false})
      const band=frame.locator('[data-ribbon-body]')
      const right=frame.locator('.ribbon-edge-end')
      const left=frame.locator('.ribbon-edge-start')
      await right.waitFor()
      // The fixed editor frame follows the host on the next ResizeObserver callback.
      await page.waitForFunction(()=>window.innerWidth===1024)
      await band.evaluate(el=>new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{observer.disconnect();reject(Error('Ribbon width after resize: '+el.clientWidth))},8000)
        const observer=new ResizeObserver(()=>{
          if(el.clientWidth>0&&el.clientWidth<=1024){
            clearTimeout(timer)
            observer.disconnect()
            resolve()
          }
        })
        observer.observe(el)
      }))
      const width=await band.evaluate(el=>el.clientWidth)
      assert.ok(width>0 && width<=1024)
      await right.click()
      await left.waitFor()
      await page.waitForTimeout(650)
      assert.ok(await band.evaluate(el=>el.scrollLeft>1))
      await left.click()
      await left.waitFor({state:'hidden'})
      assert.ok(await band.evaluate(el=>el.scrollLeft<=1))
      console.log('PASS installed ribbon scroll in both directions',width)
    } finally {
      await cdp.send('Emulation.clearDeviceMetricsOverride')
      await cdp.detach()
    }
  }
  if (live) {
    const composer=panel.locator('textarea:visible').first()
    await composer.evaluate(()=>{
      const start=performance.now()
      const metrics=window.zxWriterMetrics=[]
      window.desktop.onAiStream(({type,toolCall})=>{
        if(type!=='tool-call'&&type!=='done'&&type!=='error')return
        const input=toolCall?.input
        metrics.push({ms:Math.round(performance.now()-start),type,tool:toolCall?.name,
          append:input?.appendToEnd===true,after:Number.isInteger(input?.afterBlockIndex)?input.afterBlockIndex:null})
      })
    })
    await composer.fill('请调用 write_document 在原文末尾续写 500 字的交付验收细则，标题为“交付验收细则”，分六段，最后写“全部写完”。保留原文。')
    await composer.press('Enter')
    const busy=frame.locator('html[data-zx-writing]')
    await busy.waitFor({state:'attached'})
    await frame.locator('html').evaluate(async (html,limit)=>{
      const start=performance.now()
      while(html.hasAttribute('data-zx-writing') && performance.now()-start<limit){
        if(document.querySelector('.ProseMirror')?.textContent.includes('交付验收细则'))return
        await new Promise(resolve=>setTimeout(resolve,80))
      }
      const reason=document.querySelector('.ai-dock')?.innerText.slice(-120)
      throw Error('未进入续写状态，耗时 '+Math.round((performance.now()-start)/1000)+' 秒。'+reason+JSON.stringify(window.zxWriterMetrics))
    },wordVerificationMs)
    await editor.focus()
    await page.keyboard.press('Control+End')
    await page.keyboard.type('-HUMAN')
    await busy.waitFor({state:'detached'})
    await panel.getByText(/智询已停写/).first().waitFor()
    assert.doesNotMatch(await editor.innerText(),/全部写完|<tool/i)
    console.log('PASS live in-draft edit stopped generation',await composer.evaluate(()=>JSON.stringify(window.zxWriterMetrics)))
  } else {
    await editor.focus()
    await page.keyboard.press('Control+End')
    await page.keyboard.type('-HUMAN')
  }
  const click=name=>page.locator('.zx-office').getByRole('button',{name,exact:true}).click()
  await page.getByText('未保存',{exact:true}).waitFor()
  await page.locator('.zx-snapshot').waitFor()
  await click('版本历史')
  const history=page.locator('dialog.zx-history')
  if (live) {
    await history.locator('nav button').filter({hasText:'智询修改前'}).last().click()
    await history.locator('article mark').first().waitFor()
    assert.doesNotMatch(await history.locator('article p').first().innerText(),/HUMAN/)
    assert.match(await history.locator('article p').last().innerText(),/HUMAN/)
  }
  await click('保留当前版本')
  await history.locator('article p').filter({hasText:'HUMAN'}).first().waitFor()
  await click('关闭版本历史')
  console.log('PASS installed history and manual snapshot')
  await click('保存')
  await page.getByText('未保存',{exact:true}).waitFor({state:'hidden'})
  await click('新建')
  await editor.getByText(/HUMAN/).first().waitFor({state:'detached'})
  assert.equal(await panel.locator('.ai-msg-user').count(),0)
  await click('文档首页')
  await page.locator('.zx-start .zx-brand[src="/icon.png"]').waitFor()
  await recent.click()
  await editor.getByText(/HUMAN/).first().waitFor({state:'attached'})
  assert.match(await editor.innerText(),/KW-001/)
  if (live) await panel.getByText(/智询已停写/).first().waitFor()
  await click('版本历史')
  await history.locator('nav button').filter({hasText:'手动保留'}).first().waitFor()
  assert.equal(await history.locator('nav button').filter({hasText:'恢复草稿'}).count(),0)
  await click('关闭版本历史')
  assert.equal(await digest(),expected)
  console.log('PASS saved and reopened, installer hash unchanged')
  }
} finally {
  if (runner && runner.exitCode === null) {
    const pid=Number(/started with Electron PID (\d+)/.exec(output)?.[1])
    if (Number.isSafeInteger(pid)) {
      const guard = "$p=Get-CimInstance Win32_Process -Filter 'ProcessId="+pid+" AND ParentProcessId="+runner.pid+"'\n"+
        'if ($p -and $p.Name -eq "DCE SUPER HARNESS.exe" -and $p.ExecutablePath -like "*\\DCE-Preview-*\\DCE SUPER HARNESS.exe")'
      const close = command => execFileSync('powershell.exe',['-NoProfile','-Command',guard+' { '+command+' }'],{windowsHide:true})
      close('[void](Get-Process -Id '+pid+').CloseMainWindow()')
      for (let i=0;i<40 && runner.exitCode===null;i++) {
        const exit = page?.getByRole('button',{name:/^(直接退出|Exit)$/}).first()
        if (await exit?.isVisible().catch(()=>false)) await exit.click({timeout:1500}).catch(()=>{})
        await wait(200)
      }
      if (runner.exitCode===null) close('Stop-Process -Id '+pid)
    }
  }
  await browser?.close().catch(()=>{})
  if (exited) await exited
  assert.equal(dirname(await realpath(profile)),dir)
  await rm(profile,{recursive:true,force:true,maxRetries:10,retryDelay:400})
}
