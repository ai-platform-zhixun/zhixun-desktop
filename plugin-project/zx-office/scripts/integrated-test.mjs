import assert from 'node:assert/strict'
import {join} from 'node:path'
import {copyFile,readdir,writeFile} from 'node:fs/promises'

export async function seedOffice(out,temp){
  const samples=await readdir(out)
  for(const [pattern,index,name] of [[/^orders-\d+\.xlsx$/,'zx-sheets-recent.json','订单明细.xlsx'],[/^slides-\d+\.pptx$/,'slides-recent.json','交付复盘.pptx']]){
    const sample=samples.filter(f=>pattern.test(f)).sort().at(-1)
    assert.ok(sample,'Run the native --sheets and --slides suites to create synthetic files first.')
    const target=join(temp,name)
    await copyFile(join(out,sample),target)
    await writeFile(join(temp,'engine',index),JSON.stringify([target]))
  }
}

export async function verifyIntegrated({app,page,click,out}){
  const live=process.argv.includes('--live')
  if(live)assert.ok(process.env.MIMO_API_KEY,'MiMo credential required')
  const answers=[]
  page.setDefaultTimeout(35000)
  await app.evaluate(({BrowserWindow})=>{
    const win=BrowserWindow.getAllWindows()[0]
    win.setSkipTaskbar(true)
    win.setOpacity(0)
    win.showInactive()
  })
  const snap=async(name,area)=>{
    await page.waitForTimeout(350)
    const box=await area.boundingBox()
    await page.screenshot({path:join(out,'unified-'+name+'.png'),clip:box,scale:'css'})
  }
  const home=()=>click('文档首页')
  const files=page.locator('.zx-file')
  const pick=name=>files.filter({hasText:name}).first().click()
  const word=page.frameLocator('.zx-office-frame:not(.zx-slides-frame):not(.zx-sheets-frame)')
  const sheets=page.frameLocator('.zx-sheets-frame')
  const slides=page.frameLocator('.zx-slides-frame')
  const editor=word.locator('.ProseMirror').first()
  const tab=kind=>page.locator('[data-editor="'+kind+'"]')
  const assistant=async(frame,kind,bridge)=>{
    const send=frame.locator('.zx-send:visible').first()
    await send.waitFor()
    const composer=frame.locator('.ai-composer textarea:visible,.ai-dock textarea:visible').first()
    assert.equal((await frame.locator('.ai-panel-title').first().innerText()).trim(),'智询')
    assert.equal(await send.isDisabled(),true)
    assert.equal(await send.evaluate(el=>getComputedStyle(el).opacity),'0.4')
    await composer.fill('核对'+kind+(live?' 助手身份。请只回答你的助手名称，不要型号、说明或标点。不调用工具，不修改文件。':''))
    await page.waitForTimeout(200)
    assert.deepEqual(await send.evaluate(el=>[el.offsetWidth,el.offsetHeight,el.disabled,el.querySelector('svg').getAttribute('viewBox')]),[34,34,false,'0 0 16 16'])
    for(const mode of ['dark','light']){
      await page.emulateMedia({colorScheme:mode})
      await frame.locator('html').evaluate((el,theme)=>el.dataset.theme=theme,mode)
      await page.waitForTimeout(230)
      const bg=await send.evaluate(el=>getComputedStyle(el).backgroundColor)
      console.log(kind,mode,bg)
      assert.equal(bg,mode==='dark'?'rgb(122, 170, 255)':'rgb(65, 118, 230)')
      await snap(kind+'-'+mode,frame.locator('.ai-composer:visible,.ai-input-box:visible').first().or(send).first())
    }
    if(live){
      await send.click()
      const status=frame.locator('.zx-progress').last()
      await status.locator('summary').click()
      await snap(kind+'-live-wait',status)
      await frame.locator('.ai-stop-btn').waitFor({state:'hidden',timeout:190000})
      const response=frame.locator('.ai-msg-assistant').last()
      const label=(await response.locator('[dir=auto]').first().innerText()).trim()
      console.log('Live assistant',kind,label.slice(0,46))
      answers.push(label)
      await snap(kind+'-live-answer',response)
      return
    }
    await composer.evaluate((el,api)=>{
      const listeners=new Set()
      Object.assign(window[api],{
        onAiStream(handler){listeners.add(handler);return ()=>listeners.delete(handler)},
        async aiStream({requestId}){
          const emit=data=>{for(const fn of listeners)fn({requestId,...data})}
          window.pingOffice=()=>emit({type:'ping'})
          window.finishOffice=()=>{emit({type:'delta',text:'已完成本次检查。'});emit({type:'done'})}
        },
        async aiStreamCancel(){}
      })
    },bridge)
    await send.click()
    const progress=frame.locator('.zx-progress').last()
    await progress.locator('summary').click()
    assert.ok((await progress.innerText()).includes('已提交到智询'))
    await composer.evaluate(()=>window.pingOffice())
    await progress.getByText(/已收到服务响应/).waitFor()
    const stop=frame.locator('.zx-send.ai-stop-btn')
    assert.equal(await stop.locator('rect').count(),1)
    await snap(kind+'-progress',progress)
    await composer.evaluate(()=>window.finishOffice())
    await progress.waitFor({state:'detached'})
    await frame.getByText('已完成本次检查。',{exact:true}).first().waitFor()
    console.log('PASS assistant name, send, stop, progress',kind)
  }
  await files.nth(2).waitFor()
  await snap('home',page.locator('.zx-office'))
  await pick('contract.docx')
  await editor.getByText(/30 天内付款/).first().waitFor()
  await editor.focus()
  await page.keyboard.press('Control+End')
  await page.keyboard.type('-kept')
  await tab('docs').getByText('未保存').waitFor()
  await assistant(word,'Word','desktop')
  await home()
  await pick('订单明细.xlsx')
  await tab('sheets').filter({hasText:'订单明细.xlsx'}).waitFor()
  await sheets.locator('#univer-container').waitFor()
  await assistant(sheets,'Excel','desktopApi')
  await home()
  await pick('交付复盘.pptx')
  await tab('slides').filter({hasText:'交付复盘.pptx'}).waitFor()
  await assistant(slides,'PPT','slidesApi')
  const notes=slides.locator('.notes-pane textarea')
  await notes.fill('keep notes')
  await notes.blur()
  for(const width of [1024,760,1410]){
    await app.evaluate(({BrowserWindow},width)=>BrowserWindow.getAllWindows()[0].setContentSize(width,850),width)
    await snap('tabs-'+width,page.locator('.zx-office header'))
    assert.ok(await page.locator('.zx-office header').evaluate(el=>el.scrollWidth<=el.clientWidth))
  }
  await tab('docs').click()
  await editor.waitFor()
  assert.match(await editor.innerText(),/-kept/)
  await tab('sheets').click()
  await sheets.locator('#univer-container').waitFor()
  await tab('slides').click()
  await notes.waitFor()
  assert.equal(await notes.inputValue(),'keep notes')
  assert.equal(await page.locator('.zx-office-frame:visible').count(),1)
  for(const [frame,kind] of [[word,'Word'],[sheets,'Excel'],[slides,'PPT']]){
    const texts=await frame.locator('.ai-msg-user').allTextContents()
    assert.ok(texts.join('').includes('核对'+kind))
    assert.equal(texts.filter(x=>x.includes('核对')).length,1)
  }
  if(live)assert.deepEqual(answers,['智询','智询','智询'])
  console.log('PASS one workbench, mixed recent files, independent chats, preserved dirty Word and PPT')
}
