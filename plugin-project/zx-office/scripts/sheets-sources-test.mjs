import {join} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {nativePicker} from './native-picker.mjs'

export async function verifySources({page,frame,grid,title,out,click,live}){
  let dir=join(out,'attendance-e03')
  let expected=JSON.parse(await readFile(join(dir,'expected.json'),'utf8'))
  const reports=Array.from({length:5},(_,i)=>'0'+(i+1)+'-部门考勤.xlsx')
  const checkHashes=async()=>{
    for(const [name,hash] of Object.entries(expected.sha256))
      assert.equal(createHash('sha256').update(await readFile(join(dir,name))).digest('hex'),hash,name)
  }
  await checkHashes()
  await grid.evaluate((_,live)=>{
    const audit=window.sourceAudit={receipts:[],calls:[]}
    window.addEventListener('zx-office-receipt',event=>audit.receipts.push(event.detail))
    if(live)return
    const listeners=new Set()
    Object.assign(window.desktopApi,{
      onAiStream(fn){listeners.add(fn);return ()=>listeners.delete(fn)},
      async aiStream({requestId,tools,messages}){
        const send=c=>listeners.forEach(fn=>fn({requestId,...c}))
        const next=audit.next
        if(next){
          audit.next=null
          audit.calls.push(tools.map(t=>t.name))
          send({type:'tool-call',toolCall:{id:crypto.randomUUID(),name:next.name,input:next.input}})
        }else{
          audit.unexpectedContinuation=true
          send({type:'error',error:'本地核对完成后不应再次请求模型'})
          return
        }
        send({type:'done'})
      },
    })
  },live)
  const input=frame.locator('.ai-composer textarea:visible').first()
  const attach=async names=>{
    const files=names.map(n=>join(dir,n))
    if(!live)await grid.evaluate((_,files)=>{
      const api=window.desktopApi
      api.pickAttachments=()=>api.addAttachmentPaths(files)
    },files)
    await frame.locator('.ai-composer .ai-plus > button').first().click({timeout:5000})
    const add=frame.locator('.ai-plus-pop .ai-plus-item').first()
    await Promise.all([add.click({timeout:5000}),live?nativePicker(files):Promise.resolve()])
    await frame.locator('.ai-attachments .ai-attachment-card').nth(files.length-1).waitFor({timeout:12000})
    console.log('Attached',names.length)
  }
  const ask=async(prompt,keys=null)=>{
    console.log('Start',keys==='finance'?'reconcile':keys?'compare':'merge')
    const start=Date.now()
    const count=await grid.evaluate((_,keys)=>{
      const audit=window.sourceAudit
      audit.next=keys==='finance'?{name:'reconcile_receivables',input:{}}:keys?{name:'compare_attached_workbooks',input:{keys}}:{name:'merge_attached_workbooks',input:{}}
      return audit.receipts.length
    },keys)
    await input.fill(prompt)
    await input.press('Enter')
    const receipt=await grid.evaluate(async(_,i)=>{
      const until=Date.now()+180000
      while(!window.sourceAudit.receipts[i]){
        if(Date.now()>until)throw Error('No run receipt')
        await new Promise(r=>setTimeout(r,150))
      }
      return window.sourceAudit.receipts[i]
    },count)
    await title.getByText('智询处理中').waitFor({state:'hidden',timeout:35000})
    await page.waitForTimeout(450)
    const answer=await frame.locator('.ai-msg-assistant').last().innerText()
    console.log('Receipt',Date.now()-start,receipt.changes,receipt.errors,answer.slice(-590))
    if(!live)assert.equal(await grid.evaluate(()=>!!window.sourceAudit.unexpectedContinuation),false)
    return {answer,receipt}
  }
  const sheets=()=>grid.evaluate(()=>window.__genofficeDebug.univerAPI.getActiveWorkbook().getSheets().map(s=>s.getSheetName()))
  const base=await sheets()
  const dirty=title.getByText('未保存',{exact:true})
  const undo=async()=>{
    await frame.locator('.copilot .ai-undo-btn').last().click({timeout:5000})
    for(let i=0;i<45&&(await sheets()).length>base.length;i++)await page.waitForTimeout(140)
    assert.deepEqual(await sheets(),base)
  }
  if(!live&&!process.argv.includes('--large-only')){
    await attach(['工时明细.xlsx','除零.xlsx'])
    const failed=await ask('请合并这两份附件，分别导入为工作表。')
    assert.match(failed.answer,/工时!C2/)
    assert.equal(failed.receipt.changes,0)
    assert.deepEqual(await sheets(),base)
    await attach(['未缓存.xlsx','损坏.xlsx'])
    assert.equal((await ask('请合并附件到当前工作簿')).receipt.changes,0)
    assert.deepEqual(await sheets(),base)
    await attach(['旧缓存.xlsx','未缓存.xlsx'])
    await grid.evaluate(()=>{
      const api=window.__genofficeDebug.univerAPI
      let inserts=0
      window.sourceAudit.stop=api.addEvent(api.Event.BeforeCommandExecute,event=>{
        if(event.id==='sheet.command.insert-sheet'&&++inserts===2)event.cancel=true
      })
    })
    const partial=await ask('请合并本次附件，分表导入当前工作簿。')
    await grid.evaluate(()=>window.sourceAudit.stop.dispose())
    assert.equal(partial.receipt.changes,1)
    assert.match(partial.answer,/导入中断，已完成 1 张/)
    assert.deepEqual(await sheets(),[...base,'工时'])
    await undo()
    // Follow-up without re-attaching must not pull in earlier broken inputs.
    const imported=await ask('请重新合并刚才的附件，分表导入当前工作簿。')
    assert.equal(imported.receipt.changes,1)
    assert.match(imported.answer,/2 个来源公式/)
    assert.deepEqual(await sheets(),[...base,'工时','工时 (2)'])
    const values=await grid.evaluate(()=>window.__genofficeDebug.univerAPI.getActiveWorkbook().getSheets().slice(1).map(s=>s.getRange('C2').getValue()))
    assert.deepEqual(values,[480,480])
    await undo()
    console.log('PASS corrupt, division error, missing/stale cache, both 480, sheet naming, undo')
  }
  await attach(['00-考勤基准.xlsx',...reports])
  const compared=await ask('只读比对本次六份附件，以第一份考勤基准为准，按工号、日期两个字段核对其他五份，列出缺漏、重复和内容差异。不要修改工作簿。',['工号','日期'])
  assert.equal(compared.receipt.readOnly,true)
  assert.equal(compared.receipt.changes,0)
  assert.deepEqual(await sheets(),base)
  for(const phrase of ['15500 行','15501 行','一致 15496 项','未匹配 2 项','多报 1 项','内容不同 1 项','重复键 1 组','空键 1 行'])
    assert.ok(compared.answer.includes(phrase),phrase)
  console.log('PASS full comparison')
  if(process.argv.includes('--reconcile')){
    const diff=await ask('请按工号、日期比对刚才六份考勤附件，以第一份为基准，生成差异清单。',['工号','日期'])
    assert.equal(diff.receipt.changes,1)
    assert.deepEqual(await sheets(),[...base,'差异清单'])
    await undo()
    console.log('PASS attendance report undo')
  }
  await attach(reports)
  const merge='将本次添加的五份部门考勤附件按表头对齐，按行合并成一张新工作表，保留重复行和来源。'
  const added=await ask(merge)
  assert.equal(added.receipt.changes,1)
  assert.match(added.answer,/15501 行/)
  assert.deepEqual(await sheets(),[...base,'合并明细'])
  await dirty.waitFor()
  if(!live){
    await attach(reports)
    const retry=await ask(merge)
    assert.match(retry.answer,/已在本工作簿中导入/)
    assert.equal(retry.receipt.changes,0)
    assert.deepEqual(await sheets(),[...base,'合并明细'])
  }
  const save=async(prefix,names)=>{
    const name=prefix+'-'+Date.now()+'.xlsx'
    const target=join(out,name)
    const start=Date.now()
    await Promise.all([click('另存为'),nativePicker(target)])
    await title.filter({hasText:name}).waitFor({timeout:90000})
    await dirty.waitFor({state:'hidden'})
    console.log('Saved',name,Date.now()-start)
    await click('新建')
    await title.filter({hasText:name}).waitFor({state:'hidden'})
    await click('最近工作簿')
    await page.locator('dialog .zx-file').filter({hasText:name}).click()
    await title.filter({hasText:name}).waitFor({timeout:65000})
    assert.deepEqual(await sheets(),[...base,...names])
    await checkHashes()
    console.log('PASS saved and reopened',name)
  }
  await save('attendance',['合并明细'])
  if(!process.argv.includes('--reconcile'))return
  await click('新建')
  await title.filter({hasText:'attendance-'}).waitFor({state:'hidden'})
  dir=join(out,'finance-e04')
  expected=JSON.parse(await readFile(join(dir,'expected.json'),'utf8'))
  await checkHashes()
  const report='请用刚才添加的应收台账和银行流水生成对账结果表，包含匹配明细、差异清单和双方核平。'
  const inspect='只读核对本次应收台账和银行流水，按账单号、币种和期间核对，列出两侧余额和异常。'
  const finance=async(prompt,summary,write=false)=>{
    const {receipt,answer}=await ask(prompt,'finance')
    assert.equal(receipt.changes,write?1:0)
    assert.equal(receipt.readOnly,!write)
    assert.match(answer,summary)
    assert.deepEqual(await sheets(),write?[...base,'匹配明细','差异清单','双方核平']:base)
  }
  if(!live){
    await attach(['应收台账.xlsx','待核流水.xlsx'])
    await finance(inspect,/不完整/)
    await attach(['应收台账.xlsx','更正流水.xlsx'])
    await finance(report,/匹配 139\.99.*未收 60\.01/,true)
    await undo()
    console.log('PASS invalid amount, duplicate, corrected balance and undo')
  }
  await attach(['应收台账.xlsx','银行流水.xlsx'])
  const standard=/应收 200\.00.*净收 149\.00.*匹配 140\.00.*未收 60\.00.*未匹配 9\.00/
  await finance(inspect,standard)
  await finance(report,standard,true)
  await save('reconcile',['匹配明细','差异清单','双方核平'])
}
