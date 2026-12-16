import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'

export async function verifyOfficeSkills({page,kind,out,app,shared=false,attach=false}){
  const frame=page.frameLocator('iframe.zx-office-frame:visible')
  const button=frame.locator('.ai-plus-btn:visible').first()
  const item=title=>frame.locator('.ai-plus-skill').filter({hasText:title}).first()
  const own={docs:'公文校核',sheets:'数据核对',slides:'集团汇报选版'}[kind]
  const open=async()=>{
    await button.click({timeout:20000})
    const root=frame.locator('.ai-plus-item:not(.ai-plus-manage)')
    if(await root.count())await root.last().click()
    await frame.locator('.ai-plus-manage').waitFor()
    await frame.getByText('正在读取技能…').waitFor({state:'hidden'})
    const alert=frame.locator('.ai-plus-pop [role=alert]')
    if(await alert.count())throw Error(await alert.innerText())
  }
  const close=async()=>button.click()
  const manage=frame.locator('.ai-plus-manage')
  for(const [scheme,width] of app?[['dark',1040],['light',1410]]:[['light',1366]]){
    if(app)await app.evaluate(({BrowserWindow},w)=>{
      const win=BrowserWindow.getAllWindows()[0]
      win.setSkipTaskbar(true)
      win.setOpacity(0)
      win.setContentSize(w,810)
      win.showInactive()
    },width)
    await page.emulateMedia({colorScheme:scheme})
    await open()
    await item(own).waitFor()
    if(shared)await item('office-test-sample').waitFor({timeout:4000})
    const menu=frame.locator('.ai-plus-pop')
    const clip=await menu.boundingBox()
    assert.ok(clip&&clip.width>180&&clip.y>=0)
    const path=join(out,'skills-'+kind+'-'+scheme+'.png')
    if(app){
      const data=await app.evaluate(async({BrowserWindow},bounds)=>{
        const box=Object.fromEntries(Object.entries(bounds).map(([k,v])=>[k,Math.round(v)]))
        return (await BrowserWindow.getAllWindows()[0].webContents.capturePage(box)).toPNG().toString('base64')
      },clip)
      await writeFile(path,Buffer.from(data,'base64'))
    }else await page.screenshot({clip,path})
    await manage.click()
    await item(own).click()
    await frame.locator('.ai-plus-skill[aria-checked=false]').filter({hasText:own}).waitFor()
    await close()
    await open()
    assert.equal(await item(own).count(),0)
    await manage.click()
    await item(own).click()
    await frame.locator('.ai-plus-skill[aria-checked=true]').filter({hasText:own}).waitFor()
    await manage.click()
    await item(own).click()
    assert.equal(await item(own).getAttribute('aria-checked'),'true')
    if(!attach)await item(own).click()
    await close()
    console.log('PASS skill picker',kind,scheme,width)
  }
}
