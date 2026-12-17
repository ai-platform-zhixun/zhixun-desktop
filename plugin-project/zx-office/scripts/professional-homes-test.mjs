import {join} from 'node:path'
import assert from 'node:assert/strict'
import {goHome} from './office-actions.mjs'

export async function professionalHomes(page,app,out){
  const activate=async label=>page.locator('.zx-actions nav').getByText(label,{exact:true}).click()
  await page.locator('.zx-create:enabled').waitFor()
  if(!process.argv.includes('--draft')){
    for(const [width,scheme] of [[610,'dark'],[1024,'light'],[1440,'dark']]){
      await app.evaluate(({BrowserWindow},width)=>BrowserWindow.getAllWindows()[0].setContentSize(width,820),width)
      await page.emulateMedia({colorScheme:scheme})
      for(const [index,label] of ['办公首页','文字','表格','演示','模板中心'].entries()){
        await activate(label)
        await page.waitForTimeout(130)
        assert.ok(await page.locator('.zx-scroll').evaluate(el=>el.scrollWidth<=el.clientWidth),'overflow '+width+' '+label)
        await page.locator('.zx-start').screenshot({path:join(out,'tasks-'+width+'-'+index+'.png'),scale:'css'})
      }
    }
    await page.getByLabel('搜索模板').fill('会议纪要')
    await page.locator('.zx-library button').click()
    assert.equal(await page.locator('.zx-choices [aria-pressed=true]').innerText(),'会议纪要')
    for(const [kind,label] of [['docs','文字'],['slides','演示'],['sheets','表格']]){
      await activate(label)
      if(kind==='sheets')await page.getByText('智能建表',{exact:true}).click()
      const text='测试任务'+kind
      await page.getByLabel('任务要求').fill(text)
      await page.getByRole('button',{name:'进入编辑器',exact:true}).click()
      try{
        await page.locator('iframe.zx-office-frame:visible').waitFor({timeout:30000})
        const frame=page.frames().find(child=>child.url().includes('/'+kind+'/'))
        assert.ok(frame,'editor '+kind)
        await frame.waitForFunction(expected=>Array.from(document.querySelectorAll('textarea')).some(input=>input.value.includes(expected)&&input.offsetWidth>0),text,{timeout:9000})
        console.log('PASS task transfer',kind)
      }catch(error){
        console.log('home error',await page.locator('.zx-warning,.zx-office [role=status]').allTextContents(),kind)
        const sub=page.frames().find(child=>child.url().includes('/'+kind+'/'))
        if(sub)console.log('frame controls',await sub.locator('textarea').evaluateAll(nodes=>nodes.map(node=>[node.offsetWidth,node.value.length])))
        throw error
      }
      await goHome(page)
      assert.equal(await page.getByLabel('任务要求').inputValue(),text)
    }
  }
  await page.getByTitle('转入文档工作台').click()
  await page.getByText('创建 Word 草稿',{exact:true}).click()
  try{
    const frame=page.frameLocator('iframe.zx-office-frame:visible')
    await frame.locator('.ProseMirror').first().getByText('月度会议纪要').waitFor()
    await frame.locator('.ProseMirror').first().getByText('• 汇总区域业绩').waitFor()
    await page.locator('.zx-status').getByText('未保存',{exact:true}).waitFor()
  }catch(error){
    console.log('draft error',await page.locator('.zx-reply-dialog [role=alert],.zx-status').allTextContents())
    const doc=page.frames().find(f=>f.url().includes('/docs/'))
    if(doc)console.log('draft blocks',await doc.locator('.ProseMirror').evaluateAll(nodes=>nodes.map(el=>[el.offsetWidth,el.innerText.slice(0,100)])))
    throw error
  }
}
