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
    if(process.argv.includes('--hints')){
      const draft=frame.locator('.ai-input-box textarea:visible,.ai-composer textarea:visible').first()
      await draft.fill({slides:'请为集团汇报选择版式',docs:'检查这份请示的主送机关',sheets:'查找订单号重复的行和空值'}[kind])
      const hint=frame.locator('.zx-skill-hint')
      await page.waitForTimeout(400)
      assert.equal(await hint.count(),0)
      await open()
      await item(own).click()
      await close()
      await hint.filter({hasText:own}).waitFor({timeout:4000})
      if(app){
        const bounds=await hint.boundingBox()
        assert.ok(bounds&&bounds.y>=0&&bounds.width>180)
        const data=await app.evaluate(async({BrowserWindow},rect)=>{
          const clip=Object.fromEntries(Object.entries(rect).map(([k,v])=>[k,Math.round(v)]))
          return (await BrowserWindow.getAllWindows()[0].webContents.capturePage(clip)).toPNG().toString('base64')
        },bounds)
        await writeFile(join(out,'hint-'+kind+'-'+scheme+'.png'),Buffer.from(data,'base64'))
      }
      await hint.filter({hasText:'本次使用'}).waitFor()
      await open()
      assert.equal(await item(own).getAttribute('aria-checked'),'true')
      await item(own).click()
      await close()
      await draft.fill('')
      await hint.waitFor({state:'detached'})
      await draft.fill('不要使用'+own)
      assert.equal(await hint.count(),0)
      await draft.fill('')
    }
    console.log('PASS skill picker',kind,scheme,width)
  }
}
