import assert from 'node:assert/strict'
import {join} from 'node:path'

export async function verifyUnified({app,page,out,restarted=false}){
  await app.evaluate(({BrowserWindow})=>{
    const win=BrowserWindow.getAllWindows()[0]
    win.setSkipTaskbar(true)
    win.setOpacity(0)
    win.setContentSize(760,810)
    win.showInactive()
  })
  const nav=page.locator('.zx-products')
  const pick=async product=>{
    const button=nav.getByRole('button',{name:product,exact:true})
    await button.click()
    await nav.getByRole('button',{name:product,pressed:true}).waitFor()
  }
  const frame=page.frameLocator('iframe.zx-office-frame:visible')
  const toggle=frame.getByRole('button',{name:'工具栏显示方式'})
  const band=frame.locator('[data-ribbon-body]').first()
  const dirty=page.locator('.zx-current').getByText('未保存',{exact:true})
  const setMode=async (product,kind,mode,label)=>{
    await toggle.waitFor({timeout:30000})
    await page.waitForFunction(()=>document.querySelectorAll('iframe.zx-office-frame:not([hidden])').length===1)
    const expanded=mode!=='collapsed'
    if(!restarted){
      const scheme=kind==='sheets'?'dark':'light'
      await page.emulateMedia({colorScheme:scheme})
      await frame.locator('html').evaluate((el,theme)=>{el.dataset.theme=theme},scheme)
      await page.waitForTimeout(250)
      assert.ok(await toggle.evaluate(el=>el.getBoundingClientRect().bottom<=45),'Wrapped control at 760px '+product)
      await toggle.click()
      const menu=frame.locator('.zx-ribbon-menu')
      await menu.waitFor()
      const bounds=await menu.boundingBox()
      assert.ok(bounds.x>=0&&bounds.x+bounds.width<=761)
      await page.screenshot({path:join(out,'070-'+kind+'-menu.png'),clip:{x:0,y:0,width:760,height:238},scale:'css'})
      await menu.getByRole('menuitemradio',{name:label}).click()
      await page.waitForFunction(([key,value])=>localStorage.getItem('zx-office.ribbon.'+key)===value,[kind,mode])
    }
    await band.waitFor({state:expanded?'visible':'hidden'})
    await toggle.click()
    await frame.getByRole('menuitemradio',{name:label,checked:true}).waitFor()
    await page.keyboard.press('Escape')
    await frame.locator('.zx-ribbon-menu').waitFor({state:'hidden'})
    const header=page.locator('.zx-office>header')
    assert.ok(await header.evaluate(el=>el.scrollWidth<=el.clientWidth),'Host overflow '+product)
    assert.ok(await toggle.evaluate(el=>el.getBoundingClientRect().right<=innerWidth),'Ribbon overflow '+product)
    console.log('PASS',product,label,restarted?'after full restart':'by click')
  }
  await page.locator('.zx-docs .zx-file').filter({hasText:'contract.docx'}).first().click()
  const editor=frame.locator('.ProseMirror').first()
  await editor.getByText(/30 天内付款/).first().waitFor()
  await setMode('Word','docs','compact','紧凑工具栏')
  if(!restarted){
    await editor.focus()
    await page.keyboard.press('Control+End')
    await page.keyboard.type('ZX-WORD')
    await dirty.waitFor()
  }
  await pick('Excel')
  await page.locator('.zx-book-title').filter({hasText:/xlsx/i}).waitFor({timeout:32000})
  const grid=frame.locator('#univer-container')
  await grid.waitFor()
  await setMode('Excel','sheets','collapsed','折叠工具栏')
  if(!restarted){
    await grid.evaluate(()=>{window.__genofficeDebug.univerAPI.getActiveWorkbook().getActiveSheet().getRange('A1').setValue('ZX-EXCEL')})
    await dirty.waitFor()
  }
  await pick('PPT')
  const notes=frame.locator('.notes-pane textarea')
  await notes.waitFor({timeout:30000})
  await setMode('PPT','slides','compact','紧凑工具栏')
  if(restarted)return
  await notes.fill('ZX-PPT')
  await notes.blur()
  await dirty.waitFor()
  await page.locator('.zx-products i').nth(1).waitFor()
  await pick('Word')
  await editor.getByText(/ZX-WORD/).first().waitFor()
  await dirty.waitFor()
  await pick('Excel')
  await grid.waitFor()
  assert.equal(await grid.evaluate(()=>window.__genofficeDebug.univerAPI.getActiveWorkbook().getActiveSheet().getRange('A1').getValue()),'ZX-EXCEL')
  await dirty.waitFor()
  await pick('PPT')
  assert.equal(await notes.inputValue(),'ZX-PPT')
  await dirty.waitFor()
  assert.equal(await page.locator('iframe.zx-office-frame').count(),3)
  assert.equal(await page.locator('iframe.zx-office-frame:visible').count(),1)
  console.log('PASS three pending edits survived switching with one visible frame')
}
