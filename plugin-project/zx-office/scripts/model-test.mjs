/** Exercise the bundled desktop picker in each real editor with a local managed catalog. */
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { createFile, goHome } from './office-actions.mjs'

/** Run against the development pilot's actual model aliases and an isolated employee profile. */
export async function verifyDesktopModels({page,frame,live,select,recent,expandSidebar,out}){
  const active=page.frameLocator('iframe.zx-office-frame:visible')
  const picker=active.locator('.zx-model button[aria-haspopup=menu]:visible').first()
  const trigger=name=>active.locator('.zx-model button:enabled').filter({hasText:name}).first()
  const flash='MiMo-V2.6-Flash',pro='MiMo-V2.6-Pro'
  const change=async name=>{
    await picker.click()
    await active.getByRole('menuitem',{name:/模型/}).click()
    const options=active.getByRole('menuitemradio')
    await options.first().waitFor()
    assert.deepEqual((await options.allTextContents()).map(t=>t.trim()).sort(),[flash,pro,'dsv4','qwen3.8-27b','qwen35-9b'].sort())
    await active.getByRole('menuitemradio',{name,exact:true}).click()
    await trigger(name).waitFor()
    assert.equal(await picker.getAttribute('aria-expanded'),'false')
    console.log('PASS switched',name)
  }
  await trigger(flash).waitFor()
  await change(pro)
  const history=frame.getByRole('button',{name:'历史会话'})
  const list=frame.getByRole('dialog',{name:'本文历史'})
  await history.click()
  await list.waitFor()
  assert.equal(await list.locator('[data-session]').count(),0)
  await page.keyboard.press('Escape')
  const marker='模型复核样本'
  if(live){
    const prompt=frame.locator('.ai-dock textarea:visible').first()
    await prompt.fill(marker+'。请只回答“收到”，不要修改文件。')
    await prompt.press('Enter')
    await frame.locator('.ai-stop-btn').first().waitFor()
    assert.ok(await picker.isDisabled())
    await frame.locator('.ai-msg-assistant').filter({hasText:'收到'}).last().waitFor({timeout:90000})
    await trigger(pro).waitFor()
    await change(flash)
  }
  await select('Excel')
  await trigger(live?flash:pro).waitFor()
  await change('qwen35-9b')
  await select('PPT')
  await trigger('qwen35-9b').waitFor()
  await change(pro)
  await select('Word')
  await page.locator('.zx-actions nav').getByText('办公首页',{exact:true}).click()
  await recent.click()
  await trigger(live?flash:pro).waitFor()
  if(!live)return
  await frame.locator('.ai-msg-historic,.ai-msg-user').filter({hasText:marker}).first().waitFor()
  await goHome(page)
  await page.getByRole('button',{name:'返回智询',exact:true}).click()
  if(await expandSidebar.isVisible())await expandSidebar.click()
  const search=page.getByRole('button',{name:'搜索会话',exact:true}).first()
  await search.click()
  await page.getByPlaceholder('搜索会话名称').first().fill(marker)
  const row=page.getByRole('treeitem').filter({hasText:marker}).filter({hasText:'文档工作区'}).first()
  await row.waitFor()
  await row.screenshot({path:join(out,'models-word-external.png')})
  await row.click()
  await page.getByText(/Word · contract.docx/).first().waitFor()
  await page.getByText('收到',{exact:true}).first().waitFor()
  await page.locator('[data-composer-card] button').filter({hasText:flash}).first().waitFor()
  console.log('PASS external search, Word messages and saved conversation model independent of new default')
}

export async function verifyModels({page,app,out,kind}){
  await page.evaluate(()=>{
    const original=window.fetch
    let current={provider:'local',model:'a'}
    window.fetch=async(url,init)=>{
      const input=JSON.parse(init?.body||'{}')
      if(input.op!=='officeModels')return original(url,init)
      if(input.selection){
        if(input.selection.model==='reject')return Response.json({error:'模型不可用'},{status:409})
        current=input.selection
      }
      const groups=[
        {id:'local',name:'本地服务',models:[{id:'a',name:'MiMo'},{id:'reject',name:'失效模型'}]},
        {id:'gateway',name:'企业网关',models:[{id:'b',name:'内网推理模型'},{id:'c',name:'长文模型'},{id:'d',name:'办公助手'}]},
      ]
      return Response.json({value:{current,groups,failures:[]}})
    }
  })
  await createFile(page,kind)
  const frame=page.frameLocator('iframe:visible')
  const picker=frame.locator('.zx-model button[aria-haspopup=menu]:visible').first()
  await picker.getByText('MiMo',{exact:true}).waitFor()
  for(const [theme,width] of [['light',1410],['dark',1024]]){
    await app.evaluate(({BrowserWindow},w)=>{
      const win=BrowserWindow.getAllWindows()[0]
      win.setSkipTaskbar(true)
      win.setOpacity(0)
      win.showInactive()
      win.setContentSize(w,850)
    },width)
    await page.emulateMedia({colorScheme:theme})
    await frame.locator('html').evaluate((el,t)=>{el.dataset.theme=t},theme)
    await picker.click()
    await frame.getByRole('menuitem',{name:/模型/}).click()
    const search=frame.getByPlaceholder('搜索模型…')
    await search.waitFor()
    const menu=frame.locator('[data-menu-material]:visible').first()
    const footer=frame.locator('.ai-input-footer:visible').first()
    assert.ok(await footer.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    assert.ok(await menu.evaluate(el=>{
      const r=el.getBoundingClientRect()
      return r.x>=0 && r.right<=innerWidth && r.y>=0 && r.bottom<=innerHeight
    }))
    const m=await menu.boundingBox(), f=await footer.boundingBox()
    const x=Math.min(m.x,f.x),y=Math.min(m.y,f.y)
    await page.screenshot({path:join(out,'models-'+kind+'-'+theme+'.png'),clip:{
      x:x-4,y:y-4,width:Math.max(m.x+m.width,f.x+f.width)-x+8,height:f.y+f.height-y+8}})
    if(theme==='light'){
      await frame.getByRole('menuitemradio',{name:'失效模型'}).click()
      await frame.getByRole('alert').filter({hasText:'模型不可用'}).waitFor()
      assert.equal(await picker.getAttribute('title'),'MiMo')
      await search.fill('内推')
      await search.press('Enter')
      await picker.getByText('内网推理模型').waitFor()
    }else{
      assert.equal(await frame.getByRole('menuitemradio',{name:'内网推理模型'}).getAttribute('aria-checked'),'true')
      await search.press('Escape')
      await frame.getByRole('menuitem').press('Escape')
      assert.equal(await picker.getAttribute('aria-expanded'),'false')
    }
  }
  console.log('PASS',kind,'model picker, selection, rejection, keyboard, both themes')
}
