import assert from 'node:assert/strict'
import {join} from 'node:path'

// The original IPC remains connected. Observe only booleans for this synthetic document.
export async function verifyLiveSelection({page,frame,editor,composer,busy}){
  const box=frame.locator('.zx-proof').getByRole('checkbox')
  await editor.evaluate(el=>{
    el.focus()
    const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
    let node
    while(node=w.nextNode()){
      const at=node.data.indexOf('上海')
      if(at<0)continue
      window.getSelection().setBaseAndExtent(node,at,node,at+2)
      break
    }
    const original=window.desktop.aiStream
    window.zxSelectionChecks=[]
    window.desktop.aiStream=request=>{
      const body=JSON.stringify(request.messages)
      window.zxSelectionChecks.push(!!request.zxSelectionOnly&&body.includes('上海')&&!/交付验收细则|付款|KW-001/.test(body))
      return original(request)
    }
    window.restoreStream=()=>{window.desktop.aiStream=original}
  })
  await page.waitForTimeout(350)
  await box.check()
  try{
    await composer.fill('请调用 replace_selection 将所选文字替换为南京，只写入这两个字。')
    await composer.press('Enter')
    await busy.waitFor({state:'attached'})
    await busy.waitFor({state:'detached',timeout:110000})
    const checks=await editor.evaluate(()=>window.zxSelectionChecks)
    assert.ok(checks.length&&checks.every(Boolean),'Selected scope contained incorrect context')
    assert.match(await editor.innerText(),/交付地点：南京/)
    console.log('PASS live scoped replacement after long turn with isolated request')
  }finally{
    await editor.evaluate(()=>window.restoreStream())
    if(await box.isEnabled())await box.uncheck()
  }
}

export async function verifyProof({page,frame,editor,composer,out}){
  const panel=frame.locator('.zx-proof')
  await panel.waitFor()
  await editor.evaluate(()=>{
    const listeners=new Set()
    window.sent=[]
    Object.assign(window.desktop,{
      onAiStream(fn){listeners.add(fn);return ()=>listeners.delete(fn)},
      async aiStream(request){
        window.sent.push(request)
        const emit=event=>listeners.forEach(fn=>fn({...event,requestId:request.requestId}))
        if(request.messages.some(m=>m.role==='tool')||!request.tools.length)emit({type:'delta',text:'完成修改'})
        else{
          const call=(name,input)=>emit({type:'tool-call',toolCall:{id:crypto.randomUUID(),name,input}})
          if(request.zxSelectionOnly){
            call('replace_blocks',{startBlockIndex:0,endBlockIndex:0,html:'<p>越界</p>'})
            call('replace_selection',{html:'南京'})
          }else call('insert_content',{afterBlockIndex:0,html:'<div style="display:flex"><p>排版验收</p><p>检查并排内容</p></div>'})
        }
        emit({type:'done'})
      },
      async aiChat({user}){
        if(!user.startsWith('['))return {ok:true,content:'款项结清\n支付'}
        const rows=JSON.parse(user)
        const items=['南京','付款'].map(quote=>({p:rows.find(r=>r.text.includes(quote)).p,quote,occurrence:0,message:'请复核',suggestions:['杭州']}))
        return {ok:true,content:JSON.stringify(items)}
      }
    })
  })
  const select=async phrase=>{
    await editor.evaluate((el,text)=>{
      el.focus()
      const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
      let n
      while(n=w.nextNode()){
        const i=n.data.indexOf(text)
        if(i<0)continue
        window.getSelection().setBaseAndExtent(n,i,n,i+text.length)
        return
      }
      throw Error('未找到'+text)
    },phrase)
    await page.waitForTimeout(250)
  }
  await select('上海')
  await panel.getByRole('checkbox').check()
  await composer.fill('替换为南京')
  await composer.press('Enter')
  await page.waitForTimeout(1300)
  const calls=await editor.evaluate(()=>window.sent)
  assert.ok(calls.length&&calls.every(c=>c.zxSelectionOnly))
  assert.match(JSON.stringify(calls),/上海/)
  assert.doesNotMatch(JSON.stringify(calls),/付款|交付地点/)
  assert.deepEqual(calls[0].tools.map(t=>t.name),['replace_selection'])
  assert.doesNotMatch(await editor.innerText(),/越界/)
  if(!/南京/.test(await editor.innerText()))console.log('tool result',calls.at(-1).messages.slice(-2),await frame.locator('.ai-chat').innerText())
  assert.match(await editor.innerText(),/南京/)
  console.log('PASS selection isolation, forbidden tool, inline replacement')
  await panel.getByRole('checkbox').uncheck()
  await panel.getByText('校对全文').click()
  await panel.locator('article').nth(1).waitFor()
  assert.ok(await editor.evaluate(()=>CSS.highlights.get('docs-grammar')?.size>0))
  await panel.screenshot({path:join(out,'proof.png')})
  await panel.locator('article').filter({hasText:'付款'}).getByText('忽略').click()
  await panel.getByText('南京').click()
  await panel.getByText('杭州').click()
  assert.match(await editor.innerText(),/杭州/)
  assert.equal(await panel.locator('article').count(),0)
  console.log('PASS proofreading highlights, ignore, locate and accept')
  await select('付款')
  const point=await editor.evaluate(el=>{
    const r=window.getSelection().getRangeAt(0).getBoundingClientRect()
    const box=el.getBoundingClientRect()
    return {x:r.left+r.width/2-box.left,y:r.top+r.height/2-box.top}
  })
  await editor.click({position:point,button:'right'})
  await frame.locator('.ctx-menu').getByText(/同义词|近义词/).first().click({timeout:3000})
  await frame.locator('.zx-synonyms').getByText('支付').click()
  assert.match(await editor.innerText(),/支付/)
  console.log('PASS right-click synonym replacement')
  await composer.fill('插入两列内容')
  await composer.press('Enter')
  await panel.getByText(/排版提示/).waitFor({timeout:5000})
  assert.ok(await editor.evaluate(()=>window.sent.some(r=>JSON.stringify(r.messages).includes('Layout check'))))
  console.log('PASS layout feedback in the UI and model follow-up')
}
