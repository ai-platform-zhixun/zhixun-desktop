import { OfficeService } from '../dist/index.js'
import { createRequire } from 'node:module'
import { mkdtemp, rm, writeFile, mkdir, copyFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
const require = createRequire(resolve(import.meta.dirname,'../../../../KnowWork-research/GenOffice-KW/package.json'))
const { _electron } = require('playwright')
const temp = await mkdtemp(join(tmpdir(),'zx-probe-'))
const service = new OfficeService(join(temp,'engine'))
const origin = 'dsh-app://app'
let app
try {
  const out=resolve(import.meta.dirname,'../.evidence')
  await mkdir(out,{recursive:true})
  const file=join(temp,'contract.docx')
  await copyFile(resolve(import.meta.dirname,'../../../../KnowWork-research/DualWriteLab/word-run-q6UhC4/original.docx'),file)
  await mkdir(join(temp,'engine'))
  await writeFile(join(temp,'engine/recent.json'),JSON.stringify([file]))
  const url=await service.start(origin)
  const entry=join(temp,'parent.cjs')
  await writeFile(entry,"const {app,BrowserWindow,protocol}=require('electron');protocol.registerSchemesAsPrivileged([{scheme:'dsh-app',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);let win;app.whenReady().then(()=>{protocol.handle('dsh-app',req=>new URL(req.url).pathname==='/icon.png'?new Response(require('node:fs').readFileSync("+JSON.stringify(resolve(import.meta.dirname,'../../../apps/desktop/resources/dce-harness/icon.png'))+"),{headers:{'Content-Type':'image/png'}}):new Response('<body></body>',{headers:{'Content-Type':'text/html'}}));win=new BrowserWindow({width:1150,height:840,show:false});win.loadURL('dsh-app://app/')})")
  app = await _electron.launch({executablePath:require('electron'),args:['--user-data-dir='+join(temp,'parent'),entry]})
  const page=await app.firstWindow()
  page.on('pageerror',e=>console.log('error',e.message.slice(0,200)))
  page.on('console',m=>{if(m.type()==='error') console.log(m.text().replace(/token=[^& ]+/g,'token=hidden').slice(0,160))})
  page.setDefaultTimeout(14000)
  const { build }=require('esbuild')
  const fixture=await build({stdin:{ contents:`
    import {createRoot} from 'react-dom/client'
    import {createElement} from 'react'
    import {apply} from './src/client'
    const container=document.createElement('div')
    document.body.style='margin:0;color-scheme:light dark'
    container.style='height:100vh'
    document.body.append(container)
    const root=createRoot(container)
    apply({layout:{selectPanel:()=>{window.returned=true}},effect:f=>f(),
      slots:{inject:(_n,f)=>f(),register:({key},C)=>{if(key==='zx-office')root.render(createElement(C))}}})
    `,resolveDir:resolve(import.meta.dirname,'..')},bundle:true,jsx:'automatic',nodePaths:[resolve(import.meta.dirname,'../../../../KnowWork-research/GenOffice-KW/node_modules')],loader:{'.css':'text'},write:false})
  await page.evaluate(url=>{window.fetch=async()=>Response.json({url})},url)
  await page.addScriptTag({content:fixture.outputFiles[0].text})
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  const recent=page.locator('.zx-docs button').first()
  await page.locator('img.zx-brand').evaluate(img=>img.decode())
  assert.equal(await page.locator('strong:has(img.zx-brand)').innerText(),'智询')
  try{ await recent.waitFor() }catch(err){console.log((await page.locator('body').innerText()).slice(0,195));throw err}
  const shot=await app.evaluate(async({BrowserWindow})=>(await BrowserWindow.getAllWindows()[0].webContents.capturePage()).resize({width:980}).toPNG().toString('base64'))
  await writeFile(join(out,'home-test.png'),Buffer.from(shot,'base64'))
  for (const [width,theme] of [[610,'dark'],[635,'light'],[1024,'dark']]) {
    await app.evaluate(({BrowserWindow},w)=>BrowserWindow.getAllWindows()[0].setContentSize(w,740),width)
    await page.emulateMedia({colorScheme:theme})
    await page.waitForFunction(w=>Math.abs(innerWidth-w)<3,width)
    const fits=await page.locator('.zx-scroll').evaluate(el=>el.scrollWidth<=el.clientWidth)
    assert.ok(fits,'Horizontal overflow at '+width)
    const view=await app.evaluate(async({BrowserWindow})=>(await BrowserWindow.getAllWindows()[0].webContents.capturePage()).resize({width:Math.min(920,BrowserWindow.getAllWindows()[0].getContentSize()[0])}).toPNG().toString('base64'))
    await writeFile(join(out,'home-'+width+'.png'),Buffer.from(view,'base64'))
  }
  await click('收藏 contract.docx')
  await page.locator('aside button').filter({hasText:'收藏'}).click()
  assert.equal(await recent.count(),1)
  await click('取消收藏 contract.docx')
  assert.equal(await recent.count(),0)
  await page.locator('aside button').filter({hasText:'最近'}).first().click()
  await page.getByLabel('搜索文档').fill('zz-q')
  await page.getByText('没有匹配的文档').waitFor()
  await page.getByLabel('搜索文档').fill('')
  await click('新建 Word 文档')
  await page.frameLocator('iframe').locator('.ProseMirror').first().waitFor()
  await click('文档首页')
  await recent.click()
  const editor=page.frameLocator('iframe').locator('.ProseMirror').first()
  try{await editor.getByText('30 天内付款。',{exact:true}).first().waitFor()}catch(err){console.log((await page.locator('body').innerText()).slice(0,200));throw err}
  await editor.click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type('-handwritten')
  await page.getByText('未保存',{exact:true}).waitFor()
  await click('文档首页')
  await click('新建 Word 文档')
  await page.getByText(/当前文档尚未保存/).waitFor()
  await page.locator('.zx-resume').click()
  assert.match(await editor.innerText(),/handwritten/)
  console.log('PASS: favorite, filter, search, open recent, dirty guard, resume')
} finally {
  await app?.close()
  service.close()
  await rm(temp,{recursive:true,force:true,maxRetries:10,retryDelay:400})
}
