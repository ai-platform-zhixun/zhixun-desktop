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
  await shot('check',1360,false)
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
  assert.deepEqual(errors,[])
  console.log('通过 · 两种主题、四种宽度、六步确认、10 题复核、重开、回答与拒答、实库隔离，无外部页面请求')
}finally{
  await browser?.close()
  await app?.close()
  if(profile.startsWith(join(tmpdir(),'zx-gov-browser-')))await rm(profile,{recursive:true,force:true})
}
