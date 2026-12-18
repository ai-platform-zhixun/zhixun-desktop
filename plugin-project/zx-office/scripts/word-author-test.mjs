import assert from 'node:assert/strict'
import {randomUUID,createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {basename,join} from 'node:path'
import {fileAction,goHome} from './office-actions.mjs'
import {nativePicker} from './native-picker.mjs'

const sentence='项目组计划在 5 个系统中开展相关的测试工作，目前正在积极进行测试的准备工作。'
const compact='项目组计划在 5 个系统中测试，正在做准备。'
const polish='项目组计划在 5 个系统中开展测试，正积极筹备。'
const paragraph=sentence+'人工保留句。'+sentence+'请按时反馈。'
const digest=async path=>createHash('sha256').update(await readFile(path)).digest('hex')

async function observe(editor,replay){
  await editor.evaluate((_,{replay,polish,compact})=>{
    const api=window.desktop
    const actual=api.aiStream
    const listeners=new Set()
    window.audit=[]
    window.testMode='normal'
    if(replay){
      api.onAiStream=fn=>{listeners.add(fn);return ()=>listeners.delete(fn)}
      api.aiStreamCancel=async()=>{}
    }
    api.aiStream=request=>{
      const {messages,tools,system,requestId}=request
      const text=JSON.stringify(messages)
      window.audit.push({one:messages.length===1,history:!!request.zxRun,tools:tools?.length??0,
        rules:system.includes('汇报材料仅能证明汇报内容'),outside:/人工保留句|请按时反馈|主持人总结|参会人员/.test(text)})
      if(!replay)return actual(request)
      const emit=chunk=>listeners.forEach(fn=>fn({...chunk,requestId}))
      const mode=window.testMode
      const respond=()=>{
        const value=system.includes('只压缩')?compact:polish
        emit({type:'delta',text:JSON.stringify({text:mode==='quantity'?value.replace('5','8'):value})})
        emit({type:'done',stopReason:'stop'})
      }
      if(mode==='hold')window.late=respond
      else if(mode==='error')emit({type:'error',error:'合成断流'})
      else respond()
      return Promise.resolve()
    }
  },{replay,polish,compact})
}

export async function verifyWordAuthor({page,frame,editor,target,home,replay,selectText,out}){
  const strict=frame.locator('.zx-proof input')
  const track=frame.locator('.ai-track-btn')
  if(await track.getAttribute('aria-pressed')==='true')await track.click()
  await observe(editor,replay)
  const audit=()=>editor.evaluate(()=>window.audit)
  const mode=value=>editor.evaluate((_,value)=>{window.testMode=value},value)
  const card=frame.locator('.zx-evidence')
  const adopt=card.getByRole('button',{name:'采用'})
  const toolbar=frame.locator('.zx-ask-group')
  const choose=async()=>{
    await selectText(editor,sentence,true)
    await toolbar.waitFor()
  }
  const request=async(action,keyboard=false)=>{
    await choose()
    if(keyboard)await page.keyboard.press('Control+Alt+j')
    else await toolbar.getByRole('button',{name:action,exact:true}).click()
    await card.waitFor()
    await card.getByText('停止',{exact:true}).waitFor({state:'hidden',timeout:100000})
    if(!await adopt.count())console.log('Suggestion status',await card.locator('strong').innerText())
  }
  await target.click()
  await page.keyboard.press('Home')
  await page.keyboard.press('Shift+End')
  await page.keyboard.insertText(paragraph)
  await editor.getByText(paragraph,{exact:false}).first().waitFor()
  const original=await editor.innerText()
  assert.equal((await audit()).length,0)
  await strict.check()
  await request('润色',true)
  await adopt.waitFor()
  assert.equal(await editor.innerText(),original)
  assert.deepEqual((await audit()).at(-1),{one:true,history:false,tools:0,rules:false,outside:false})
  await page.keyboard.press('F6')
  assert.ok(await card.evaluate(el=>document.activeElement===el))
  await page.keyboard.press('Escape')
  await card.waitFor({state:'hidden'})
  assert.equal(await editor.innerText(),original)
  await strict.uncheck()
  console.log('PASS keyboard polish without attachments, strict input, F6, Esc, original unchanged')
  if(replay){
    await mode('quantity')
    await request('压缩')
    await card.getByText(/数字、专名/).waitFor()
    assert.equal(await adopt.count(),0)
    await mode('error')
    await card.getByRole('button',{name:'重试'}).click()
    await card.getByText(/失败/).waitFor()
    await mode('normal')
    await card.getByRole('button',{name:'重试'}).click()
    await adopt.waitFor()
    await page.keyboard.press('Escape')
    await mode('hold')
    await choose()
    await toolbar.getByText('润色').click()
    await frame.locator('html').evaluate(async()=>{
      for(let i=0;i<100&&!window.late;i++)await new Promise(r=>setTimeout(r,20))
    })
    await card.getByText('停止').click()
    await editor.evaluate(()=>{window.late();window.late=undefined})
    assert.equal(await card.count(),0)
    assert.equal(await editor.innerText(),original)
    await mode('normal')
    console.log('PASS changed count blocked, stream failure, retry and late reply after stop')
  }
  await frame.locator('.ai-panel-collapse').click()
  await frame.locator('.ai-dock.collapsed').waitFor({state:'attached'})
  await request('压缩')
  await adopt.waitFor()
  const result=(await card.locator('p').last().innerText()).replace(/^建议\s*/,'')
  assert.ok(result.length<sentence.length&&result.includes('5'))
  assert.deepEqual((await audit()).at(-1),{one:true,history:false,tools:0,rules:true,outside:false})
  const count=(await audit()).length
  const cdp=await page.context().newCDPSession(page)
  try{
    for(const [width,theme] of [[880,'dark'],[1440,'light']]){
      await cdp.send('Emulation.setDeviceMetricsOverride',{width,height:830,deviceScaleFactor:1,mobile:false})
      await frame.locator('html').evaluate((el,t)=>el.dataset.theme=t,theme)
      await card.screenshot({path:join(out,'author-'+theme+'.png')})
      assert.ok(await card.evaluate(el=>el.scrollWidth<=el.clientWidth))
    }
  }finally{await cdp.send('Emulation.clearDeviceMetricsOverride');await cdp.detach()}
  await editor.click()
  await adopt.click()
  const expected=original.replace(paragraph,sentence+'人工保留句。'+result+'请按时反馈。')
  await editor.getByText(result,{exact:false}).first().waitFor()
  assert.equal(await editor.innerText(),expected)
  assert.equal((await audit()).length,count)
  await page.keyboard.press('Control+z')
  await editor.getByText(paragraph,{exact:false}).first().waitFor()
  assert.equal(await editor.innerText(),original)
  console.log('PASS collapsed compression on second duplicate, cursor moved, one adoption, one undo')
  await frame.locator('.ai-rail').click()
  await track.click()
  assert.equal(await track.getAttribute('aria-pressed'),'true')
  await request('润色')
  await card.getByText(/保留修订/).waitFor()
  const pending=(await audit()).length
  await adopt.click()
  const inserted=editor.locator('.doc-ins[data-ins-author="智询"]')
  await inserted.first().waitFor()
  assert.equal((await audit()).length,pending)
  await page.keyboard.press('Control+z')
  await inserted.first().waitFor({state:'detached'})
  assert.equal(await editor.innerText(),original)
  await page.keyboard.press('Control+y')
  await inserted.first().waitFor()
  const saved=join(out,'author-'+randomUUID()+'.docx')
  const click=fileAction(page)
  await Promise.all([click('另存为'),nativePicker(saved)])
  await page.getByText('未保存',{exact:true}).waitFor({state:'hidden'})
  const sha=await digest(saved)
  await click('新建')
  await frame.locator('.zx-minutes').waitFor({state:'detached'})
  await goHome(page)
  await home.getByRole('button',{name:'最近文件',exact:true}).click()
  await home.locator('.zx-file').filter({hasText:basename(saved)}).click()
  await inserted.first().waitFor()
  assert.equal(await digest(saved),sha)
  console.log('PASS tracked suggestion under AI author, undo, redo, save and reopen',basename(saved),sha)
}

async function replayEvidence(editor){
  await editor.evaluate(()=>{
    const listeners=new Set()
    window.desktop.onAiStream=fn=>{listeners.add(fn);return ()=>listeners.delete(fn)}
    window.desktop.aiStream=async({requestId,tools,system,messages})=>{
      const {原句,材料}=JSON.parse(messages[0].text)
      const send=chunk=>listeners.forEach(fn=>fn({...chunk,requestId}))
      window.audit??=[]
      window.audit.push({one:messages.length===1,tools:tools.length,rules:system.includes('汇报材料仅能证明汇报内容')})
      let answer={text:原句}
      if(材料){
        const application=材料.find(m=>m.用途==='申请')
        const records=材料.filter(m=>m.用途==='会议记录')
        answer={status:records.length>1?'conflict':原句.includes('按申请范围')?'difference':'consistent',proposal:application.片段[2].id,
          decision:records[0].片段.find(p=>p.text.startsWith('主持人总结')).id}
      }
      send({type:'delta',text:JSON.stringify(answer)})
      send({type:'done',stopReason:'stop'})
    }
  })
}

async function dropFiles(editor,files){
  await editor.evaluate((el,items)=>{
    const dataTransfer=new DataTransfer()
    for(const {name,bytes} of items)dataTransfer.items.add(new File([Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))],name))
    el.dispatchEvent(new DragEvent('drop',{dataTransfer,bubbles:true,cancelable:true}))
  },files)
}

