import assert from 'node:assert/strict'
import { wordVerificationMs } from './writing.mjs'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'

const zip=createRequire(resolve(import.meta.dirname,'../../../../KnowWork-research/GenOffice-KW/package.json'))('jszip')

/** Run against a fresh synthetic contract in the isolated Windows preview. */
export async function showCoauthoring({page,frame,editor,panel,file}){
  await page.bringToFront()
  const track=frame.locator('.ai-track-btn')
  if(await track.getAttribute('aria-pressed')!=='true')await track.click()
  assert.equal(await track.getAttribute('aria-pressed'),'true')
  const composer=panel.locator('textarea:visible').first()
  const busy=frame.locator('html[data-zx-writing]')
  const message='请只调用一次 write_document，参数 appendToEnd=true，在文末分段续写约 500 字的交付验收细则。保留原有三段，禁止移动、替换或另行插入原文。另起标题“交付验收细则”，再写六个自然段，每段约 85 个汉字，依次写材料清单、到货检查、功能核验、异议记录、整改复核、签字归档。结尾单独一段写“本次验收记录归档完毕。”不要改变付款条件。'
  await composer.fill(message)
  await page.waitForTimeout(1200)
  await composer.press('Enter')
  await busy.waitFor({state:'attached'})
  const start=Date.now()
  const content=()=>editor.evaluate(el=>el.textContent)
  while(Date.now()-start<wordVerificationMs&&await busy.count()&&!/交付验收细则/.test(await content()))await page.waitForTimeout(90)
  const draft=await content()
  if(!draft.includes('交付验收细则'))throw Error('未出现续写标题 '+(await panel.innerText()).slice(-155))
  assert.ok(await busy.count()&&!draft.includes('归档完毕'))
  await editor.focus()
  await page.keyboard.press('Control+Home')
  await page.keyboard.press('End')
  const manual='（人工补充：收货联系人为林经理。）'
  for(const ch of manual){
    await page.keyboard.insertText(ch)
    await page.waitForTimeout(115)
  }
  const during=await content()
  console.log('During',Date.now()-start,during.length,await busy.count(),during.includes(manual))
  const capture=async label=>{
    const box=await page.locator('iframe.zx-office-frame').boundingBox()
    if(box)await page.screenshot({path:file.replace('.docx','-'+label+'.png'),clip:{x:box.x,y:box.y,width:Math.min(box.width,1570),height:Math.min(box.height,870)},scale:'css'})
  }
  assert.ok(during.includes(manual)&&await busy.count(),'人工输入时正文应仍在生成')
  await capture('共同写作')
  await busy.waitFor({state:'detached',timeout:wordVerificationMs})
  await page.waitForTimeout(700)
  const final=await content()
  const revisions=await editor.locator('.doc-ins').evaluateAll(nodes=>nodes.map(n=>({author:n.dataset.insAuthor,text:n.textContent})))
  const ai=revisions.filter(r=>r.author==='智询').map(r=>r.text).join('')
  const human=revisions.filter(r=>r.author!=='智询').map(r=>r.text).join('')
  console.log('Completed',Date.now()-start,final.length,'AI CJK',(ai.match(/[一-龥]/g)||[]).length,'human',human.length,'authors',[...new Set(revisions.map(r=>r.author))])
  assert.equal(final.slice(0,final.indexOf('交付验收细则')).replace(/\s+/g,''),'30天内付款。'+manual+'交付地点：上海签约编号KW-001')
  assert.ok(final.includes(manual)&&final.includes('归档完毕')&&final.length>during.length)
  assert.ok((ai.match(/[一-龥]/g)||[]).length>=450,'续写不足约 500 字')
  assert.ok(human.includes(manual)&&ai.includes('交付验收细则')&&ai.includes('归档完毕')&&!ai.includes(manual))
  await page.locator('.zx-office').getByRole('button',{name:'保存',exact:true}).click()
  await page.locator('.zx-office').getByRole('status').filter({hasText:'已保存'}).waitFor()
  const doc=await zip.loadAsync(await readFile(file))
  const xml=await doc.file('word/document.xml').async('string')
  const edits=[...xml.matchAll(/<w:ins\b[^>]*w:author="([^"]+)"[^>]*>([\s\S]*?)<\/w:ins>/g)]
  const byAuthor=name=>edits.filter(m=>m[1]===name).map(m=>m[2].replace(/<[^>]*>/g,'')).join('')
  console.log('DOCX', [...new Set(edits.map(m=>m[1]))])
  assert.equal((byAuthor('智询').match(/[一-龥]/g)||[]).length,(ai.match(/[一-龥]/g)||[]).length)
  assert.ok(byAuthor('智询').includes('归档完毕')&&!byAuthor('智询').includes(manual))
  assert.ok(edits.some(m=>m[1]!=='智询'&&byAuthor(m[1]).includes(manual)))
  await editor.focus()
  await page.keyboard.press('Control+Home')
  await frame.locator('.rev-bubble-ins').filter({hasText:'智询'}).first().waitFor()
  await frame.locator('.rev-bubble-ins').filter({hasText:'人工编辑'}).first().waitFor()
  await page.waitForTimeout(600)
  await capture('审阅')
  console.log('PASS visible concurrent editing and distinct tracked authors',file)
}
