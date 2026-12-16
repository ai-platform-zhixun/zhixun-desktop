import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
const require = createRequire(resolve(import.meta.dirname,'../../../../KnowWork-research/GenOffice-KW/package.json'))
const JSZip = require('jszip')

const human = '（人工补充：收货联系人为林经理。）'
const request = '请在文末续写约 500 字的《交付验收细则》，保留前三段不变，末句写“本次验收记录归档完毕。”'
async function xml(file) {
  return (await JSZip.loadAsync(await readFile(file))).file('word/document.xml').async('string')
}

// Replay the previous synthetic DOCX's eight paragraphs through write_document.
// The native editor creates new revisions and a new turn, never backfills an ID.
async function replay(frame,out) {
  const s=await xml(join(out,'人机同写-保留修订.docx'))
  const paragraphs=[...s.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].slice(3).map(([p])=>p.replace(/<[^>]*>/g,''))
  assert.equal(paragraphs.length,8)
  assert.equal(paragraphs.join('').match(/\p{Script=Han}/gu).length,506)
  await frame.locator('html').evaluate((_,parts)=>{
    const listeners = new Set()
    let round=0, revised=false
    Object.assign(window.desktop,{
      onAiStream(fn){listeners.add(fn);return ()=>listeners.delete(fn)},
      async aiStreamCancel(){},
      async aiStream({requestId,tools,messages}){
        const send=chunk=>listeners.forEach(fn=>fn({requestId,...chunk}))
        if(tools.length){
          if(messages.at(-1).role==='tool' && round===1 && !revised){
            revised=true
            send({type:'tool-call',toolCall:{name:'replace_blocks',id:crypto.randomUUID(),
              input:{startBlockIndex:4,endBlockIndex:9,html:parts.slice(1,7).map(t=>'<p>'+t+'</p>').join('')}}})
          }else if(messages.at(-1).role==='tool'){
            send({type:'delta',text:['已在合同末尾补充交付验收细则，原有三段保持不变。','已追加复核要求。','已修改交付地点。'][round-1]})
          }else{
            round++
            if(round===3)send({type:'tool-call',toolCall:{name:'apply_ops',id:crypto.randomUUID(),
              input:{ops:[{op:'findReplace',find:'上海',replace:'苏州',matchCase:true,target:{blockIndexes:[1]}}]}}})
            else send({type:'tool-call',toolCall:{name:'write_document',id:crypto.randomUUID(),
              input:{plan:round===1?'交付验收细则':'复核要求',afterBlockIndex:round===1?2:10}}})
          }
        }else{
          const rows=round===1?parts.map((p,i)=>i>0&&i<7?'过程草稿'+i:p):['双方另行复核。']
          send({type:'delta',text:rows.map(t=>'<p>'+t+'</p>').join('')})
        }
        send({type:'done'})
      },
    })
  },paragraphs)
}

