import { createRequire } from 'node:module'
import { resolve,join } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'
const require=createRequire(resolve(import.meta.dirname,'../../../../KnowWork-research/GenOffice-KW/package.json'))
const { chromium }=require('playwright')
const out=resolve(import.meta.dirname,'../.evidence')
await mkdir(out,{recursive:true})
const port=Number(process.env.DSH_PREVIEW_DEBUG_PORT)
const browser=await chromium.connectOverCDP('http://127.0.0.1:'+port)
const mode=process.argv[2] || 'start'
try {
  let page
  for (let i=0;i<80&&!page;i++) {
    for (const p of browser.contexts().flatMap(c=>c.pages())) {
      if(mode==='start' && await p.locator('#preview-skip,#skip-key').first().isVisible().catch(()=>false)) await p.locator('#preview-skip,#skip-key').first().click().catch(()=>{})
      if (await p.locator('.dsh-wt_publishedDrawer,.zx-office').first().count().catch(()=>0)) page=p
    }
    if(!page) await sleep(350)
  }
  if (!page) {
    for(const p of browser.contexts().flatMap(c=>c.pages())) console.log('window',new URL(p.url()).protocol,(await p.title()).slice(0,50))
    throw Error('Missing drawer')
  }
  page.setDefaultTimeout(8000)
  const office=page.locator('.zx-office')
  const drawer=page.locator('.dsh-wt_publishedDrawer')
  const enter=async()=>{
    const entry=drawer.getByRole('button',{name:/文档工作台|Document workbench/})
    if (!await entry.isVisible()) await drawer.getByRole('button',{name:/^(工作台|Worktable)$/}).click()
    await entry.waitFor()
    await drawer.screenshot({path:join(out,'drawer.png')})
    await entry.click()
    await office.waitFor()
  }
  page.on('pageerror',err=>console.log('error',err.message.replace(/token=[^& ]+/g,'hidden').slice(0,140)))
  page.on('response',r=>{if(r.url().includes('api/zx-office')||r.url().includes('/docs/?')) console.log('reply',new URL(r.url()).pathname,r.status())})
  page.on('console',m=>{if(m.type()==='error'&&/frame|zx-office|GenOffice/i.test(m.text())) console.log(m.text().replace(/token=[^& ]+/g,'hidden').slice(0,160))})
  console.log('origin',await page.evaluate(()=>location.origin))
  if (!await office.isVisible()) await enter()
  const frame=page.frameLocator('iframe.zx-office-frame')
  const editor=frame.locator('.ProseMirror').first()
  if(mode==='start'||mode==='state') {
    await sleep(mode==='start'?4500:100)
    console.log('bar',(await office.innerText()).slice(0,180))
    if(await page.locator('.zx-office-frame').count()) console.log('frame',await frame.locator('body').innerText({ timeout:12000 }).then(t=>t.slice(0,165)))
    if(mode==='start') await editor.waitFor({timeout:15000})
  }
  const button=name=>office.getByRole('button',{name,exact:true})
  if(mode==='open') await button('打开').click()
  if(mode==='new') await button('新建').click()
  if(mode==='save') await button('保存').click()
  if(mode==='saveas') await button('另存为').click()
  if(mode==='capture'||mode==='reopen'||mode==='small') {
    await editor.waitFor()
    const b=await page.locator('.zx-office-frame').boundingBox()
    console.log('size',b,'text',(await editor.innerText()).slice(0,100))
    await page.screenshot({path:join(out,mode+'.png'),clip:{x:b.x,y:b.y,width:b.width,height:Math.min(440,b.height)},scale:'css'})
  }
  if(mode==='edit') {
    const assert=(await import('node:assert/strict')).default
    await editor.getByText('30 天内付款。',{exact:true}).first().waitFor()
    await editor.click()
    const k=page.keyboard
    await k.press('Control+Home')
    for(let i=0;i<2;i++)await k.press('Shift+ArrowRight')
    await k.type('45')
    await k.press('Control+End')
    await k.type('-OK')
    await k.press('Control+Home')
    for(let i=0;i<4;i++)await k.press('Shift+ArrowRight')
    await button('修订替换').click()
    const input=office.locator('input')
    await input.waitFor()
    assert.equal(await input.inputValue(),'45 天')
    await input.fill('45 个自然日')
    await button('应用修订').click()
    await editor.locator('.doc-ins').first().waitFor()
    await editor.locator('.doc-del').first().waitFor()
    await button('← 返回').click()
    await enter()
    await editor.locator('.doc-ins').first().waitFor()
    assert.match(await editor.innerText(),/KW-001-OK/)
    console.log('PASS: selection, revision, retained manual edit after return')
  }
} finally { await browser.close() }
