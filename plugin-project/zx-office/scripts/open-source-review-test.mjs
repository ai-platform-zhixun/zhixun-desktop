import assert from 'node:assert/strict'
import {basename,join} from 'node:path'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {fileAction,goHome} from './office-actions.mjs'
import {reviewTitle} from '../src/word-templates.ts'

export async function verifyOpenSourceReview({page,out,app,nativePicker}){
  const checksum=async()=>createHash('sha256').update(await readFile(new URL('../src/templates/open-source-review/template.docx',import.meta.url))).digest('hex')
  const before=await checksum()
  const click=fileAction(page)
  const nav=page.locator('.zx-actions nav')
  await nav.getByText('文字',{exact:true}).click()
  const home=page.locator('.wh-home')
  await home.locator('.wh-categories').getByText('技术评估').click()
  const card=home.locator('.wh-preview')
  assert.equal(await card.count(),1)
  assert.equal(await card.innerText(),reviewTitle)
  await card.click()
  const dialog=home.locator('dialog[open]')
  const images=dialog.locator('img')
  assert.equal(await images.count(),5)
  await images.evaluateAll(xs=>Promise.all(xs.map(x=>x.decode())))
  assert.ok(await images.evaluateAll(xs=>xs.every(x=>x.naturalWidth>900&&x.naturalHeight>1300)))
  if(app){
    for(const [width,colorScheme] of [[420,'dark'],[1250,'light']]){
      await app.evaluate(({BrowserWindow},w)=>BrowserWindow.getAllWindows()[0].setContentSize(w,850),width)
      await page.emulateMedia({colorScheme})
      await images.nth(width===420?2:0).evaluate(el=>el.scrollIntoView({block:'start'}))
      await dialog.screenshot({path:join(out,'oss-preview-'+width+'.png'),scale:'css'})
      assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    }
  }
  await dialog.getByText('取消',{exact:true}).click()
  await nav.getByText('全部办公模板',{exact:true}).click()
  await page.getByLabel('搜索模板').fill('开源评估')
  await page.locator('.zx-library button').filter({hasText:reviewTitle}).click()
  await dialog.getByText('使用模板',{exact:true}).click()
  const frame=page.frameLocator('iframe.zx-office-frame:visible')
  const ed=frame.locator('.ProseMirror').first()
  await ed.getByText(/开源技术引入评估报告/).first().waitFor()
  await page.locator('.zx-status').getByText('未保存').waitFor()
  assert.equal(await frame.locator('.zx-minutes').count(),0)
  assert.equal(await ed.locator('table').count(),13)
  for(const heading of ['引入必要性','技术选型','风险评估','引入后管理'])assert.ok((await ed.innerText()).includes(heading))
  const field=ed.getByText('【部门全称】',{exact:true}).first()
  await field.click()
  await page.keyboard.press('Home')
  await page.keyboard.press('Shift+End')
  await page.keyboard.insertText('合成评估部门')
  await ed.getByText('合成评估部门',{exact:true}).first().waitFor()
  const target=join(out,'oss-review-'+Date.now()+'.docx')
  await Promise.all([click('另存为'),nativePicker(target)])
  await page.getByText('未保存',{exact:true}).waitFor({state:'hidden'})
  await click('新建')
  await ed.getByText('合成评估部门').waitFor({state:'detached'})
  await goHome(page)
  await home.getByRole('button',{name:'最近文件',exact:true}).click()
  await home.locator('.zx-file').filter({hasText:basename(target)}).click()
  await ed.getByText('合成评估部门',{exact:true}).first().waitFor()
  assert.equal(await ed.locator('table').count(),13)
  await goHome(page)
  await home.locator('.wh-quick').getByRole('button',{name:reviewTitle,exact:true}).click()
  await ed.getByText('【部门全称】',{exact:true}).first().waitFor()
  assert.equal(await ed.getByText('合成评估部门').count(),0)
  assert.equal(await checksum(),before)
  console.log('PASS open source review, 5 pages, 13 editable tables, save, reopen and fresh copy',basename(target))
}
