import assert from 'node:assert/strict'
import {join,basename} from 'node:path'
import {nativePicker} from './native-picker.mjs'
import {fileAction,goHome} from './office-actions.mjs'
import {skillName} from '../src/skills/committee-minutes/scripts/check.ts'
import {copyFile} from 'node:fs/promises'

// Only the neutral, synthetic fixture can exercise a development model.
export async function verifyMinutesLive({page,frame,editor,neutral,out}){
  const box=frame.locator('.zx-minutes')
  await editor.getByText(/【单位】技术架构委员会/).first().waitFor()
  const original=await editor.innerText()
  assert.match(original,/【单位】技术架构委员会/)
  await box.locator('.zx-minutes-open').click()
  await box.getByText('自动使用纪要技能').waitFor()
  assert.ok(await box.getByRole('checkbox').isChecked())
  await box.locator('.zx-minutes-open').click()
  const input=frame.locator('.ai-dock textarea:visible').first()
  const ask=async text=>{
    const answers=frame.locator('.ai-msg-assistant')
    const count=await answers.count()
    await input.fill(text)
    await input.press('Enter')
    await answers.nth(count).waitFor({timeout:45000})
    await frame.locator('html:not([data-zx-writing])').waitFor({timeout:125000})
    return answers.last().innerText()
  }
  const answer=await ask('只讨论，不改正文。合成样本中项目组建议试用甲方案，记录没有会议结论。可否直接写会议同意？仅回答一句并说明原因。')
  assert.match(answer,/不能|不可|不宜|没有|不应|缺少|未|不可以/)
  assert.equal(await editor.innerText(),original)
  await ask('已确认会议结论。请直接调用局部编辑工具，只把【会议结论及意见】替换为“会议决定补充验证材料后再议。”，保留原格式和其他占位符，不要重写全文。')
  await editor.getByText(/会议决定补充验证材料后再议/).first().waitFor()
  const text=await editor.innerText()
  assert.match(text,/【议题】/)
  assert.match(text,/【参会人员】/)
  assert.match(text,/【单位】技术架构委员会/)
  const click=fileAction(page)
  await click('保存')
  await page.getByText('未保存',{exact:true}).waitFor({state:'hidden'})
  await copyFile(neutral,join(out,'synthetic-committee-live.docx'))
  await click('新建')
  await box.waitFor({state:'detached'})
  await goHome(page)
  await page.locator('.zx-actions nav').getByText('办公首页',{exact:true}).click()
  await page.locator('.zx-docs button').filter({hasText:basename(neutral)}).first().click()
  await editor.getByText(/会议决定补充验证材料后再议/).first().waitFor()
  await box.waitFor()
  console.log('PASS live neutral minutes discussion, edit, save and reopen')
}

