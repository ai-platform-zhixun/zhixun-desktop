import assert from 'node:assert/strict'
import {randomUUID,createHash} from 'node:crypto'
import {join,basename} from 'node:path'
import {readFile} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {fileAction,goHome} from './office-actions.mjs'
import {nativePicker} from './native-picker.mjs'

const digest=async path=>createHash('sha256').update(await readFile(path)).digest('hex')
const dirty=page=>page.locator('.zx-status').getByText('未保存',{exact:true})
async function saveAs(page,out,label){
  const file=join(out,label+'-'+randomUUID()+'.docx')
  await Promise.all([fileAction(page)('另存为'),nativePicker(file)])
  await dirty(page).waitFor({state:'hidden'})
  console.log('Saved',basename(file),await digest(file))
  return file
}

export async function verifyToc({page,out}){
  await page.locator('.zx-actions nav').getByText('文字',{exact:true}).click()
  const home=page.locator('.wh-home')
  await home.locator('.wh-categories').getByText('技术评估').click()
  await home.locator('.wh-preview').click()
  await home.getByRole('button',{name:'使用模板'}).click()
  const frame=page.frameLocator('iframe.zx-office-frame:visible')
  await frame.locator('.ProseMirror').first().getByText('背景与引入必要性',{exact:false}).first().waitFor({timeout:40000})
  await saveAs(page,out,'report-toc')
  await frame.getByText(/更新整个目录/).first().waitFor({timeout:3000})
  console.log('PASS dynamic TOC delivery reminder')
}

async function held(path,work){
  const child=spawn('pwsh',['-NoProfile','-Command',
    '$ErrorActionPreference="Stop";$s=[IO.File]::Open($env:ZX_LOCK_FILE,"Open","Read","Read");try{[Console]::WriteLine("ready");[Console]::ReadLine()|Out-Null}finally{$s.Dispose()}'],
    {windowsHide:true,env:{...process.env,ZX_LOCK_FILE:path}})
  const done=once(child,'close')
  try{
    const [data]=await Promise.race([once(child.stdout,'data'),done])
    assert.equal(String(data).trim(),'ready')
    await work()
  }finally{child.stdin.end('\n');await done}
}

export async function verifyMinutesDelivery({page,editor,frame,selectText,out,home,replay}){
  const click=fileAction(page)
  const replace=async(a,b)=>{
    await selectText(editor,a)
    await page.keyboard.insertText(b)
    await editor.getByText(b,{exact:false}).first().waitFor()
    await dirty(page).waitFor()
  }
  const reopen=async(file,text)=>{
    await click('新建')
    await frame.locator('.zx-minutes').waitFor({state:'detached'})
    await goHome(page)
    await home.getByRole('button',{name:'最近文件',exact:true}).click()
    await home.locator('.zx-file').filter({hasText:basename(file)}).click()
    await editor.getByText(text,{exact:false}).first().waitFor()
  }
  if(process.argv.includes('--word-layout')){
    const first='会议仅同意在测试环境对 2 个系统开展验证，未批准接入生产环境。'
    const second='扩大范围须另行审议。'
    await editor.getByText('【会议结论及意见】',{exact:false}).first().click()
    await page.keyboard.press('Home')
    if(replay)await editor.evaluate((el,html)=>{
      const index=Array.from(el.children).filter(p=>p.tagName==='P').findIndex(p=>p.textContent.includes('【会议结论及意见】'))
      if(index<0)throw Error('Missing decision')
      window.splitDecision={startBlockIndex:index,endBlockIndex:index,html}
    },'<p>'+first+'</p><p>'+second+'</p>')
    const input=frame.locator('.ai-dock textarea:visible').first()
    await input.fill('请只将包含【会议结论及意见】的整段替换为以下两段，原样保留其他段落。请使用 replace_blocks。\n'+first+'\n'+second)
    await input.press('Enter')
    await editor.getByText(first,{exact:false}).first().waitFor({timeout:90000})
    await frame.locator('html[data-zx-writing]').waitFor({state:'detached',timeout:90000})
    assert.ok(!(await editor.innerText()).includes('【会议结论及意见】'))
    await editor.getByText(second,{exact:false}).first().waitFor()
    const a=await saveAs(page,out,'minutes-T04')
    const hash=await digest(a)
    await replace('2 个系统','1 个系统')
    const b=await saveAs(page,out,'minutes-T09')
    assert.equal(await digest(a),hash)
    await reopen(b,first.replace('2 个','1 个'))
    await editor.getByText(second,{exact:false}).first().waitFor()
    console.log('PASS split decision and correction, originals retained')
    return
  }
  await replace('【单位】','合成一部')
  const file=await saveAs(page,out,'lock-original')
  const blocked=async(expected,pattern=/占用.*(关闭|解除).*另存/)=>{
    const hash=await digest(file)
    await click('保存')
    await frame.getByText(pattern).first().waitFor()
    const status=(await frame.locator('body').innerText()).split('\n').filter(s=>/占用|未能保存|保存失败|无法保存/.test(s)).join()
    console.log('Save status',status.replace(/[a-z]:[\\/].*/i,'[path]').slice(0,125))
    assert.match(status,pattern)
    assert.doesNotMatch(status,/EBUSY|EPERM|[a-z]:[\\/]/i)
    assert.equal(await digest(file),hash)
    await dirty(page).waitFor()
    assert.ok((await editor.innerText()).includes(expected))
  }
  await replace('合成一部','合成二部')
  await held(file,()=>blocked('合成二部'))
  await click('保存')
  await dirty(page).waitFor({state:'hidden'})
  const retry=await digest(file)
  await reopen(file,'合成二部')
  await replace('合成二部','合成三部')
  let copy
  await held(file,async()=>{
    await blocked('合成三部')
    await Promise.all([click('另存为'),nativePicker(file,true)])
    await dirty(page).waitFor()
    copy=await saveAs(page,out,'lock-copy')
  })
  assert.equal(await digest(file),retry)
  await reopen(copy,'合成三部')
  console.log('PASS locked retry, cancel and save copy, original unchanged')
  await reopen(file,'合成二部')
  await replace('合成二部','合成四部')
  const {chmod}=await import('node:fs/promises')
  await chmod(file,0o444)
  try{await blocked('合成四部',/权限.*另存/)}finally{await chmod(file,0o600)}
  assert.equal(await digest(file),retry)
  const alternate=await saveAs(page,out,'denied-copy')
  await reopen(alternate,'合成四部')
  console.log('PASS read-only destination, alternate save and reopen')
}
