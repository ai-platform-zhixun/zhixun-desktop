import assert from 'node:assert/strict'
import {checkRevisionDisplay,checkWordPaper} from './word-theme-test.mjs'
import {randomUUID} from 'node:crypto'
import {copyFile,mkdir,unlink} from 'node:fs/promises'
import {join,basename} from 'node:path'
import {fileAction} from './office-actions.mjs'
import {nativePicker} from './native-picker.mjs'
import {version} from './version.mjs'

export async function verifyWordReview(page){
  const out=join(import.meta.dirname,'../.evidence','word-review-'+version+'-'+Date.now())
  await mkdir(out,{recursive:true})
  console.log('Review evidence',out)
  const file=fileAction(page)
  await file('新建 Word 文档')
  const frame=page.frameLocator('iframe.zx-office-frame:visible')
  const editor=frame.locator('.ProseMirror').first()
  const dock=frame.locator('.ai-dock')
  const panel=dock.locator('.zx-proof')
  const button=name=>frame.getByRole('button',{name,exact:true}).first()
  const wait=ms=>page.waitForTimeout(ms)
  async function select(text){
    await editor.focus()
    await wait(180)
    await editor.evaluate((el,text)=>{
      const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
      let node
      while((node=walker.nextNode())){
        const at=node.data.indexOf(text)
        if(at<0)continue
        window.getSelection().setBaseAndExtent(node,at,node,at+text.length)
        return
      }
      throw Error('Missing test sentence')
    },text)
    await frame.getByLabel('本次参考范围').waitFor({timeout:5000})
  }
  async function save(name){
    const path=join(out,'..','word-review-'+randomUUID()+'.docx')
    await Promise.all([file('另存为'),nativePicker(path)])
    await page.locator('.zx-status').getByText(basename(path),{exact:false}).first().waitFor()
    await wait(1200)
    await copyFile(path,join(out,name+'.docx'),1)
    await unlink(path)
  }
  await editor.waitFor({timeout:60000})
  await dock.locator('.ai-track-btn').waitFor()
  const original='请各部们认真核对数据。'
  await editor.focus()
  await page.keyboard.insertText(original+'周五提交报告。')
  await wait(550)
  const group=button('AI 校对').locator('..')
  for(const theme of ['dark','light']){
    await page.emulateMedia({colorScheme:theme})
    await checkWordPaper(frame,theme)
    await checkRevisionDisplay(editor)
    await group.screenshot({path:join(out,'review-'+theme+'.png')})
  }
  await editor.evaluate(()=>{
    window.confirmations=[]
    window.confirm=text=>{window.confirmations.push(text);return false}
  })
  const translate=async()=>{
    await button('AI 翻译').click()
    await frame.locator('.layout-menu:visible button').filter({hasText:/英语|英文/}).first().click()
  }
  for(let count=1;count<=2;count++){
    await translate()
    const prompts=await editor.evaluate(()=>window.confirmations)
    assert.equal(prompts.length,count)
    assert.match(prompts.at(-1),/全文/)
    assert.doesNotMatch(prompts.at(-1),/额度/)
  }
  await select(original)
  await button('AI 校对').click()
  await checkWordPaper(frame,'light')
  const sheet=await frame.locator('.doc-page').first().boundingBox()
  await page.screenshot({path:join(out,'proof-paper.png'),clip:{
    x:sheet.x,y:sheet.y,width:Math.min(580,sheet.width),height:Math.min(240,sheet.height)
  }})
  const result=panel.locator('article').or(panel.getByRole('status').filter({hasNotText:'正在校对'})).first()
  await result.waitFor({timeout:90000})
  assert.ok(await panel.locator('article').count(),await panel.innerText())
  const candidate=panel.locator('article div button').filter({hasText:/门/}).first()
  assert.equal(await editor.locator('.doc-del,.doc-ins').count(),0)
  await candidate.waitFor({timeout:4000})
  await panel.screenshot({path:join(out,'proof.png')})
  await candidate.click()
  await editor.locator('.doc-del').first().waitFor({timeout:4000})
  await editor.locator('.doc-ins').first().waitFor({timeout:4000})
  await editor.focus()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText('手工补充。')
  await wait(550)
  assert.doesNotMatch((await editor.locator('.doc-ins').allTextContents()).join(''),/手工/)
  await frame.getByText('审阅',{exact:true}).first().click()
  await button('拼写检查').waitFor({timeout:5000})
  assert.equal(await frame.locator('button.rb-big').filter({hasText:/^(编辑器|翻译)$/}).count(),0)
  await frame.getByText('开始',{exact:true}).first().click()
  await save('proof')
  console.log('PASS two scope confirmations, scoped AI proofreading, tracked acceptance and manual input')
  await file('新建')
  await frame.locator('.ProseMirror:visible').filter({hasText:/^\s*$/}).first().waitFor()
  await editor.focus()
  await page.keyboard.insertText('周五交报告。周六不办公。')
  await select('周五交报告。')
  await translate()
  await page.waitForTimeout(1300)
  await frame.locator('html[data-zx-writing]').waitFor({state:'detached',timeout:90000})
  await editor.locator('.doc-ins').first().waitFor({timeout:5000}).catch(async error=>{
    await dock.screenshot({path:join(out,'translation-error.png')})
    console.log('Translation result',await dock.innerText(),await editor.innerText())
    throw error
  })
  assert.match(await editor.innerText(),/周六不办公。/)
  assert.match((await editor.locator('.doc-ins').allTextContents()).join(''),/report/i)
  await save('translate')
  console.log('PASS selected translation and tracked changes')
}
