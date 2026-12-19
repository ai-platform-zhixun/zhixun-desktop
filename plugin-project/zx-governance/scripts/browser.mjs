import {preview} from './dev.mjs'
import {createRequire} from 'node:module'
import {mkdtemp,rm,access,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const require=createRequire(import.meta.url)
const {chromium}=require('../../../node_modules/.pnpm/playwright@1.61.1/node_modules/playwright')
const chrome=process.env.CHROME_PATH||join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-win64/chrome-headless-shell.exe')
await access(chrome)
const dir=resolve(process.argv[2]||fileURLToPath(new URL('../',import.meta.url)))
const profile=await mkdtemp(join(tmpdir(),'zx-gov-browser-'))
const out=process.env.ZX_GOV_REPORT
let app,browser
try{
  app=await preview(dir,profile)
  browser=await chromium.launch({executablePath:chrome})
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(!r.url().startsWith(app.url+'/'))errors.push(r.url())})
  page.setDefaultTimeout(4000)
  const click=name=>page.getByRole('button',{name,exact:true}).first().click()
  const see=text=>page.getByText(text,{exact:true}).first().waitFor()
  async function shot(label,width,dark){
    await page.setViewportSize({width,height:840})
    await page.evaluate(dark=>document.documentElement.dataset.theme=dark?'dark':'light',dark)
    await page.waitForTimeout(160)
    const overflow=await page.locator('.gov, .gov main, .gov article, .gov aside').evaluateAll(nodes=>nodes.filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.tagName))
    assert.deepEqual(overflow,[])
    if(out){await mkdir(out,{recursive:true});await page.screenshot({path:join(out,label+'.png')})}
  }
  await page.goto(app.url)
  await see('确认来源')
  await shot('start',1440,false)
  await shot('phone',375,true)
  await shot('narrow',980,false)
  await click('确认来源')
  await see('确认条款')
  await shot('clauses',1280,true)
  await click('确认条款')
  await click('确认评测集')
  await click('建立演练索引')
  await click('开始评测')
  await see('判对')
  await see('待判分')
  await shot('check',1360,false)
  page.on('dialog',dialog=>dialog.accept())
  await click('重新评测')
  await see('改善 0 · 退步 0 · 持平 10 · 不可比 0')
  await page.reload()
  await see('改善 0 · 退步 0 · 持平 10 · 不可比 0')
  for(let i=0;i<10;i++){
    await click('判对')
    await see('已复核 '+(i+1)+' / 10')
  }
  await click('确认验收')
  await click('开通演练查询')
  await see('查询制度')
  await page.reload()
  await page.getByPlaceholder('输入制度问题').fill('交易密码泄露的后果谁承担？')
  await click('查询制度')
  await see('第二十六条')
  await shot('answer',1180,true)
  await page.getByPlaceholder('输入制度问题').fill('今天天气如何')
  await click('查询制度')
  await see('本版资料没有足够依据，请转人工核实。')
  await click('实库治理')
  await see('未配置 WeKnora')
  await click('公开制度演练')
  await see('查询制度')
  // An optional, local challenge set exercises a blocked release through the same UI.
  if(process.env.ZX_GOV_CHALLENGE){
    await click('恢复演练样本')
    await click('确认来源')
    await click('确认条款')
    await page.locator('input[accept=".json"]').setInputFiles(process.env.ZX_GOV_CHALLENGE)
    await see('28 道题 · 8 道拒答')
    await click('确认评测集')
    await click('建立演练索引')
    await click('开始评测')
    await see('判对')
    await see('应拒未拒')
    await click('仅看异常 11')
    await shot('priority',1360,true)
    await shot('priority-small',375,false)
    assert.ok(await page.locator('ol [aria-current]').evaluate(node=>{
      const r=node.getBoundingClientRect()
      return r.left>=0 && r.right<=window.innerWidth
    }),'窄屏应能看到当前治理步骤')
    await page.setViewportSize({width:1360,height:840})
    for(let i=1;i<=28;i++){
      const correct=await page.getByRole('button',{name:'判对',exact:true}).isEnabled()
      await click(correct?'判对':'判错')
      await see('已复核 '+i+' / 28')
      if(i===11)assert.equal(await page.getByRole('button',{name:'全部 28'}).getAttribute('aria-pressed'),'true')
    }
    await click('确认验收')
    await page.getByRole('alert').filter({hasText:'质量未达标'}).waitFor()
    await see('4 / 6')
    await shot('rejected',1360,false)
    console.log('通过 · 导入扩展题、28 题模拟判分、质量门禁阻止开通')
  }
  assert.deepEqual(errors,[])
  console.log('通过 · 两种主题、四种宽度、六步确认、10 题复核、重开、回答与拒答、实库隔离，无外部页面请求')
}finally{
  await browser?.close()
  await app?.close()
  if(profile.startsWith(join(tmpdir(),'zx-gov-browser-')))await rm(profile,{recursive:true,force:true})
}