export async function verifyWordManuscript({page,source,files,out,selectText,replay}){
  await Promise.all([page.getByRole('button',{name:'打开本地文件'}).click(),nativePicker(source)])
  const frame=page.frameLocator('iframe.zx-office-frame:visible')
  const editor=frame.locator('.ProseMirror').first()
  const before='会议听取了项目组汇报。'
  const sentence='会议同意按申请范围上线。'
  const corrected='会议仅同意在测试环境对 2 个系统开展验证，未批准接入生产环境。'
  await editor.getByText('星桥组件验证事项讨论稿').first().waitFor()
  const track=frame.locator('.ai-track-btn')
  if(await track.getAttribute('aria-pressed')==='true')await track.click()
  const original=await editor.innerText()
  assert.equal(original.split(sentence).length,3)
  const expected=original.replace(before+sentence,before+corrected)
  assert.notEqual(expected,original)
  if(replay){
    await replayEvidence(editor)
    // The home harness has no session host. Browser drops have no persistent tickets.
    await editor.evaluate(()=>{
      const api=window.desktop,history=api.zxHistory
      api.zxHistory=req=>req.op==='sources-bind'&&!req.workspace&&!req.ids.length?Promise.resolve(true):history(req)
    })
  }
  await dropFiles(editor,await Promise.all(files.map(async path=>({name:basename(path),bytes:(await readFile(path)).toString('base64')}))))
  await frame.locator('.ai-attachment-card').nth(1).waitFor()
  const card=frame.locator('.zx-evidence')
  for(const text of [before+sentence,sentence]){
    await selectText(editor,text,true)
    await frame.locator('.zx-ask-group').getByText('核对依据').click()
    await card.waitFor()
    await card.getByText('停止',{exact:true}).waitFor({state:'hidden',timeout:100000})
    assert.equal(await editor.innerText(),original)
    console.log('Manuscript status',await card.locator('strong').innerText())
    if(text!==sentence){
      assert.equal(await card.getByText('采用').count(),0)
      await card.getByRole('button',{name:/忽略|关闭/}).click()
    }
  }
  await card.getByText('采用').click()
  assert.equal(await editor.innerText(),expected)
  await page.keyboard.press('Control+z')
  assert.equal(await editor.innerText(),original)
  await page.keyboard.press('Control+y')
  assert.equal(await editor.innerText(),expected)
  const saved=join(out,'manuscript-'+randomUUID()+'.docx')
  await Promise.all([fileAction(page)('另存为'),nativePicker(saved)])
  await page.getByText('未保存',{exact:true}).waitFor({state:'hidden'})
  const sha=await digest(saved)
  await goHome(page)
  await Promise.all([page.getByRole('button',{name:'打开本地文件'}).click(),nativePicker(saved)])
  await editor.getByText(corrected,{exact:false}).first().waitFor()
  assert.equal(await editor.innerText(),expected)
  assert.equal(await digest(saved),sha)
  console.log('PASS manuscript, mixed styles protected, second occurrence only, undo, redo, reopen',basename(saved),sha)
}

