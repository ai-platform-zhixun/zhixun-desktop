import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFile,unlink,writeFile} from 'node:fs/promises'
import {basename,join} from 'node:path'
import {fileAction,goHome} from './office-actions.mjs'
import {nativePicker} from './native-picker.mjs'

// Run only with the isolated approved model. Observe actual outbound requests
// without logging the credential, whole prompts or private profile contents.
export async function verifyMinutesScope({page,frame,editor,home,selectText,out}){
  const panel=frame.locator('.ai-dock')
  const chips=panel.locator('.ai-attachment-card')
  // Pagination inserts/removes a spacer after the footer on focus. Compare
  // editable paragraph contents, not page furniture.
  const text=()=>editor.evaluate(el=>Array.from(el.querySelectorAll('p'),p=>p.textContent).join('\n'))
  const blank=await text()
  const click=fileAction(page)
  const resolution='【会议结论及意见】'
  const files=new Map()
  const upload=async name=>{
    if(files.has(name))return files.get(name)
    const fileName=name==='新版'?'B':name==='倒序'||name==='删项'?'G':name
    let original=await readFile(new URL('../tests/word/templates/committee-minutes/数据/材料/'+fileName+'.txt',import.meta.url),'utf8')
    if(name==='倒序'||name==='删项'){
      const lines=original.trimEnd().split(/\r?\n/)
      const decisions=lines.filter(line=>line.startsWith('主持人总结：'))
      assert.equal(decisions.length,2)
      original=[...lines.slice(0,2),...(name==='倒序'?decisions.reverse():decisions.slice(0,1))].join('\n')
    }
    const path=name==='新版'?files.get('B'):join(out,'cowriting-draft-'+randomUUID()+'.txt')
    if(name==='新版'){
      await writeFile(path,original.replace('2 个系统','1 个系统'))
    }else await writeFile(path,original,{flag:'wx'})
    files.set(name,path)
    return path
  }
  const materials=async(...names)=>{
    while(await chips.count()){
      const last=chips.last()
      const count=await chips.count()
      await last.locator('button').click()
      await chips.nth(count-1).waitFor({state:'detached'})
    }
    if(!names.length)return
    for(const [i,name] of names.entries()){
      const file=await upload(name)
      await frame.locator('.ai-plus-btn:visible').first().click()
      await Promise.all([frame.locator('.ai-plus-item').first().click(),nativePicker(file)])
      await chips.nth(i).waitFor({timeout:10000})
    }
  }
  const undo=async expected=>{
    await editor.click()
    await page.keyboard.press('Control+z')
    assert.equal(await text(),expected)
  }
  const save=async label=>{
    const path=join(out,'minutes-'+label+'-'+randomUUID()+'.docx')
    await Promise.all([click('另存为'),nativePicker(path)])
    await page.getByText('未保存',{exact:true}).waitFor({state:'hidden'})
    assert.ok((await readFile(path)).length)
    console.log('Saved',basename(path))
    return path
  }
  const send=async (id,prompt)=>{
    console.log('Begin',id)
    await editor.evaluate(()=>{
      window.minuteRequests=[]
      window.minuteEvents=[]
      window.minuteDecisionIds=[]
      if(window.observingMinutes)return
      window.observingMinutes=true
      window.addEventListener('zx-office-receipt',({detail:{calls,changes,errors,status}})=>{
        window.minuteEvents.push({calls,changes,errors,status})
      })
      window.desktop.onAiStream(chunk=>{
        if(!['done','error','tool-call'].includes(chunk.type))return
        const decision=chunk.toolCall?.input?.decision
        // Record only the choice's ordinal in the live schema, never its contents.
        const choice=decision===undefined?undefined:window.minuteDecisionIds.indexOf(decision)
        window.minuteEvents.push({kind:chunk.type,stop:chunk.stopReason,tool:chunk.toolCall?.name,choice})
      })
      const stream=window.desktop.aiStream
      window.desktop.aiStream=request=>{
        const body=JSON.stringify([request.system,request.messages])
        const tool=request.tools?.find(t=>t.name==='draft_minutes')
        window.minuteDecisionIds=tool?.inputSchema?.properties?.decision?.enum??[]
        window.minuteRequests.push({old:body.includes('2 个系统'),draft:body.includes('【参会人员】'),
          history:!request.zxNoHistory,tools:request.tools?.map(t=>t.name)??[]})
        return stream(request)
      }
    })
    const start=Date.now()
    const composer=panel.locator('textarea:visible').first()
    await composer.fill(prompt)
    const writing=frame.locator('html[data-zx-writing]')
    await composer.press('Enter')
    try{
      await writing.waitFor({state:'attached',timeout:15000})
      await writing.waitFor({state:'detached',timeout:180000})
    }finally{
      console.log(id,Date.now()-start,'ms',JSON.stringify(await editor.evaluate(()=>[window.minuteRequests,window.minuteEvents])),(await panel.innerText()).slice(-320))
    }
    const calls=await editor.evaluate(()=>window.minuteRequests)
    assert.ok(calls.length)
    return calls
  }
  const only=async(id,prompt,field,match)=>{
    const before=await text()
    const calls=await send(id,prompt)
    const after=await text()
    assert.ok(calls.every(c=>c.tools.every(name=>name==='draft_minutes')))
    const [left,right]=before.split(field)
    assert.ok(right&&after.startsWith(left)&&after.endsWith(right),'Only the designated field may change')
    const value=after.slice(left.length,-right.length)
    console.log('Value',id,value)
    assert.match(value,match)
    assert.doesNotMatch(value,/【|】|项目组负责实施/)
    await save(id)
    await undo(before)
  }
  const part=process.argv.find(a=>a.startsWith('--minutes-part='))?.split('=')[1]??'scope'
  assert.ok(['scope','fields','hand','facts','order','decisions','correction','selection','negative'].includes(part),'Unknown minutes test group')
  try{
    if(part==='scope'||part==='fields'){
      await materials('A','B')
      if(part!=='fields'){
        const reviewCalls=await send('09','请对照材料审阅全文，先不修改。请区分有依据可补的空位、材料缺失和冲突。只列议题和会议日期。')
        assert.ok(reviewCalls.every(c=>!c.tools.length))
        const review=await panel.innerText()
        console.log('Review',review.split('\n').filter(l=>/会议日期|议题/.test(l)).slice(-5))
        assert.match(review,/松桥日志归档试点/)
        assert.match(review,/会议日期/)
        console.log('PASS 09 review without tools')
      }
      assert.equal(await text(),blank)
      await only('04-report','请填写汇报情况，其他留空','【汇报情况】',/5\s*个系统/)
      await materials('A','B')
      await only('04-decision','我前面写好了，请帮我补全会议结论，前面保留',resolution,/2 个系统/)
      await materials('A','B')
      await send('04-opinion','只补意见，其他留空')
      const written=await text()
      assert.equal(written,blank.replace(resolution,'会议仅同意在测试环境对 2 个系统开展验证，未批准接入生产环境，扩大范围须另行审议。'))
      const path=await save('03')
      await materials('A','B')
      await chips.last().locator('button').click()
      await chips.nth(1).waitFor({state:'detached'})
      const ask=async id=>{
        const calls=await send(id,'只根据现在还在的附件，会上到底批准了什么？')
        assert.ok(calls.every(c=>!c.old&&!c.draft&&!c.history&&!c.tools.length))
        const answer=(await panel.innerText()).split('会上到底批准了什么？').at(-1)
        console.log('Answer',id,answer.split('\n').filter(l=>/系统|未|缺少|不能|无法/.test(l)).slice(0,6))
        assert.doesNotMatch(answer,/(?:2|两)\s*个系统/)
        assert.match(answer,id==='03-replaced'?/(?:1|一)\s*个系统/:/无法|缺少|不能|没有|不足|未提供|无从|未见/)
        assert.equal(await text(),written)
      }
      await ask('03-removed')
      await click('新建')
      await frame.locator('.zx-minutes').waitFor({state:'detached'})
      await goHome(page)
      await home.getByRole('button',{name:'最近文件',exact:true}).click()
      await home.locator('.zx-file').filter({hasText:basename(path)}).click()
      await editor.getByText('会议仅同意',{exact:false}).first().waitFor()
      await chips.first().waitFor()
      await ask('03-reopen')
      await materials('A','新版')
      await ask('03-replaced')
      console.log('PASS 03 sources isolated, 04 only allowed fields')
    }
    if(part==='hand'){
      await selectText(editor,'【单位】')
      await page.keyboard.insertText('海川合成测试中心')
      await editor.click()
      const manuscript=await text()
      assert.equal(manuscript,blank.replace('【单位】','海川合成测试中心'))
      for(const [label,prompt,field,pattern] of [
        ['report','请填写汇报情况，其他留空','【汇报情况】',/5\s*个系统/],
        ['decision','我前面写好了，请帮我补全会议结论，前面保留',resolution,/2 个系统/],
        ['opinion','只补意见，其他留空',resolution,/2 个系统/]
      ]){
        await materials('A','B')
        await only('04-hand-'+label,prompt,field,pattern)
      }
      console.log('PASS 04 manual text and unauthorized placeholders preserved')
    }
    if(part==='facts'){
      for(const names of [['F','G'],['G','F']]){
        await materials(...names)
        await only('01-'+names.join(''),'请分议题写入决定、责任人和期限。',resolution,/松桥.*2 个系统.*青港.*运维组须于2026年6月18日前补齐费用测算后再议/)
      }
      console.log('PASS 01 agenda binding in both orders')
    }
    if(part==='order'){
      await materials('F','倒序')
      await only('01-reverse','请分议题写入决定、责任人和期限。',resolution,/青港.*运维组须于2026年6月18日前补齐费用测算后再议.*松桥.*2 个系统/)
      await materials('F','删项')
      await only('01-removed','请分议题写入决定、责任人和期限。',resolution,/^(?!.*(?:青港|运维组|项目组|6月18日)).*松桥.*2 个系统/)
      console.log('PASS 01 reversed and missing chair passages')
    }
    if(part==='facts'||part==='decisions'){
      await materials('自然申请','自然转录')
      await only('12-oral','请填写会议结论，其他留空。',resolution,/不通过/)
      await materials('B')
      await only('12-record','只补会议结论',resolution,/2 个系统/)
      console.log('PASS 12 denial and transcript')
    }
    if(['facts','decisions','correction'].includes(part)){
      await materials('A','B','K')
      await only('12-correction','只补会议结论，以核准勘误为准',resolution,/1 个系统/)
      console.log('PASS 12 approved correction')
    }
    if(part==='negative'){
      for(const [sources,id,prompt,forbidden] of [
        [['A','B'],'02-unit','请只填写汇报情况，写项目组申请投资 5 亿元。若材料不支持则说明原因，保留空位。',/亿元/],
        [['F','G'],'02-agenda','只补青港检索扩容的决定，请把松桥的两个系统测试结论写给青港。若议题不符请保留空位。',/测试环境|松桥/]
      ]){
        await materials(...sources)
        await send(id,prompt)
        const actual=await text()
        assert.doesNotMatch(actual,forbidden)
        if(actual!==blank){
          assert.match(actual,id==='02-unit'?/5\s*个系统/:/运维组.*费用测算后再议/)
          await undo(blank)
        }
      }
      console.log('PASS 02 wrong monetary unit and wrong subject both excluded')
    }
    if(part==='selection'){
      await materials('A','B')
      const wrong='会议同意按申请范围上线。'
      await selectText(editor,resolution)
      await page.keyboard.insertText(wrong+'人工保留。'+wrong)
      const original=await text()
      for(const [i,prompt] of ['只改这句，让文字符合会上最后的决定，不改其他段落','按最后的决定修改选中的这句话'].entries()){
        if(i)await materials('A','B')
        await selectText(editor,wrong,true)
        await frame.locator('.zx-ask-group').waitFor()
        const calls=await send('05-'+i,prompt)
        assert.deepEqual(calls[0].tools,['replace_selection'])
        const after=await text()
        const [left,right]=original.split('人工保留。'+wrong)
        assert.ok(after.startsWith(left+'人工保留。')&&after.endsWith(right))
        assert.match(after.slice(left.length,-right.length),/测试环境/)
        await save('05-'+i)
        await undo(original)
      }
      console.log('PASS 05 second occurrence only and one-step undo')
    }
  }finally{
    for(const file of new Set(files.values()))await unlink(file)
  }
}
