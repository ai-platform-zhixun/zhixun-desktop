import {goHome,fileAction} from './office-actions.mjs'
import assert from 'node:assert/strict'
import {join,resolve} from 'node:path'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {nativePicker} from './history-test.mjs'

const zip=createRequire(resolve(import.meta.dirname,'../../../../KnowWork-research/GenOffice-KW/package.json'))('jszip')

export async function verifySlides({page,app,out,live}){
  const frame=page.frameLocator('.zx-slides-frame')
  const bar=page.locator('.zx-slides')
  const title=bar.locator('.zx-book-title')
  const click=fileAction(page)
  const name='slides-'+Date.now()+'.pptx'
  const target=join(out,name)
  if(app)await app.evaluate(({BrowserWindow})=>{
    const win=BrowserWindow.getAllWindows()[0]
    win.setSkipTaskbar(true)
    win.setOpacity(0)
    win.showInactive()
  })
  const notes=frame.locator('.notes-pane textarea')
  try{
    await title.filter({hasText:'1 / 1'}).waitFor({timeout:30000})
    await frame.locator('.ai-panel-title').filter({hasText:'智询'}).waitFor()
    await notes.waitFor()
    console.log('PASS native Slides, isolated editor and assistant')
    if(app)for(const [scheme,width] of [['dark',1024],['light',1410]]){
      await app.evaluate(({BrowserWindow},w)=>BrowserWindow.getAllWindows()[0].setContentSize(w,810),width)
      await page.emulateMedia({colorScheme:scheme})
      await page.waitForTimeout(450)
      assert.ok(await bar.locator('footer').evaluate(el=>el.scrollWidth<=el.clientWidth))
      await page.screenshot({path:join(out,'slides-'+scheme+'.png'),clip:{x:0,y:0,width:Math.min(width,1080),height:410},scale:'css'})
    }
    await notes.fill('ZX-MANUAL-01')
    await notes.blur()
    await title.getByText('未保存').waitFor()
    await click('新建')
    await bar.getByText(/尚未保存/).waitFor()
    assert.equal(await notes.inputValue(),'ZX-MANUAL-01')
    await frame.locator('.thumb').first().click()
    await page.keyboard.press('Control+m')
    await title.filter({hasText:'2 / 2'}).waitFor()
    console.log('PASS notes, dirty guard and second slide')
    await Promise.all([click('另存为'),nativePicker(target)])
    const saved=bar.getByRole('status').filter({hasText:'已保存'})
    await saved.waitFor()
    await title.filter({hasText:name}).waitFor()
    console.log('PASS save as',name)
    const original=await readFile(target)
    const prompt='保留前两页和备注，直接用 generate_deck 追加且仅追加一页，insert_mode 为 append。标题必须为“交付复盘”，正文写“完成验收，转入试运行”。白底深蓝标题，纯文字，不用图片，不联网，不需提问或确认。'
    const composer=frame.locator('.ai-dock textarea:visible').first()
    if(!live)await composer.evaluate(()=>{
      const listeners=new Set()
      Object.assign(window.slidesApi,{
        onAiStream(callback){listeners.add(callback);return ()=>listeners.delete(callback)},
        async aiStream({requestId,tools,messages}){
          const emit=chunk=>{for(const listener of listeners)listener({requestId,...chunk})}
          if(!tools?.length){
            const line=(text,y,sizePt)=>({type:'text',x:90,y,w:1040,h:120,paragraphs:[{runs:[{text,sizePt,color:'#163655'}]}]})
            const page={background:'#FFFFFF',elements:[line('交付复盘',120,42),line('完成验收，转入试运行',300,26)]}
            emit({type:'delta',text:JSON.stringify(page)})
          }else if(messages.some(message=>message.role==='tool')){
            emit({type:'delta',text:'已追加复盘页。'})
          }else{
            // Exercise the review-stage guard with a spurious second generation call.
            if(!tools.some(tool=>tool.name==='generate_deck'))window.zxReviewProbe=true
            const pages=[{title:'交付复盘',brief:'完成验收，转入试运行',layout:'typography',image_queries:[]}]
            emit({type:'tool-call',toolCall:{id:crypto.randomUUID(),name:'generate_deck',input:{insert_mode:'append',style:'白底深蓝标题',core_hook:'交付',pages}}})
          }
          emit({type:'done'})
        }
      })
    })
    await composer.fill(prompt)
    await composer.press('Enter')
    await frame.locator('.ai-msg-user').last().waitFor()
    assert.doesNotMatch(await frame.locator('body').innerText(),/Genspark AI/)
    await title.filter({hasText:'3 / 3'}).waitFor({timeout:live?180000:18000})
    await title.locator('[data-zx-writing]').waitFor({state:'hidden',timeout:100000})
    if(!live)assert.ok(await composer.evaluate(()=>window.zxReviewProbe))
    await title.getByText('未保存').waitFor()
    assert.deepEqual(await readFile(target),original)
    console.log('PASS appended page with unchanged original',live?'智询默认模型':'simulated')
    await click('保存')
    await saved.waitFor()
    const archive=await zip.loadAsync(await readFile(target))
    const theme=async owner=>{
      const rels=await archive.file('ppt/'+owner+'s/_rels/'+owner+'1.xml.rels').async('string')
      const path=rels.match(/Target="\.\.\/(theme\/theme\d+\.xml)"/)?.[1]
      assert.ok(path&&archive.file('ppt/'+path))
      return path
    }
    assert.notEqual(await theme('slideMaster'),await theme('notesMaster'))
    const pages=archive.file(/^ppt\/slides\/slide\d+\.xml$/)
    assert.equal(pages.length,3)
    const xml=(await Promise.all(pages.map(file=>file.async('string')))).join('')
    assert.match(xml,/<a:t[^>]*>交付复盘/)
    assert.match(xml,/试运行/)
    await click('新建')
    await title.filter({hasText:'1 / 1'}).waitFor()
    assert.equal(await frame.locator('.ai-msg-user').count(),0)
    await goHome(page)
    await page.locator('.zx-docs .zx-file').filter({hasText:name}).click()
    await title.filter({hasText:'1 / 3'}).waitFor()
    await frame.locator('.ai-msg-user').filter({hasText:'交付复盘'}).first().waitFor()
    assert.equal(await notes.inputValue(),'ZX-MANUAL-01')
    const finalBytes=await readFile(target)
    await click('新建')
    await title.filter({hasText:'1 / 1'}).waitFor()
    await goHome(page)
    await Promise.all([page.getByRole('button',{name:'打开本地文件'}).click(),nativePicker(target)])
    await title.filter({hasText:'1 / 3'}).waitFor()
    await frame.locator('.ai-msg-user').filter({hasText:'交付复盘'}).first().waitFor()
    assert.deepEqual(await readFile(target),finalBytes)
    console.log('PASS native open dialog, history and original preserved')
    await frame.locator('.thumb').nth(2).click()
    await title.filter({hasText:'3 / 3'}).waitFor()
    console.log('PASS saved editable XML, reopened recent deck, notes and isolated chat',name)
  }catch(err){
    console.log('Slides', (await bar.innerText()).slice(-220),(await frame.locator('body').innerText({timeout:1500}).catch(()=>'')).slice(-360))
    throw err
  }
}
