import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/** Replay only the model IPC. All edits, decisions and DOCX saves go through the native editor. */
export async function verifyRecovery({app, page, frame, editor, composer, click, recent, out}) {
  const html = frame.locator('html')
  const capture = async (locator,name) => {
    await locator.evaluate(el => el.scrollIntoView({block:'nearest'}))
    await app.evaluate(async ({BrowserWindow})=>{
      const win = BrowserWindow.getAllWindows()[0]
      const [w,h] = win.getContentSize()
      win.setContentSize(w+1,h)
      await win.webContents.capturePage()
      win.setContentSize(w,h)
    })
    await page.waitForTimeout(800)
    const box = await locator.boundingBox()
    if (name.startsWith('partial')) {
      box.y = Math.max(0,box.y - 50)
      box.height += 100
    }
    const clip = Object.fromEntries(Object.entries(box).map(([k,v]) => [k,Math.round(v)]))
    const png = await app.evaluate(async ({BrowserWindow},rect) =>
      (await BrowserWindow.getAllWindows()[0].webContents.capturePage(rect)).toPNG().toString('base64'),clip)
    await writeFile(join(out,name+'.png'),Buffer.from(png,'base64'))
  }
  const running = frame.locator('html[data-zx-writing]')
  const panel = frame.locator('.ai-dock')
  const partial = frame.locator('.ai-partial-card')
  await html.evaluate(() => {
    const listeners = new Set()
    const mock = window.writerTest = {
      attempts: 0, cancelled: 0, requestId: '', mode: '',
      send(chunk, requestId = mock.requestId) {
        for (const listener of listeners) listener({requestId, ...chunk})
      },
    }
    Object.assign(window.desktop, {
      onAiStream(listener) {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      async aiStreamCancel() { mock.cancelled++ },
      async aiStream({requestId, messages, tools, system}) {
        mock.requestId = requestId
        const send = chunk => mock.send(chunk, requestId)
        if (tools.length) {
          if (mock.mode==='location' || mock.mode==='bad-index'){
            if(mock.attempts)send({type:'delta',text:'已续写。'})
            else{
              mock.locations++
              const position=mock.locations===1||mock.mode==='bad-index'?{afterBlockIndex:9999}:{appendToEnd:true}
              send({type:'tool-call',toolCall:{id:crypto.randomUUID(),name:'write_document',input:{plan:'继续在文末写',...position}}})
            }
          } else if (messages.at(-1).role === 'tool') {
            send({type:'delta', text:'已续写。'})
          } else {
            const target = mock.mode === 'whole' ? {replaceDocument:true} : {afterBlockIndex:mock.mode === 'pending' ? 4 : 2}
            send({type:'tool-call', toolCall:{id:crypto.randomUUID(), name:'write_document', input:{plan:'起草测试', ...target}}})
          }
          send({type:'done'})
          return
        }
        mock.attempts++
        mock.cleanWriter=!system.includes('The html tool input')&&system.includes('Write the new prose directly')
        mock.formatHint=JSON.stringify(messages).includes('Return only completed HTML blocks')
        if (mock.mode === 'invalid' || (mock.mode === 'retry' && mock.attempts === 1)) {
          send({type:'delta', text:'<tool ca'})
          send({type:'delta', text:'ll><p>异常指令</p></tool call>'})
          send({type:'done'})
          return
        }
        if(mock.mode==='location'){
          const lines=Array.from(document.querySelector('.ProseMirror').children,node=>node.textContent.trim()).filter(Boolean)
          mock.echoed=lines.length
          for(const line of lines)send({type:'delta',text:'<p>'+line+'</p>'})
        }
        send({type:'delta', text:'<p>' + mock.mode + '草稿</p>'})
        if (mock.mode === 'retry'||mock.mode==='location') send({type:'done'})
        if (mock.mode === 'discard' || mock.mode === 'pending') {
          send({type:'delta', text:'<p>坏尾部<tool_call>异常指令</tool_call></p>'})
          send({type:'error',errorCode:'network'})
        }
      }
    })
  })
  const send = async mode => {
    await html.evaluate((_,mode) => Object.assign(window.writerTest, {mode, attempts:0, locations:0}) && true, mode)
    const count = await frame.locator('.ai-msg-user').count()
    await composer.fill(mode==='location'?'请在文末续写一段':'文档验收 ' + mode)
    await composer.press('Enter')
    await frame.locator('.ai-msg-user').nth(count).waitFor()
  }
  const done = async () => {
    await running.waitFor({state:'detached'})
    assert.doesNotMatch(await editor.innerText(), /异常指令|<tool|坏尾部/)
  }
  const type = async (key, text) => {
    await editor.focus()
    await page.keyboard.press(key)
    await page.keyboard.type(text)
  }
  const attempts = () => html.evaluate(() => window.writerTest.attempts)
  const last = frame.locator('.ai-msg-assistant').last()
  const initial = await editor.innerText()
  await send('bad-index')
  await done()
  assert.equal(await html.evaluate(()=>window.writerTest.locations),2)
  assert.equal(await attempts(),0)
  assert.match(await last.innerText(),/确认插入位置/)
  assert.equal(await editor.innerText(),initial)
  await send('invalid')
  await done()
  assert.equal(await attempts(),2)
  assert.ok(await html.evaluate(()=>window.writerTest.cleanWriter&&window.writerTest.formatHint))
  assert.equal(await editor.innerText(),initial)
  assert.match(await last.innerText(), /异常格式/)
  await panel.getByRole('button',{name:'重新生成',exact:true}).waitFor()
  await send('discard')
  await partial.waitFor()
  await partial.getByText('放弃',{exact:true}).click()
  await done()
  assert.equal(await editor.innerText(),initial)
  assert.match(await last.innerText(), /已放弃/)
  console.log('PASS invalid stream capped, partial discard')
  await send('conflict')
  await editor.getByText('conflict草稿',{exact:true}).first().waitFor()
  await type('Control+End','-MINE')
  await done()
  assert.match(await last.innerText(),/已停写/)
  assert.equal(await html.evaluate(()=>window.writerTest.cancelled),1)
  await html.evaluate(() => {
    window.writerTest.send({type:'delta', text:'<p>迟到</p>'})
    window.writerTest.send({type:'done'})
  })
  assert.match(await editor.innerText(),/conflict草稿-MINE/)
  assert.doesNotMatch(await editor.innerText(),/迟到/)
  assert.equal(await panel.getByText('回滚',{exact:true}).count(),0)
  await capture(last,'conflict-message')
  console.log('PASS conflict, late callbacks ignored')
  await app.evaluate(({BrowserWindow}) => BrowserWindow.getAllWindows()[0].setContentSize(1040,800))
  await page.emulateMedia({colorScheme:'dark'})
  await html.evaluate(el=>el.dataset.theme='dark')
  await capture(last,'conflict-dark')
  await send('format')
  await editor.getByText('format草稿',{exact:true}).first().waitFor()
  await editor.getByText('format草稿',{exact:true}).first().click()
  await page.keyboard.press('End')
  await page.keyboard.press('Shift+ArrowLeft')
  const selected = await editor.evaluate(el=>el.ownerDocument.getSelection().toString())
  assert.equal(selected,'稿')
  const markup = await editor.innerHTML()
  await frame.locator('button:visible').filter({hasText:/^B$/}).first().click()
  await page.waitForTimeout(350)
  assert.notEqual(markup,await editor.innerHTML())
  await done()
  assert.match(await last.innerText(),/已停写/)
  assert.match(await editor.innerText(),/format草稿/)
  console.log('PASS format-only edit')
  await send('pending')
  await partial.waitFor()
  await editor.getByText('pending草稿',{exact:true}).first().waitFor()
  await type('Control+End','-KEEP')
  await done()
  assert.equal(await partial.count(),0)
  assert.match(await editor.innerText(),/pending草稿-KEEP/)
  await send('whole')
  await editor.getByText('whole草稿',{exact:true}).first().waitFor()
  await type('Control+End','-WHOLE')
  await done()
  assert.match(await last.innerText(),/整篇改写/)
  assert.match(await editor.innerText(),/-KEEP-WHOLE/)
  assert.doesNotMatch(await editor.innerText(),/whole草稿/)
  console.log('PASS edit during pending choice and whole rewrite')
  await send('adopt')
  await editor.getByText('adopt草稿',{exact:true}).first().waitFor()
  await panel.getByRole('button',{name:'停止',exact:true}).click()
  await partial.waitFor()
  assert.ok(await partial.evaluate(el=>el.scrollWidth <= el.clientWidth))
  assert.equal(await running.count(),1)
  await capture(partial,'partial-message')
  await partial.getByText('采用',{exact:true}).click()
  await done()
  assert.match(await last.innerText(),/已采用/)
  assert.equal((await editor.innerText()).split('adopt草稿').length,2)
  await page.emulateMedia({colorScheme:'light'})
  await html.evaluate(el=>el.dataset.theme='light')
  await send('retry')
  await done()
  assert.equal(await attempts(),2)
  assert.equal((await editor.innerText()).split('retry草稿').length,2)
  const beforeAppend=await editor.innerText()
  await send('location')
  await done()
  assert.equal(await html.evaluate(()=>window.writerTest.locations),2)
  assert.equal(await attempts(),1)
  assert.ok(await html.evaluate(()=>window.writerTest.echoed>=3))
  assert.equal((await editor.innerText()).replace(/\s+/g,''),beforeAppend.replace(/\s+/g,'')+'location草稿')
  console.log('PASS invalid position bounded, corrected end append writes once without echoing source')
  await type('Control+Home','SAFE-')
  assert.equal(await panel.getByText('回滚',{exact:true}).count(),0)
  console.log('PASS manual stop, adopt once, retry once, stale rollback hidden')
  assert.match(await editor.innerText(),/SAFE-30/)
  await click('保存')
  await page.waitForTimeout(500)
  await page.getByText('未保存',{exact:true}).waitFor({state:'hidden'})
  await click('新建')
  await editor.getByText(/SAFE-/).first().waitFor({state:'detached'})
  await click('文档首页')
  await recent.click()
  await editor.getByText(/SAFE-30/).first().waitFor({state:'attached'})
  const reopened = await editor.innerText()
  for (const marker of ['SAFE-30','conflict草稿-MINE','pending草稿-KEEP-WHOLE','retry草稿','adopt草稿','KW-001'])
    assert.equal(reopened.split(marker).length,2,marker)
  assert.doesNotMatch(reopened,/异常指令|坏尾部|迟到|discard草稿/)
  await panel.getByText(/文档验收 retry/).first().waitFor()
  await click('版本历史')
  await page.locator('.zx-history nav button').filter({hasText:'智询修改前'}).first().waitFor()
  await click('关闭版本历史')
  console.log('PASS recovery saved, reopened and restored history')
}
