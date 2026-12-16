import assert from 'node:assert/strict'
import { join } from 'node:path'
import { once } from 'node:events'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFile, writeFile, stat, utimes, readdir, mkdir, copyFile } from 'node:fs/promises'

export async function nativePicker(path){
  // Only the isolated native test owns its editor directly. Never drive a daily preview's picker.
  const owner = ['native-test.mjs','home-test.mjs'].some(file=>process.argv[1]===join(import.meta.dirname,file)) ? ['-OwnerPid',String(process.pid)] : []
  await promisify(execFile)('pwsh',['-NoProfile','-File',join(import.meta.dirname,'dialog.ps1'),'-Path',path,...owner],{windowsHide:true,timeout:18000})
}

export async function verifyHistory({service,origin,app,page,frame,editor,file,click,out}) {
  const original=await readFile(file)
  const copy=join(out,'recovered-'+Date.now()+'.docx')
  const saved=page.getByText('草稿已保留',{exact:true})
  const dialog=page.getByRole('dialog')
  const preview=dialog.locator('article')
  await app.evaluate(({BrowserWindow})=>{
    const win=BrowserWindow.getAllWindows()[0]
    win.setSkipTaskbar(true)
    win.setOpacity(0)
    win.showInactive()
  })
  const shot=async(width,scheme)=>{
    await app.evaluate(({BrowserWindow},w)=>BrowserWindow.getAllWindows()[0].setContentSize(w,800),width)
    await page.emulateMedia({colorScheme:scheme})
    await page.waitForTimeout(350)
    assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth))
    await dialog.screenshot({path:join(out,'versions-'+scheme+'.png')})
  }
  const type=async value=>{
    const prior=await page.locator('.zx-snapshot').getAttribute('title',{timeout:350}).catch(()=>null)
    await editor.focus()
    await page.keyboard.press('Control+End')
    await page.keyboard.type(value)
    assert.ok((await editor.innerText()).includes(value))
    try{
      if(prior)await page.waitForFunction(old=>document.querySelector('.zx-snapshot')?.title!==old,prior,{timeout:8000})
      await saved.waitFor({timeout:10000})
      console.log('Fresh snapshot',value,prior,await saved.getAttribute('title'))
    }
    catch(e){console.log((await page.locator('.zx-office').innerText()).slice(0,165));throw e}
  }
  await type('-RECOVER')
  await click('版本历史')
  await click('保留当前版本')
  await preview.getByText(/RECOVER/).first().waitFor()
  await click('关闭版本历史')
  await type('-HUMAN')
  await click('版本历史')
  await dialog.locator('nav button').filter({hasText:'恢复草稿'}).first().click()
  await preview.getByText(/预览范围内正文一致/).waitFor()
  assert.match(await preview.locator('p').first().innerText(),/RECOVER-HUMAN/)
  console.log('PASS latest draft text before forced shutdown')
  await dialog.locator('nav button').filter({hasText:'手动保留'}).first().click()
  await preview.getByText('当前文档',{exact:true}).waitFor()
  assert.match(await preview.innerText(),/HUMAN/)
  await shot(1260,'light')
  await shot(610,'dark')
  await click('关闭版本历史')
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setContentSize(1280,820))
  assert.deepEqual(await readFile(file),original)
  const storageState=async()=>{
    const files=await readdir(service.profile)
    console.log('Local state present',files.includes('Local State'), 'size', await stat(join(service.profile,'Local State')).then(s=>s.size,()=>0))
  }
  await storageState()
  const child=service.child
  const exit=once(child,'exit')
  child.kill()
  await exit
  await page.getByRole('button',{name:'重新连接'}).waitFor()
  if(process.argv.includes('--fresh-profile')){
    // Restart this synthetic fixture with the same Windows account but no Chromium profile keys.
    const fresh=join(service.profile,'empty-profile')
    await mkdir(fresh)
    await copyFile(join(service.profile,'zx-versions.sqlite'),join(fresh,'zx-versions.sqlite'))
    service.profile=fresh
    assert.deepEqual(await readdir(fresh),['zx-versions.sqlite'])
    console.log('PASS isolated restart with only the saved version database')
  }
  const url=await service.start(origin)
  await page.evaluate(url=>{window.fetch=async()=>Response.json({url})},url)
  await click('重新连接')
  await page.getByText('有待恢复草稿').waitFor()
  await click('文档首页')
  await click('版本历史')
  await storageState()
  try{await preview.getByText(/RECOVER-HUMAN/).first().waitFor()}
  catch(e){console.log('After reconnect',(await dialog.innerText()).slice(-350));throw e}
  await click('打开为副本')
  try{await editor.getByText(/RECOVER-HUMAN/).first().waitFor()}
  catch(e){console.log((await page.locator('.zx-office').innerText()).slice(-260));throw e}
  await page.getByText('未保存',{exact:true}).waitFor()
  await Promise.all([click('另存为'),nativePicker(copy)])
  await page.waitForTimeout(1000)
  console.log('saved state',(await page.locator('.zx-office').innerText()).slice(0,130))
  await page.getByText('未保存',{exact:true}).waitFor({state:'hidden'})
  assert.deepEqual(await readFile(file),original)
  console.log('PASS crash recovery, reconnect, separate Save As, original unchanged',copy)
  await type('-NEW')
  const recovered=await readFile(copy)
  const external=Buffer.from(recovered)
  external[11]^=1
  const time=await stat(copy)
  await writeFile(copy,external)
  await utimes(copy,time.atime,time.mtime)
  await click('保存')
  await frame.getByText(/磁盘文件已被修改/).first().waitFor()
  assert.deepEqual(await readFile(copy),external)
  assert.match(await editor.innerText(),/HUMAN-NEW/)
  await writeFile(copy,recovered)
  console.log('PASS external same-size change did not get overwritten')
  await click('版本历史')
  await dialog.locator('nav button').filter({hasText:'手动保留'}).first().click()
  await click('打开为副本')
  await dialog.waitFor({state:'hidden'})
  assert.doesNotMatch(await editor.innerText(),/HUMAN/)
  await click('版本历史')
  await dialog.locator('nav button').filter({hasText:'手动保留'}).first().click()
  await preview.getByText(/HUMAN-NEW/).first().waitFor()
  await click('删除')
  await click('确认删除此版本')
  await click('关闭版本历史')
  console.log('PASS restore preserved subsequent edits, deletion confirmed')
}