export async function verifyWordBoundaries({page,frame,editor,selectText,out,files,replay}){
  await editor.click()
  assert.equal(await frame.locator('.zx-minutes').count(),0)
  const track=frame.locator('.ai-track-btn')
  if(await track.getAttribute('aria-pressed')==='true')await track.click()
  const original='暂不同意甲组于周五上线 3 个系统'
  const accurate='会议仅同意在测试环境对 2 个系统开展验证，未批准接入生产环境。'
  const incorrect='会议同意按申请范围上线。'
  const draft=original+'。'+accurate+incorrect
  await observe(editor,replay)
  await page.keyboard.insertText(draft)
  await editor.getByText(draft,{exact:false}).first().waitFor()
  const before=await editor.innerText()
  const audit=()=>editor.evaluate(()=>window.audit)
  const composer=frame.locator('.ai-dock textarea:visible').first()
  await composer.fill('请局部润色这段话。')
  await composer.press('Enter')
  await frame.getByText('请先选中要修改的文字。',{exact:true}).first().waitFor()
  assert.equal((await audit()).length,0)
  await composer.fill('')
  console.log('PASS local request with no selection kept out of model')
  if(replay)await replayEvidence(editor)
  const card=frame.locator('.zx-evidence')
  const adopt=card.getByRole('button',{name:'采用'})
  const ask=async(text,action)=>{
    await selectText(editor,text)
    await frame.locator('.zx-ask-group').getByRole('button',{name:action,exact:true}).click()
    await card.waitFor()
    await card.getByText('停止',{exact:true}).waitFor({state:'hidden',timeout:100000})
    const status=await card.locator('strong').innerText()
    console.log(action,status)
    assert.doesNotMatch(status,/失败|未收到|中断/)
    assert.equal(await editor.innerText(),before)
    const row=(await audit()).at(-1)
    assert.ok(row.one&&!row.rules&&!row.tools)
  }
  for(const action of ['润色','压缩']){
    await ask(original,action)
    if(await adopt.count()){
      const candidate=await card.locator('p').last().innerText()
      for(const token of ['暂不','同意','甲组','周五','3','系统'])assert.ok(candidate.includes(token))
    }
    await card.getByText('忽略').click()
  }
  console.log('PASS no-material language actions, actor, date, quantity, negative and no write')
  const bytes=await Promise.all(files.map(path=>readFile(path)))
  const long=Buffer.from(bytes[1].toString().replace('主持人总结','会议开场。'.repeat(10000)+'\n主持人总结'))
  const data=[bytes[0],long,bytes[2]].map((b,i)=>({name:basename(files[i]),bytes:b.toString('base64')}))
  const chips=frame.locator('.ai-attachment-card')
  const drop=async order=>{
    await dropFiles(editor,order.map(i=>data[i]))
    await chips.nth(new Set(order).size-1).waitFor()
    assert.equal(await chips.count(),new Set(order).size)
  }
  const remove=async()=>{
    for(let n=await chips.count();n>0;n--){
      await chips.last().locator('button').click()
      await chips.nth(n-1).waitFor({state:'detached'})
    }
  }
  for(const order of [[0,1,2,0],[0,2,1]]){
    await drop(order)
    await ask(incorrect,'核对依据')
    assert.equal(await adopt.count(),0)
    assert.equal(await card.locator('summary').count(),2)
    for(const source of await card.locator('summary').all())await source.click()
    const quotes=await card.locator('mark:visible').allTextContents()
    for(const n of ['2 个系统','3 个系统'])assert.ok(quotes.some(q=>q.includes(n)&&q.includes('星桥')))
    assert.ok((await card.innerText()).includes('第 5 行'))
    if(order.length===4)await card.screenshot({path:join(out,'author-conflict.png')})
    await card.getByText('忽略').click()
    await remove()
  }
  console.log('PASS 50000-character filler, both record orders, deduplication, two original sources, no adoption')
  await drop([0,1])
  await ask(accurate,'核对依据')
  assert.equal(await adopt.count(),0)
  assert.match(await card.innerText(),/未发现差异/)
  assert.equal(await card.locator('summary').count(),2)
  await card.getByText('忽略').click()
  assert.equal(await editor.innerText(),before)
  console.log('PASS correct source-supported decision left unchanged')
}
