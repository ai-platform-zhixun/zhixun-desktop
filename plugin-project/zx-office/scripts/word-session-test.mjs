/** Isolated synthetic Word document and host Session acceptance. */
import assert from 'node:assert/strict'
import { join } from 'node:path'

export async function verifyWordSessions({page,frame,editor,click,recent,live,out,fixture,memoryCode}){
  const bar=frame.locator('.zx-word-sessions')
  const history=bar.getByLabel('本文历史')
  const prompt=frame.locator('.ai-dock textarea:visible').first()
  const waitReady=async()=>{
    await bar.waitFor()
    await bar.locator('select[aria-label="本文历史"]:enabled,[role=alert]').first().waitFor()
    const error=await bar.locator('[role=alert]').textContent({timeout:220}).catch(()=>null)
    if(error)throw Error(error)
  }
  const submit=async (text,expect=/收到/)=>{
    await prompt.fill(text)
    await prompt.press('Enter')
    try{
      await bar.getByText('完整会话').or(bar.getByRole('alert')).first().waitFor({timeout:40000})
      await frame.locator('html[data-zx-writing]').waitFor({state:'detached',timeout:120000})
      if(await bar.getByRole('alert').count())throw Error(await bar.innerText())
      await frame.locator('.ai-msg-assistant').last().waitFor()
      assert.match(await frame.locator('.ai-msg-assistant').last().innerText(),expect)
    }catch(err){console.log('Word session state',await bar.innerText());throw err}
  }
  await waitReady()
  if(fixture)assert.equal(await bar.getByLabel('选择工作区').inputValue(),'a')
  const cdp=await page.context().newCDPSession(page)
  try{
    for(const [width,theme] of [[1024,'dark'],[1440,'light']]){
      await cdp.send('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:1,mobile:false})
      await frame.locator('html').evaluate((el,t)=>{el.dataset.theme=t},theme)
      await page.emulateMedia({colorScheme:theme})
      await bar.screenshot({path:join(out,'0110-session-'+theme+'.png'),timeout:5000})
      assert.ok(await bar.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    }
  }finally{await cdp.send('Emulation.clearDeviceMetricsOverride');await cdp.detach()}
  assert.equal(await history.inputValue(),'')
  await bar.getByText('新对话',{exact:true}).click()
  await waitReady()
  assert.equal(await history.inputValue(),'')
  console.log('PASS no conversation created on open or new, 1024 dark and 1440 light')
  if(!live)return
  if(memoryCode){
    await submit('请仅回答个人偏好中记录的我的个人写作代号。没有记录请回答未知。不要修改文件。',new RegExp(memoryCode))
    await bar.getByText('新对话',{exact:true}).click()
    await waitReady()
    console.log('PASS real model recalled the random personal preference in Word')
  }
  if(fixture){
    await history.selectOption('old')
    await frame.getByText('只读旧记录',{exact:true}).waitFor({timeout:2500}).catch(async()=>{
      console.log('Legacy status',await bar.innerText(),await frame.locator('.ai-msg-historic').allInnerTexts())
      throw Error('旧记录未显示')
    })
    await bar.getByText('新对话',{exact:true}).click()
    await waitReady()
    assert.equal(await frame.getByText('只读旧记录',{exact:true}).count(),0)
    console.log('PASS old transcript displayed separately')
  }
  const one='第一项复核。请只回答“收到”，不要修改文件。'
  const two='第二项汇报。请只回答“收到”，不要修改文件。'
  await submit(one)
  const id=await history.inputValue()
  assert.ok(id)
  await history.selectOption('continue')
  const note=bar.getByLabel('任务摘要',{exact:true})
  await note.waitFor()
  assert.ok((await note.inputValue()).includes(one))
  for(const theme of ['dark','light']){
    await frame.locator('html').evaluate((el,t)=>{el.dataset.theme=t},theme)
    await page.emulateMedia({colorScheme:theme})
    await page.screenshot({path:join(out,'0110-word-'+theme+'.png')})
    await bar.screenshot({path:join(out,'0110-continuation-'+theme+'.png')})
    assert.ok(await bar.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  }
  await note.fill('付款期限按 45 天复核。')
  await bar.getByRole('button',{name:'带入新对话'}).click()
  await waitReady()
  assert.equal(await history.inputValue(),'')
  await bar.getByText('下次提问将附上已确认的摘要',{exact:false}).first().waitFor()
  const continuation=memoryCode?'根据已确认的任务摘要，付款期限为几天？只回复数字，不要修改文件。':'请继续核对。只回答“收到”，不要修改文件。'
  await submit(continuation,memoryCode?/45/:/收到/)
  const branch=await history.inputValue()
  assert.ok(branch&&branch!==id)
  await history.selectOption('note')
  await note.waitFor()
  assert.match(await note.inputValue(),/付款期限按 45 天复核/)
  await bar.getByRole('button',{name:'取消'}).click()
  console.log('PASS reviewed continuation, new host conversation, original retained')
  await bar.getByText('新对话',{exact:true}).click()
  await waitReady()
  await submit(two)
  const second=await history.inputValue()
  assert.notEqual(id,second)
  await click('新建')
  await editor.getByText(/30 天内付款/).first().waitFor({state:'detached'})
  await click('文档首页')
  await recent.click()
  await editor.getByText(/30 天内付款/).first().waitFor()
  await waitReady()
  assert.equal(await history.inputValue(),'?')
  await page.screenshot({path:join(out,'0110-choose-session.png')})
  await history.selectOption(id)
  await frame.locator('.ai-msg-historic').filter({hasText:one}).first().waitFor()
  assert.equal(await frame.locator('.ai-msg-historic').filter({hasText:two}).count(),0)
  await history.selectOption(second)
  await frame.locator('.ai-msg-historic').filter({hasText:two}).first().waitFor()
  assert.equal(await frame.locator('.ai-msg-historic').filter({hasText:one}).count(),0)
  assert.equal(await frame.locator('.ai-msg-historic').filter({hasText:'付款期限按 45 天复核'}).count(),0)
  console.log('PASS distinct host conversations, explicit choice on reopen, no mixed history')
  await bar.getByText('完整会话').click()
  await page.locator('iframe.zx-office-frame').first().waitFor({state:'hidden'}).catch(async()=>{throw Error('无法返回主聊 '+await bar.innerText())})
  await page.getByText(two,{exact:false}).first().waitFor()
  console.log('PASS selected Word conversation visible in main chat')
  if(fixture){
    await page.locator('.zx-word-open').click()
    await frame.locator('.ai-msg-historic').filter({hasText:'请保留环比口径。'}).first().waitFor({state:'attached'})
    assert.equal(await history.inputValue(),fixture.source)
    console.log('PASS delivered DOCX opens a copy with the original host conversation')
    await page.locator('iframe.zx-office-frame').evaluate(el=>el.style.removeProperty('display'))
    await prompt.evaluate(()=>{
      const listeners=new Set()
      Object.assign(window.desktop,{
        onAiStream(fn){listeners.add(fn);return ()=>listeners.delete(fn)},
        async aiStream({requestId,messages}){
          const emit=chunk=>listeners.forEach(fn=>fn({requestId,...chunk}))
          if(messages.at(-1).role==='tool')emit({type:'delta',text:'收到，已调整付款期限和交付地点。'})
          else emit({type:'tool-call',toolCall:{name:'apply_ops',id:crypto.randomUUID(),input:{ops:[
            {op:'findReplace',find:'30 天',replace:'45 天',matchCase:true,target:{blockIndexes:[0]}},
            {op:'findReplace',find:'上海',replace:'苏州',matchCase:true,target:{blockIndexes:[1]}}
          ]}}})
          emit({type:'done'})
        }
      })
    })
    await prompt.fill('将付款期限改成 45 天，交付地点改为苏州。')
    await prompt.press('Enter')
    await editor.getByText(/苏州/).first().waitFor({timeout:8000}).catch(async()=>{
      console.log('Edit status',await bar.innerText(),await frame.locator('.ai-msg-assistant').allInnerTexts())
      throw Error('两段修改没有应用')
    })
    await frame.locator('html[data-zx-writing]').waitFor({state:'detached'})
    assert.match(await editor.innerText(),/45 天/)
    await page.getByText('未保存',{exact:true}).waitFor()
    await click('保存')
    await page.getByText('未保存',{exact:true}).waitFor({state:'hidden'})
    await fixture.saved()
    await click('新建')
    await editor.getByText(/苏州/).first().waitFor({state:'detached'})
    await click('文档首页')
    await page.locator('.zx-docs button').filter({hasText:'工作副本'}).first().click()
    await editor.getByText(/苏州/).first().waitFor()
    await waitReady()
    assert.equal(await history.inputValue(),fixture.source)
    await frame.locator('.ai-msg-historic').filter({hasText:'已保存。'}).first().waitFor()
    await page.locator('.zx-word-open').click()
    await page.getByText('打开交付版',{exact:true}).click()
    await editor.getByText(/30 天/).first().waitFor()
    assert.doesNotMatch(await editor.innerText(),/苏州/)
    console.log('PASS two paragraphs changed and saved, working copy reopened, original delivery intact')

  }
}

export function mockWordHost(){
  window.fetch=async(_,options)=>{
    const input=JSON.parse(options.body)
    if(input.doc)window.zxDoc=input.doc
    if(!input.op)return Response.json({url:window.zxTestUrl})
    const {body,status}=await window.zxWordRequest(input)
    return Response.json(body,{status})
  }
  window.zxMock={
    get:key=>({list:{getSnapshot:()=>key==='sessions'
      ?{byId:{project:{id:'project',retainedBy:{mainView:1}}}}
      :{items:[{workspaceId:'b',title:'财务部',sessionIds:['project']},
        {workspaceId:'a',title:'默认',sessionIds:[window.zxSource]}],archivedSessionIds:[]},subscribe:()=>()=>{}}}),
    uiWorkspace:{async openSession(id){
      document.querySelector('iframe').style.display='none'
      const p=document.createElement('p')
      const rows=(await window.zxWordRequest({op:'list',doc:window.zxDoc,workspace:'a'})).body.value
      p.innerText=rows.find(row=>row.id===id).title
      document.body.appendChild(p)
    }}
  }
}
