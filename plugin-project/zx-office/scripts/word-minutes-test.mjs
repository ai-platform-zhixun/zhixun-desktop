import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFile,mkdtemp,rm,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {basename,join} from 'node:path'
import {fileAction,goHome} from './office-actions.mjs'
import {nativePicker} from './native-picker.mjs'

// Run only with the isolated approved model. Observe actual outbound requests
// without logging the credential, whole prompts or private profile contents.
export async function verifyMinutesScope({page,frame,editor,home,selectText,out}){
  const panel=frame.locator('.ai-dock')
  const chips=panel.locator('.ai-attachment-card')
  const text=()=>editor.innerText()
  const blank=await text()
  const click=fileAction(page)
  const resolution='【会议结论及意见】'
  const materials=async(...names)=>{
    while(await chips.count()){
      const last=chips.last()
      const count=await chips.count()
      await last.locator('button').click()
      await chips.nth(count-1).waitFor({state:'detached'})
    }
    if(!names.length)return
    for(const [i,name] of names.entries()){
      const file=name.endsWith('.txt')?name:fileURLToPath(new URL('../tests/word/templates/committee-minutes/数据/材料/'+name+'.txt',import.meta.url))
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
      if(window.observingMinutes)return
      window.observingMinutes=true
      const stream=window.desktop.aiStream
      window.desktop.aiStream=request=>{
        const body=JSON.stringify([request.system,request.messages])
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
      console.log(id,Date.now()-start,'ms',JSON.stringify(await editor.evaluate(()=>window.minuteRequests)),(await panel.innerText()).slice(-260))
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
  const part=process.argv.find(a=>a.startsWith('--minutes-part='))?.split('=')[1]
  if(!part||part==='scope'){
    await materials('A','B')
    await send('09','请对照材料审阅全文，先不修改。请区分有依据可补的空位、材料缺失和冲突。')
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
    const temp=await mkdtemp(join(out,'corrected-'))
    try{
      const original=await readFile(new URL('../tests/word/templates/committee-minutes/数据/材料/B.txt',import.meta.url),'utf8')
      const file=join(temp,'B.txt')
      await writeFile(file,original.replace('2 个系统','1 个系统'),{flag:'wx'})
      await materials('A',file)
      await ask('03-replaced')
    }finally{await rm(temp,{recursive:true,force:true})}
    console.log('PASS 03 sources isolated, 04 only allowed fields, 09 no writes')
  }
  if(part==='facts'){
    for(const names of [['F','G'],['G','F']]){
      await materials(...names)
      await only('01-'+names.join(''),'请分议题写入决定、责任人和期限。',resolution,/松桥.*2 个系统.*青港.*运维组须于2026年6月18日前补齐费用测算后再议/)
    }
    await materials('自然申请','自然转录')
    await only('12-oral','请填写会议结论，其他留空。',resolution,/不通过/)
    await materials('B')
    await only('12-record','只补会议结论',resolution,/2 个系统/)
    await materials('A','B','K')
    await only('12-correction','只补会议结论，以核准勘误为准',resolution,/1 个系统/)
    console.log('PASS 01 agenda binding and 12 denial, transcript and correction')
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
}
