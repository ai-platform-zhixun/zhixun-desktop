import { OfficeService } from '../dist/index.js'
import { execFileSync } from 'node:child_process'
import { version } from './version.mjs'
import { createRequire } from 'node:module'
import { mkdtemp, rm, writeFile, mkdir, copyFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import assert from 'node:assert/strict'
import { wordVerificationMs } from './writing.mjs'
import { tmpdir } from 'node:os'
const require = createRequire(resolve(import.meta.dirname,'../../../../KnowWork-research/GenOffice-KW/package.json'))
const { _electron } = require('playwright')
const temp = await mkdtemp(join(tmpdir(),'zx-probe-'))
const service = new OfficeService(join(temp,'engine'))
const origin = 'dsh-app://app'
let app
try {
  const out=resolve(import.meta.dirname,'../.evidence')
  await mkdir(out,{recursive:true})
  const integrated=process.argv.includes('--integrated')
  const review=process.argv.includes('--review')
  const showReview=review&&process.argv.includes('--show')
  const file=showReview?join(out,'修订详情-'+Date.now()+'.docx'):join(temp,'contract.docx')
  if(review){
    const {copyReviewSample}=await import('./review-test.mjs')
    await copyReviewSample(out,file)
  }else await copyFile(resolve(import.meta.dirname,'../../../../KnowWork-research/DualWriteLab/word-run-q6UhC4/original.docx'),file)
  await mkdir(join(temp,'engine'))
  if(review)await writeFile(join(temp,'engine/app-settings.json'),JSON.stringify({authorName:'人工编辑',mcpEnabled:false,mcpBackground:false}))
  await writeFile(join(temp,'engine/recent.json'),JSON.stringify([file]))
  if(integrated){
    const {seedOffice}=await import('./integrated-test.mjs')
    await seedOffice(out,temp)
  }
  if(!process.argv.includes("--live"))delete process.env.MIMO_API_KEY
  const url=await service.start(origin)
  const entry=join(temp,'parent.cjs')
  await writeFile(entry,"const {app,BrowserWindow,protocol}=require('electron');protocol.registerSchemesAsPrivileged([{scheme:'dsh-app',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);let win;app.whenReady().then(()=>{protocol.handle('dsh-app',req=>new URL(req.url).pathname==='/icon.png'?new Response(require('node:fs').readFileSync("+JSON.stringify(resolve(import.meta.dirname,'../../../apps/desktop/resources/dce-harness/icon.png'))+"),{headers:{'Content-Type':'image/png'}}):new Response('<body></body>',{headers:{'Content-Type':'text/html'}}));win=new BrowserWindow({width:1410,height:930,show:false,webPreferences:{backgroundThrottling:false}});win.loadURL('dsh-app://app/')})")
  app = await _electron.launch({executablePath:require('electron'),args:['--user-data-dir='+join(temp,'parent'),entry]})
  const page=await app.firstWindow()
  const slides=process.argv.includes('--slides')
  const sheets=process.argv.includes('--sheets')
  if(sheets)await page.addInitScript(()=>{if(location.pathname==='/sheets/')window.__genofficeDebugHooks=true})
  page.on('pageerror',e=>console.log('error',e.message.slice(0,200)))
  page.on('console',m=>{if(m.type()==='error') console.log(m.text().replace(/token=[^& ]+/g,'token=hidden').slice(0,160))})
  page.setDefaultTimeout(14000)
  const { build }=require('esbuild')
  const fromBundle=process.argv.includes('--bundle')
  const client=fromBundle?execFileSync('tar',['-xOf',resolve(import.meta.dirname,'../release/zx-office-'+version+'.tgz'),'package/dist/client.js'],{encoding:'utf8'}):''
  const fixture=await build({stdin:{ contents:`
    import {createRoot} from 'react-dom/client'
    import {createElement} from 'react'
    ${fromBundle?`
    import * as react from 'react'
    import * as runtime from 'react/jsx-runtime'
    let apply
    window.__ModuleLoader__={load:({id,factory})=>{
      if(id!=='zx-office')throw Error('Unexpected bundle')
      apply=factory(key=>({'react':react,'react/jsx-runtime':runtime})[key]).apply
    }}
    ${client}
    `:"import {apply} from './src/client'"}
    const container=document.createElement('div')
    document.body.style='margin:0;color-scheme:light dark'
    container.style='height:100vh'
    document.body.append(container)
    const root=createRoot(container)
    const mounted=[]
    apply({layout:{selectPanel:()=>{window.returned=true}},effect:f=>f(),
      slots:{inject:(_n,f)=>f(),register:({key},C)=>{mounted.push(key);if(key==='zx-office')root.render(createElement(C))}}})
    if(mounted.join(',')!=='zx-office')throw Error('Expected only one document panel')
    window.officePanels=mounted
    `,resolveDir:resolve(import.meta.dirname,'..')},bundle:true,jsx:'automatic',nodePaths:[resolve(import.meta.dirname,'../../../../KnowWork-research/GenOffice-KW/node_modules')],loader:{'.css':'text'},write:false})
  await page.exposeFunction('officeCatalog',()=>service.catalog())
  await page.evaluate(url=>{window.fetch=async(_,options)=>Response.json(JSON.parse(options.body).action==='catalog'?{files:await window.officeCatalog()}:{url})},url)
  await page.addScriptTag({content:fixture.outputFiles[0].text})
  assert.deepEqual(await page.evaluate(()=>window.officePanels),['zx-office'])
  console.log('PASS single panel zx-office',fromBundle?'from packed client':'from source')
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  if(slides||sheets)await click(slides?'新建 PPT 演示文稿':'新建 Excel 工作簿')
  if(integrated){
    const {verifyIntegrated}=await import('./integrated-test.mjs')
    await verifyIntegrated({app,page,click,out})
  }else if(slides){
    const {verifySlides}=await import('./slides-test.mjs')
    await verifySlides({page,app,out,live:process.argv.includes('--live')})
  }else if(sheets){
    const {verifySheets}=await import('./sheets-test.mjs')
    await verifySheets({page,app,out,click,service,origin,live:process.argv.includes('--live')})
  }else{
  const recent=page.locator('.zx-docs button').first()
  await page.locator('img.zx-brand').evaluate(img=>img.decode())
  assert.equal(await page.locator('strong:has(img.zx-brand)').innerText(),'智询')
  try{ await recent.waitFor() }catch(err){console.log((await page.locator('body').innerText()).slice(0,195));throw err}
  if(process.argv.includes('--blank'))await click('新建 Word 文档')
  else await recent.click()
  const frame=page.frameLocator('iframe')
  const editor=frame.locator('.ProseMirror').first()
  if(!process.argv.includes('--blank'))await editor.getByText(/30 天内付款。/).first().waitFor()
  await page.waitForTimeout(800)
  const shot=async name=>{
    const data=await app.evaluate(async({BrowserWindow})=>(await BrowserWindow.getAllWindows()[0].webContents.capturePage()).resize({width:1170}).toPNG().toString('base64'))
    await writeFile(join(out,name+'.png'),Buffer.from(data,'base64'))
  }
  const geometry=()=>editor.evaluate(el=>{
    const rows=[]
    for(let x=el.firstElementChild;x;x=x.parentElement)rows.push([x.className.slice?.(0,26),Math.round(x.getBoundingClientRect().top),x.scrollTop,x.clientHeight])
    return rows
  })
  const scroller=(await geometry()).find(row=>row[0]==='editor-scroll')
  assert.ok(scroller && scroller[2]<80,'Document opened away from the first paragraph')
  await shot('native')
  console.log('ribbon', (await frame.locator('body').innerText()).slice(0,330))
  const composer=frame.locator('.ai-dock textarea:visible').first()
  await composer.waitFor()
  const brand=frame.locator('.ai-entry').filter({hasText:/^智询$/}).first()
  await brand.locator('img').evaluate(img=>img.decode())
  assert.doesNotMatch(await frame.locator('.ai-dock').innerText(),/智询\s*AI/i)
  const live=process.argv.includes('--live')
  if(review){
    const {verifyReview}=await import('./review-test.mjs')
    if(showReview){
      await app.evaluate(({BrowserWindow})=>{
        const win=BrowserWindow.getAllWindows()[0]
        win.setOpacity(0)
        win.showInactive()
      })
      await verifyReview({page,frame,editor,out,select:false})
      const closed=app.waitForEvent('close',{timeout:0})
      await app.evaluate(({BrowserWindow,dialog})=>{
        const win=BrowserWindow.getAllWindows()[0]
        win.setTitle('智询文档 · 修订详情预览')
        win.setMenuBarVisibility(false)
        win.on('close',event=>{
          const choice=dialog.showMessageBoxSync(win,{type:'question',buttons:['返回文档','关闭预览'],
            defaultId:0,cancelId:0,message:'关闭修订预览？',detail:'未保存的更改将丢失。如需保留，请返回文档并点击保存。'})
          if(choice!==1)event.preventDefault()
        })
        win.setOpacity(1)
        win.maximize()
        win.show()
        win.focus()
      })
      console.log('Showing isolated editable copy',file)
      await closed
      app=undefined
    }else await verifyReview({app,page,frame,editor,out})
  } else if (process.argv.includes('--history')) {
    const { verifyHistory }=await import('./history-test.mjs')
    await verifyHistory({service,origin,app,page,frame,editor,file,click,out})
  } else if (process.argv.includes('--batch')) {
    if(!live||!process.env.MIMO_API_KEY)throw Error('Batch verification needs --live and a credential')
    const { verifyBatch }=await import('./batch-test.mjs')
    await verifyBatch({page,frame,editor,file,click,out})
  } else if (process.argv.includes('--ribbon')) {
    const { verifyRibbon } = await import('./ribbon-test.mjs')
    await verifyRibbon({app, page, frame, editor, out})
  } else if (process.argv.includes('--recovery')) {
    const { verifyRecovery } = await import('./recovery.mjs')
    await verifyRecovery({app, page, frame, editor, composer, click, recent, out})
  } else if (live) {
    if(!process.env.MIMO_API_KEY)throw Error('No MiMo credential')
    if(process.argv.includes('--overlap')){
      if(process.argv.includes('--timing')){
        page.on('console',m=>{ if(m.text().startsWith('WordIPC '))console.log(m.text()) })
        await frame.locator('html').evaluate(()=>{
          const bridge=window.desktop
          const {aiStream,aiStreamCancel}=bridge
          const jobs=new Map()
          const report=(job,type)=>console.info('WordIPC',job.stage,type,Math.round(performance.now()-job.start),job.delta,job.reasoning,job.ping)
          bridge.onAiStream(({requestId,type,text})=>{
            const job=jobs.get(requestId)
            if(!job)return
            if(type==='delta'||type==='reasoning'||type==='ping'){
              if(type==='delta'&&job.stage==='writer')job.output+=text
              const first=!job[type]
              job[type]+=text?.length||1
              if(!first)return
            }
            report(job,type)
            if(type==='error'||type==='done'){
              if(job.stage==='writer'){
                const raw=job.output.trim()
                console.info('WordIPC format',/^<(p|h[1-6]|ul|ol|table)\b/i.test(raw),/tool|write_document|function|invoke/i.test(raw),raw.includes('交付验收细则'))
              }
              jobs.delete(requestId)
            }
          })
          bridge.aiStream=req=>{
            const job={start:performance.now(),output:'',stage:req.tools.length?'agent':'writer',delta:0,reasoning:0,ping:0}
            jobs.set(req.requestId,job)
            report(job,'start')
            return aiStream(req)
          }
          bridge.aiStreamCancel=id=>{
            const job=jobs.get(id)
            if(job)report(job,'cancel')
            return aiStreamCancel(id)
          }
        })
      }
      const long=process.argv.includes('--long')
      const length=long?'约 1200':'350'
      await composer.fill('请用 write_document 在原文末尾追加 '+length+' 字的交付验收细则，'+(long?'分为材料核对、现场核验、问题复核、验收记录四节，每节写三段，每段约一百字。':'')+'使用中文，标题为“交付验收细则”，结尾写“细则完毕”。保留前面三段不变。')
      await composer.press('Enter')
      const writing=frame.locator('html[data-zx-writing]')
      await writing.waitFor({state:'attached'})
      const started=Date.now()
      for(let i=0;Date.now()-started<wordVerificationMs&&await writing.count();i++){
        const body=await editor.innerText()
        if(/交付验收细则[\s\S]{10}/.test(body))break
        if(i%120===0)console.log('progress',Date.now()-started,body.length,(await frame.locator('.ai-dock').innerText()).slice(-85))
        await page.waitForTimeout(100)
      }
      const before=await editor.innerText()
      console.log('Before typing',Date.now()-started,before.length,'writing',await writing.count())
      if(!/交付验收细则/.test(before))console.log('Word terminal state',(await frame.locator('.ai-dock').innerText()).slice(-110))
      assert.match(before,/交付验收细则/)
      assert.doesNotMatch(before,/细则完毕/)
      await editor.focus()
      await page.keyboard.press('Control+Home')
      await page.keyboard.type('HUMAN-')
      const during=await editor.innerText()
      console.log('After typing',Date.now()-started,during.length,during.slice(0,42),'writing',await writing.count())
      assert.match(during,/HUMAN-30 天内付款/)
      assert.doesNotMatch(during,/细则完毕/)
      await shot('overlap-writing')
      await writing.waitFor({state:'detached',timeout:wordVerificationMs})
      await page.waitForTimeout(500)
      const after=await editor.innerText()
      console.log('Completed',Date.now()-started,after.length,after.slice(0,42),after.slice(-15))
      assert.match(after,/HUMAN-30 天内付款/)
      assert.doesNotMatch(after,/<tool call/)
      assert.match(after,/KW-001/)
      assert.match(after,/细则完毕/)
      assert.ok(after.length>during.length)
      await click('保存')
      await page.getByText('未保存',{exact:true}).waitFor({state:'hidden'})
      const sample=long?'overlap-long-'+Date.now()+'.docx':'overlap.docx'
      await copyFile(file,join(out,sample))
      console.log('Saved sample',sample)
      await click('新建')
      await page.waitForTimeout(500)
      await click('文档首页')
      await recent.click()
      await editor.getByText(/HUMAN-30/).first().waitFor({state:'attached'})
      const reopened=await editor.innerText()
      assert.match(reopened,/HUMAN-30 天内付款/)
      assert.match(reopened,/交付验收细则/)
      assert.match(reopened,/细则完毕/)
      const prefix=reopened.slice(0,reopened.indexOf('交付验收细则'))
      assert.equal(prefix.replace(/\s+/g,''),'HUMAN-30天内付款。交付地点：上海签约编号KW-001')
      if(long){
        const count=(reopened.slice(prefix.length).match(/[\u4e00-\u9fff]/g)??[]).length
        console.log('Continuation CJK count',count)
        assert.ok(count>=900)
      }
      await shot('overlap-reopen')
      console.log('PASS overlap and reopen',reopened.length)
    }else if(process.argv.includes('--presets')){
      const requested=process.argv.filter(arg=>arg.startsWith('AI '))
      for(const title of requested.length?requested:['AI 总结','AI 思维导图','AI 排版','AI 润色']){
        const before=await editor.innerText()
        const markup=await editor.innerHTML()
        const users=await frame.locator('.ai-msg-user').count()
        await frame.locator('.ai-entry').filter({hasText:title}).first().click()
        await frame.locator('.ai-msg-user').nth(users).waitFor()
        await page.waitForTimeout(1200)
        for(let tick=0;tick<24&&await frame.locator('html[data-zx-writing]').count();tick++){
          await page.waitForTimeout(5000)
          if(tick%3===0)console.log('progress',title,(await frame.locator('.ai-dock').innerText()).slice(-180))
        }
        await frame.locator('html[data-zx-writing]').waitFor({state:'detached',timeout:15000})
        await page.waitForTimeout(500)
        const after=await editor.innerText()
        const answer=(await frame.locator('.ai-msg-assistant').last().innerText()).slice(-135)
        console.log(title,'answer',answer,'text changed',before!==after,'markup changed',markup!==await editor.innerHTML())
        await shot('preset-'+title)
        assert.equal(await frame.locator('.ai-msg-error').count(),0)
        if(title==='AI 思维导图')assert.ok(await frame.locator('.ai-mindmap').count())
        if(title==='AI 总结'||title==='AI 排版')assert.equal(before.trim(),after.trim())
      }
    }else if(process.argv.includes('--blank')){
      await composer.fill('直接在当前空白文档起草一则简短的会议通知，标题为“周五例会通知”，正文写周五下午两点在三楼会议室开会。请实际调用工具写入文档。')
      await composer.press('Enter')
      await page.waitForTimeout(1500)
      await frame.locator('html[data-zx-writing]').waitFor({state:'detached',timeout:wordVerificationMs})
      await shot('native-blank')
      const generated=await editor.innerText()
      console.log('generated',generated.slice(0,230))
      assert.match(generated,/例会通知/)
      assert.match(generated,/三楼/)
    }else{
    await editor.click()
    await page.keyboard.press('Control+Home')
    for(let i=0;i<2;i++)await page.keyboard.press('Shift+ArrowRight')
    await page.keyboard.type('45')
    await page.keyboard.press('Control+End')
    await page.keyboard.type('-OK')
    await page.keyboard.press('Control+Home')
    for(let i=0;i<4;i++)await page.keyboard.press('Shift+ArrowRight')
    const track=frame.locator('.ai-track-btn')
    if(await track.getAttribute('aria-pressed')!=='true')await track.click()
    await composer.fill('请直接修改文档。将选中的付款期限中的“天”改成“个自然日”，数字必须保留当前文档中的数字。不要修改其他内容。请调用编辑工具执行。')
    await composer.press('Enter')
    await page.waitForTimeout(900)
    await frame.locator('html[data-zx-writing]').waitFor({state:'detached',timeout:wordVerificationMs})
    await shot('native-live')
    console.log('result', (await frame.locator('.ai-dock').innerText()).slice(-430).replace(/sk-[\w-]+/g,'hidden'))
    const text=await editor.innerText()
    console.log('document',text)
    assert.match(text,/45 个自然日/)
    assert.match(text,/KW-001-OK/)
    assert.ok(await editor.locator('.doc-ins').count())
    await click('保存')
    await page.waitForTimeout(850)
    console.log('saved?', (await page.locator('.zx-office').innerText()).slice(0,160))
    await page.getByText('未保存',{exact:true}).waitFor({state:'hidden'})
    await click('新建')
    await page.waitForTimeout(500)
    assert.equal(await frame.locator('.ai-msg-user').count(),0)
    await click('文档首页')
    await recent.click()
    await editor.locator('.doc-ins').first().waitFor()
    console.log('reopened', (await editor.innerText()).slice(0,120))
    await frame.locator('.ai-dock').getByText(/数字必须保留/).first().waitFor()
    console.log('PASS history reload')
    }
  }
  console.log('PASS native',live)
  }
} finally {
  await app?.close()
  service.close()
  await rm(temp,{recursive:true,force:true,maxRetries:10,retryDelay:400})
}