export async function verifyTurn({app,page,frame,editor,composer,click,recent,out,file,live}) {
  if(!live)await replay(frame,out)
  const label='right-'+(app?'':'desktop-')+(live?'live':'replay')
  const track=frame.locator('.ai-track-btn')
  if(await track.getAttribute('aria-pressed')!=='true')await track.click()
  await editor.focus()
  await page.keyboard.press('Control+Home')
  await page.keyboard.press('End')
  await page.keyboard.insertText(human)
  const count=()=>editor.evaluate(el=>Array.from(el.querySelectorAll('.doc-ins'),n=>n.dataset.insAuthor))
  const marks=async()=>console.log('Pending authors',await count())
  await marks()
  assert.ok((await count()).includes('人工编辑'))
  const margin=frame.locator('.zx-review-margin')
  const turn=margin.locator('.zx-turn[data-turn=ai]')
  const manual=margin.locator('.zx-turn[data-turn=single]').filter({hasText:'人工编辑'})
  await manual.waitFor()
  assert.match(await manual.innerText(),/收货联系人/)
  assert.equal(await frame.locator('.ai-dock .zx-turn, .ai-dock .ai-revision-bar').count(),0)
  const first=turn.first()
  const submit=async (message,n)=>{
    const expected=(await turn.count())+1
    await composer.fill(message)
    await composer.press('Enter')
    await frame.locator('.ai-msg-user').nth(n-1).waitFor()
    await frame.locator('html[data-zx-writing]').waitFor({state:'detached',timeout:240000})
    await page.waitForTimeout(550)
    await marks()
    if(await turn.count()!==expected){
      console.log('Response', (await frame.locator('.ai-dock').innerText()).slice(-330))
    }
    assert.equal(await turn.count(),expected)
  }
  const capture=async(name)=>{
    await page.waitForTimeout(450)
    const png=app?await app.evaluate(async({BrowserWindow})=>{
      const win=BrowserWindow.getAllWindows()[0]
      await win.webContents.capturePage()
      return (await win.webContents.capturePage()).resize({width:1250}).toPNG().toString('base64')
    }):(await page.locator('.zx-office').screenshot({scale:'css'})).toString('base64')
    await writeFile(join(out,'turn-'+label+'-'+name+'.png'),Buffer.from(png,'base64'))
  }
  const save=async()=>{
    await click('保存')
    await page.locator('.zx-office > [role=status]').filter({hasText:'已保存'}).waitFor()
    await page.getByRole('button',{name:'关闭提示',exact:true}).click()
    await page.getByText('未保存',{exact:true}).waitFor({state:'hidden'})
    return xml(file)
  }
  await submit(live?request+' 请调用 write_document 在第 3 段后追加，afterBlockIndex 为 2。新增部分只写验收细则，禁止重抄合同原文、付款期限、地址、联系人和签约编号。':request,1)
  console.log(await first.innerText())
  if(!live)assert.match(await first.innerText(),/8 段 · 506 个汉字/)
  assert.equal(await frame.locator('.rev-bubble').count(),0)
  const before=await editor.innerText()
  assert.ok(before.includes(human)&&before.includes('验收'))
  assert.doesNotMatch(before,/过程草稿/)
  assert.equal(await first.locator('.zx-overlap').count(),0)
  const checkMargin=async()=>{
    const bounds=await margin.evaluate(el=>{
      const cards=Array.from(el.querySelectorAll('.zx-turn'),node=>node.getBoundingClientRect())
      return {right:el.getBoundingClientRect().left>=document.querySelector('.editor-scroll').getBoundingClientRect().right-1,
        overlap:cards.some((c,i)=>i&&cards[i-1].bottom>c.top+1),
        outside:cards.some(c=>c.right>innerWidth+1),lines:el.querySelectorAll('path[d]').length}
    })
    assert.ok(bounds.right&&!bounds.overlap&&!bounds.outside,JSON.stringify(bounds))
    console.log('Right margin',bounds)
  }
  await checkMargin()
  await manual.waitFor()
  assert.equal(await margin.locator('.zx-turn').count(),2)
  assert.match(await first.innerText(),/智询/)
  assert.equal(await margin.locator('time').count(),2)
  await capture('pending')
  const pendingXml=await save()
  assert.doesNotMatch(pendingXml,/zxTurn/)
  assert.match(pendingXml,/w:author="智询"/)
  await first.waitFor()
  assert.equal(await editor.innerText(),before)
  console.log('PASS saved pending revisions without private turn IDs')
  if(app && process.argv.includes('--show')){
    // Leave a saved, isolated copy for the viewer, never the reference DOCX.
    if(!live)await frame.locator('html').evaluate(()=>{
      window.desktop.aiStream=async()=>{throw Error('原案例回放仅供试用修订操作')}
      const input=document.querySelector('.ai-dock textarea')
      if(input){
        input.placeholder='案例回放 · 请在右侧审阅'
        input.disabled=true
      }
    })
    const closed=page.waitForEvent('close',{timeout:0})
    await app.evaluate(({BrowserWindow,dialog})=>{
      const win=BrowserWindow.getAllWindows()[0]
      win.setTitle('智询 · 人机同写 · 右侧修订演示')
      win.on('close',event=>{
        const choice=dialog.showMessageBoxSync(win,{type:'question',buttons:['返回文档','关闭演示'],
          defaultId:0,cancelId:0,message:'关闭修订演示？',detail:'未保存的演示修改会丢失。需要保留时请返回文档保存。'})
        if(choice!==1)event.preventDefault()
      })
      win.show()
    })
    console.log('Demo ready',file)
    await closed
    return
  }
  await click('新建')
  await page.locator('.zx-current').filter({hasText:'未命名'}).waitFor()
  await click('文档首页')
  await recent.click()
  await editor.getByText(/KW-001/).first().waitFor()
  await manual.waitFor()
  await first.waitFor()
  assert.equal(await margin.locator('.zx-turn').count(),2)
  if(await track.getAttribute('aria-pressed')!=='true')await track.click()
  await margin.getByText('简单标记').click()
  await margin.waitFor({state:'detached'})
  await frame.locator('.change-bar').first().click()
  await first.waitFor()
  console.log('PASS pending groups restored after reopen and simple/all markup toggled')
  if(!live || await first.locator('.zx-turn-toggle').count()){
    await first.locator('.zx-turn-toggle').click()
    if(!live)assert.equal(await first.locator('.zx-turn-list button').count(),8)
    await first.locator('.zx-turn-list button').first().click()
    await capture('expanded')
    await first.locator('.zx-turn-toggle').click()
  }
  if(!live){
    await editor.focus()
    await page.keyboard.press('Control+End')
    await submit('请在最后一段后另加一句“双方另行复核。”',2)
    await page.emulateMedia({colorScheme:'dark'})
    await frame.locator('html').evaluate(el=>{el.dataset.theme='dark'})
    if(app)await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setContentSize(1100,810))
    await page.waitForTimeout(750)
    await checkMargin()
    await capture('dark')
    await turn.filter({hasText:/苏州|上海|另行复核/}).last().getByText('拒绝').click()
    await editor.getByText('双方另行复核。').waitFor({state:'detached'})
    assert.equal(await editor.innerText(),before)
    assert.equal(await turn.count(),1)
    console.log('PASS second turn rejected, first and human remain')
    await submit('请把交付地点从上海改为苏州。',3)
    assert.match(await turn.filter({hasText:/苏州|上海/}).innerText(),/上海 → 苏州/)
    await turn.filter({hasText:/苏州|上海|另行复核/}).last().getByText('拒绝').click()
    await editor.getByText(/苏州/).first().waitFor({state:'detached'})
    assert.equal(await editor.innerText(),before)
    console.log('PASS paired replacement rejected without disturbing other turns')
    await page.emulateMedia({colorScheme:'light'})
    await frame.locator('html').evaluate(el=>{el.dataset.theme='light'})
    if(app){
      await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setContentSize(1400,900))
      await page.waitForFunction(()=>window.innerWidth>1350)
    }
    await checkMargin()
  }
  await first.getByText('拒绝').click()
  await page.waitForTimeout(450)
  console.log('After reject',await turn.allInnerTexts(),await count())
  await turn.waitFor({state:'detached'})
  assert.ok((await editor.innerText()).includes(human))
  assert.doesNotMatch(await editor.innerText(),/验收细则|归档完毕/)
  assert.deepEqual([...new Set(await count())],['人工编辑'])
  await capture('rejected')
  await editor.focus()
  await page.keyboard.press('Control+z')
  await first.waitFor()
  assert.equal(await editor.innerText(),before)
  await first.getByText('接受').click()
  await page.waitForTimeout(450)
  console.log('After accept',await turn.allInnerTexts(),await count())
  await turn.waitFor({state:'detached'})
  assert.equal(await editor.innerText(),before)
  assert.deepEqual([...new Set(await count())],['人工编辑'])
  await manual.waitFor()
  await capture('accepted')
  const saved=await save()
  assert.doesNotMatch(saved,/zxTurn|w:author="智询"/)
  assert.match(saved,/w:author="人工编辑"/)
  await click('新建')
  await page.waitForTimeout(750)
  console.log('New document', (await page.locator('.zx-office').innerText()).slice(0,140))
  assert.equal((await editor.innerText()).trim(),'')
  assert.equal(await turn.count(),0)
  await click('文档首页')
  await recent.click()
  await editor.getByText(/KW-001/).first().waitFor({state:'visible'})
  assert.equal(await editor.innerText(),before)
  assert.deepEqual([...new Set(await count())],['人工编辑'])
  await frame.locator('.ai-msg-historic').first().waitFor()
  await manual.waitFor()
  await manual.getByText('拒绝',{exact:true}).click()
  await margin.waitFor({state:'detached'})
  assert.ok(!(await editor.innerText()).includes(human))
  assert.ok((await editor.innerText()).includes('验收'))
  assert.equal(await turn.count(),0)
  console.log('PASS reject → undo → accept → save/reopen. Human insertion preserved.')
}