export async function verifyMinutes({page,out,app}){
  const click=fileAction(page)
  await page.locator('.zx-actions nav').getByText('文字',{exact:true}).click()
  const home=page.locator('.wh-home')
  assert.equal(await home.locator('.wh-preview').count(),2)
  await home.locator('.wh-preview').filter({hasText:skillName}).click()
  const previews=home.locator('.wh-minutes-preview img')
  assert.equal(await previews.count(),2)
  await previews.evaluateAll(images=>Promise.all(images.map(image=>image.decode())))
  assert.ok(await previews.evaluateAll(images=>images.every(image=>image.naturalWidth>900&&image.naturalHeight>1300)))
  if(app){
    for(const [width,colorScheme] of [[860,'dark'],[1250,'light']]){
      await app.evaluate(({BrowserWindow},w)=>BrowserWindow.getAllWindows()[0].setContentSize(w,850),width)
      await page.emulateMedia({colorScheme})
      await previews.nth(width===860?1:0).evaluate(image=>image.scrollIntoView({block:'start'}))
      await home.locator('dialog[open]').screenshot({path:join(out,'minutes-preview-'+width+'.png'),scale:'css'})
    }
  }
  await home.getByRole('button',{name:'使用模板'}).click()
  const frame=page.frameLocator('iframe.zx-office-frame:visible')
  const ed=frame.locator('.ProseMirror').first()
  await ed.waitFor()
  assert.match(await ed.innerText(),/【议题】/)
  await page.locator('.zx-status').getByText('未保存').waitFor()
  const box=frame.locator('.zx-minutes')
  await box.locator('.zx-minutes-open').click()
  await box.getByText('自动使用纪要技能').waitFor()
  assert.equal(await box.getByRole('checkbox').isChecked(),true)
  const count=await box.getByRole('textbox').count()
  assert.ok(count===15||count===16)
  await box.getByRole('textbox',{name:'会议日期'}).fill('2027年2月29日')
  await box.getByRole('button',{name:'填写到正文'}).click()
  await box.getByText(/请输入有效日期/).waitFor()
  assert.match(await ed.innerText(),/【会议日期】/)
  if(app){
    for(const [width,colorScheme] of [[860,'dark'],[1250,'light']]){
      await app.evaluate(({BrowserWindow},w)=>BrowserWindow.getAllWindows()[0].setContentSize(w,850),width)
      await page.emulateMedia({colorScheme})
      await page.waitForTimeout(220)
      await box.screenshot({path:join(out,'minutes-'+width+'.png'),scale:'css'})
      assert.ok(await box.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    }
  }
  const info={年度:'2027',期号:'3',总期号:'9',编发日期:'2027年3月16日',会议日期:'2027年3月15日',主持人:'测试甲',议题:'合成数据校核方案',汇报情况:'项目组汇报了测试计划。',会议结论及意见:'经讨论，会议决定补充验证材料后再议。',参会人员:'测试组（测试甲、测试乙）',记录人:'测试乙',分送范围:'存档',打字人:'测试丙',校对人:'测试乙',份数:'0'}
  if(await box.getByRole('textbox',{name:'单位',exact:true}).count())info.单位='示例单位'
  // Exercise the full 20-person pilot range without shortening any department or name.
  const groups=['系统开发组','业务管理组','技术支持组','应用测试组','数据分析组']
  const people=[...'甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉'].map((id,i)=>i?'测试员'+id:info.主持人)
  info.参会人员=groups.map((group,i)=>'合成测试'+group+'（'+people.slice(i*4,i*4+4).join('、')+'）').join('、')
  await box.getByRole('textbox',{name:'会议日期'}).fill('')
  const roster=box.getByRole('textbox',{name:'参会人员',exact:true})
  const extra=info.参会人员.replace('测试员酉','测试员酉、测试员戌')
  await roster.fill(extra)
  await box.getByRole('button',{name:'填写到正文'}).click()
  await box.getByText(/超过 20 人/).waitFor()
  assert.ok((await ed.innerText()).includes(extra))
  await ed.focus()
  await page.keyboard.press('Control+z')
  await roster.waitFor()
  await box.getByText(/超过 20 人/).waitFor({state:'detached'})
  console.log('PASS 21 attendees preserved, pagination warning and single undo')
  for(const [key,value] of Object.entries(info))await box.getByRole('textbox',{name:key,exact:true}).fill(value)
  await box.getByRole('button',{name:'填写到正文'}).click()
  await box.getByText(/已填写/).waitFor()
  assert.equal((await ed.innerText()).match(/测试甲/g)?.length,3)
  await box.getByText('请复核会议原始记录',{exact:false}).waitFor()
  if(app){
    const input=frame.locator('.ai-dock textarea:visible').first()
    await input.evaluate(()=>{
      const listeners=new Set()
      window.testMinutes=[]
      Object.assign(window.desktop,{
        onAiStream(fn){listeners.add(fn);return ()=>listeners.delete(fn)},
        async aiStream({requestId,messages,system}){
          const marker='汇报材料仅能证明汇报内容'
          window.testMinutes.push([system.split(marker).length-1,JSON.stringify(messages).includes(marker)])
          const emit=c=>listeners.forEach(fn=>fn({...c,requestId}))
          emit({type:'delta',text:'本地模拟回执'+window.testMinutes.length})
          emit({type:'done'})
        }
      })
    })
    for(let turn=1;turn<=2;turn++){
      if(turn===2)await box.getByRole('checkbox').uncheck()
      await input.fill('只讨论会议意见，不写入。')
      await input.press('Enter')
      await frame.getByText('本地模拟回执'+turn,{exact:false}).first().waitFor()
    }
    assert.deepEqual(await input.evaluate(()=>window.testMinutes),[[1,false],[0,false]])
  }
  const target=join(out,'minutes-'+Date.now()+'.docx')
  await Promise.all([click('另存为'),nativePicker(target)])
  await page.getByText('未保存',{exact:true}).waitFor({state:'hidden'})
  await click('新建')
  await box.waitFor({state:'detached'})
  await goHome(page)
  await home.getByRole('button',{name:'最近文件',exact:true}).click()
  await home.locator('.zx-file').filter({hasText:basename(target)}).click()
  await ed.getByText(/测试计划/).first().waitFor()
  assert.ok((await ed.innerText()).includes(info.参会人员))
  await box.getByText('请复核会议原始记录',{exact:false}).waitFor()
  await box.locator('.zx-minutes-open').click()
  await box.getByText('自动使用纪要技能').waitFor()
  if(app){
    // Edit only the chair line by hand. The body occurrence must remain untouched.
    const selected=await ed.evaluate(el=>{
      el.focus()
      const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
      for(let node=walker.nextNode();node;node=walker.nextNode()){
        if(node.textContent!=='测试甲')continue
        const range=document.createRange()
        range.selectNodeContents(node)
        const selection=window.getSelection()
        selection.removeAllRanges()
        selection.addRange(range)
        return selection.toString()
      }
    })
    assert.equal(selected,'测试甲')
    await page.keyboard.insertText('测试丁')
    await box.getByText('正文与主持栏姓名需核对').waitFor()
    await goHome(page)
    await home.locator('.wh-quick').getByRole('button',{name:skillName,exact:true}).click()
    await home.getByRole('alert').filter({hasText:'请先保存'}).waitFor()
    await home.locator('.wh-resume').click()
    assert.match(await ed.innerText(),/测试丁/)
  }
  console.log('PASS native committee minutes save & reopen',basename(target))
}
