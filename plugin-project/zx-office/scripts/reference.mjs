import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join,resolve } from 'node:path'
import { createRequire } from 'node:module'
const main = process.argv.includes('--upstream')
const kw = resolve(import.meta.dirname,'../../../../KnowWork-research',main?'GenOffice':'GenOffice-KW')
const require = createRequire(join(kw,'package.json'))
const { _electron } = require('playwright')
const out = resolve(import.meta.dirname,'../.evidence')
const profile = await mkdtemp(join(tmpdir(),'zx-original-'))
let app
try {
  await mkdir(out,{recursive:true})
  await writeFile(join(profile,'app-settings.json'),JSON.stringify({onboardingSeen:true,mcpEnabled:false,autoUpdateCheck:false}))
  const env = { ...process.env,GENOFFICE_LANG:'zh-CN',GENOFFICE_USER_DATA:profile,GENOFFICE_NO_SPARE_VIEW:'1' }
  delete env.ELECTRON_RUN_AS_NODE
  app=await _electron.launch({executablePath:require('electron'),args:[join(kw,'apps/shell'),join(kw,'../DualWriteLab/word-run-q6UhC4/original.docx')],env})
  let page
  for(let i=0;i<120;i++){
    page=app.windows().find(w=>w.url().includes('://docs/'))
    if(page) break
    await new Promise(r=>setTimeout(r,200))
  }
  await page.locator('.ProseMirror').getByText('30 天内付款。',{exact:true}).first().waitFor({timeout:20000})
  await page.waitForTimeout(800)
  const width=await page.evaluate(()=>innerWidth)
  await page.screenshot({path:join(out,main?'upstream.png':'reference.png'),clip:{x:0,y:0,width,height:440},scale:'css'})
  console.log('Reference UI',width)
} finally {
  await app?.close()
  await rm(profile,{recursive:true,force:true,maxRetries:12,retryDelay:300})
}
