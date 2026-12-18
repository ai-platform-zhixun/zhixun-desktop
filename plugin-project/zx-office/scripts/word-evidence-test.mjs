import {fileAction,goHome} from './office-actions.mjs'
import {randomUUID} from 'node:crypto'
import {nativePicker} from './native-picker.mjs'
import assert from 'node:assert/strict'
import {basename,join,resolve} from 'node:path'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'

const digest=async file=>createHash('sha256').update(await readFile(file)).digest('hex')
const samples=resolve(import.meta.dirname,'../../../../智询设计/Word人机同写试点/outputs/word-cowriting-09/合成样本')
const out=resolve(import.meta.dirname,'../.evidence')
const files=['A-上会报告.docx','B-会议转录.txt'].map(name=>join(samples,name))
const expected=['9772a9052b75f7b588f00b4439434031fd9784815cee9eab8d4b503f90d0479c','33171d5dc5e271fa5fec6ee72013fb79b8d0bb88fb87695117cd199c4333f687']
export async function verifyWordEvidence({page,replay=false}){
  assert.deepEqual(await Promise.all(files.map(digest)),expected)
  const neutral=resolve(import.meta.dirname,'../src/skills/committee-minutes/assets/template.docx')
  assert.equal(await digest(neutral),'589fc8b9d60b0f4a23e46ab2e270b8f2308258bc080b3223e15896e0fce76001')
  await page.locator('.zx-actions nav').getByText('文字',{exact:true}).click()
  const home=page.locator('.wh-home')
  await home.locator('.wh-preview').filter({hasText:'技术架构委员会会议纪要'}).click()
  await home.getByRole('button',{name:'使用模板'}).click()
  const frame=page.frameLocator('iframe.zx-office-frame:visible')
  const editor=frame.locator('.ProseMirror').first()
  const target=editor.getByText('【会议结论及意见】',{exact:false}).first()
  await target.waitFor()
  assert.ok((await editor.innerText()).includes('【单位】技术架构委员会'),'Only a neutral master may be used')
  if(replay)await editor.evaluate(()=>{
    const listeners=new Set()
    let injected=0
    Object.assign(window.desktop,{
      onAiStream(fn){listeners.add(fn);return ()=>listeners.delete(fn)},
      async aiStream({requestId,messages}){
        const send=chunk=>listeners.forEach(fn=>fn({...chunk,requestId}))
        const tools=['replace_selection','add_comment','set_format']
        if(injected<tools.length){
          send({type:'tool-call',toolCall:{name:tools[injected++]}})
          return
        }
        const {材料}=JSON.parse(messages[0].text)
        const byRole=role=>材料.find(m=>m.用途===role)?.片段
        const proposal=byRole('申请')[2].id,decision=byRole('会议记录')?.[3]?.id??''
        send({type:'delta',text:JSON.stringify({status:decision?'difference':'missing',proposal,decision})})
        send({type:'done',stopReason:'stop'})
      },
      async aiStreamCancel(){}
    })
  })
  await editor.evaluate(()=>{
    const stream=window.desktop.aiStream
    window.probes=[]
    window.desktop.aiStream=request=>{
      const {system,messages,tools,zxRun}=request
      const body=JSON.stringify(messages)
      window.probes.push({one:messages.length===1,noHistory:!zxRun&&!body.includes('听取了项目组'),tools:tools?.length,
        proposal:body.includes('项目组申请'),record:body.includes('主持人总结'),
        minutes:system.split('汇报材料仅能证明汇报内容').length-1,review:system.split('优先修正逻辑断点').length-1})
      return stream(request)
    }
  })
  const probes=()=>editor.evaluate(()=>window.probes)
  const track=frame.locator('.ai-track-btn')
  if(await track.getAttribute('aria-pressed')==='true')await track.click()
  await target.click()
  await page.keyboard.press('Home')
  await page.keyboard.press('Shift+End')
  const sentence='会议同意按申请范围上线。'
  const paragraph='会议听取了项目组汇报。'+sentence+'请项目组跟踪验证结果。'
  const ime=await page.context().newCDPSession(page)
  try{
    await ime.send('Input.imeSetComposition',{text:paragraph,selectionStart:paragraph.length,selectionEnd:paragraph.length})
    await ime.send('Input.insertText',{text:paragraph})
  }finally{await ime.detach()}
  await editor.getByText(paragraph,{exact:false}).first().waitFor()
  const original=await editor.innerText()
  const panel=frame.locator('.zx-materials')
  const card=frame.locator('.zx-evidence')
  const pick=panel.locator('input[type=file]')
  const choose=async()=>{
    await editor.evaluate((el,text)=>{
      el.focus()
      const tree=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
      while(tree.nextNode()){
        const n=tree.currentNode,at=n.data.indexOf(text)
        if(at<0)continue
        window.getSelection().setBaseAndExtent(n,at,n,at+text.length)
        return
      }
      throw Error('Missing synthetic sentence')
    },sentence)
    const trigger=frame.locator('.zx-ask-group').getByText('核对依据')
    await trigger.waitFor()
    return trigger
  }
  await frame.locator('.zx-minutes').waitFor()
  await frame.getByText('仅选中内容',{exact:true}).first().waitFor()
  assert.equal((await probes()).length,0)
  console.log('PASS synthetic keyboard input without automatic stream')
  assert.ok(await panel.count(),'A01 No document reference list')
  const drop=async()=>{
    const data=await Promise.all(files.map(async path=>({name:basename(path),bytes:[...await readFile(path)]})))
    await editor.evaluate((el,items)=>{
      const dataTransfer=new DataTransfer()
      for(const {bytes,name} of items)dataTransfer.items.add(new File([Uint8Array.from(bytes)],name))
      el.dispatchEvent(new DragEvent('drop',{dataTransfer,bubbles:true,cancelable:true}))
    },data)
  }
  if(replay)await drop()
  else{
    const drag=await page.context().newCDPSession(page)
    const {x,y,width,height}=await panel.boundingBox()
    try{
      for(const type of ['dragEnter','dragOver','drop'])await drag.send('Input.dispatchDragEvent',{
        type,x:x+width/2,y:y+height/2,data:{items:[],files,dragOperationsMask:1}})
    }finally{await drag.detach()}
  }
  await panel.getByText('参考资料 2').waitFor()
  assert.deepEqual(await panel.locator('select').evaluateAll(list=>list.map(e=>e.value)),['申请','会议记录'])
  for(const f of files)await panel.getByLabel('移除 '+basename(f)).click()
  if(replay)await pick.setInputFiles(files)
  else{
    const [chooser]=await Promise.all([page.waitForEvent('filechooser'),panel.getByText('添加资料').click()])
    await chooser.setFiles(files)
  }
  await panel.getByText('参考资料 2').waitFor()
  assert.equal(await editor.innerText(),original)
  await panel.screenshot({path:join(out,'cowriting-materials.png')})
  console.log('PASS A01 drop event and file input, unchanged target')
  const strict=frame.locator('.zx-proof input')
  await strict.check()
  await (await choose()).click()
  await card.getByText(/请先关闭/).waitFor()
  await card.getByText('关闭',{exact:true}).click()
  await strict.uncheck()
  assert.equal((await probes()).length,0)
  const run=async(record,review)=>{
    const count=(await probes()).length
    const start=performance.now()
    await (await choose()).click()
    await card.waitFor()
    await card.getByText('停止',{exact:true}).waitFor({state:'hidden',timeout:100000})
    console.log('result',Math.round(performance.now()-start),'ms',await card.locator('strong').innerText(),(await probes()).at(-1))
    assert.equal(await editor.innerText(),original)
    assert.equal((await probes()).length,count+1)
    assert.deepEqual((await probes()).at(-1),{one:true,noHistory:true,tools:0,proposal:true,record,minutes:1,review})
  }
  if(replay){
    const dirty=page.locator('.zx-status').getByText('未保存',{exact:true})
    await dirty.waitFor()
    for(let i=0;i<3;i++){
      await run(true,0)
      await card.getByText('关闭',{exact:true}).click()
    }
    await dirty.waitFor()
    await page.keyboard.press('Control+z')
    await target.waitFor()
    await page.keyboard.press('Control+y')
    await editor.getByText(paragraph,{exact:false}).first().waitFor()
    assert.equal(await editor.innerText(),original)
    await panel.getByText('参考资料 2').click()
    console.log('PASS B01 injected replacement, comment, formatting rejected')
  }
  await panel.getByLabel('移除 B-会议转录.txt').click()
  await run(false,0)
  await card.getByText(/缺少可核实/).waitFor()
  assert.equal(await card.getByText('采用').count(),0)
  await card.getByText('忽略').click()
  console.log('PASS D02 no approval from proposal alone')
  await pick.setInputFiles(files[1])
  await panel.getByText('参考资料 2').waitFor()
  await run(true,0)
  const suggestion='会议仅同意在测试环境对 2 个系统开展验证，未批准接入生产环境。'
  assert.ok((await card.innerText()).includes(suggestion))
  for(const label of ['A-上会报告.docx · 第 3 段','B-会议转录.txt · 第 4 行'])await card.getByText(label).click()
  assert.match(await card.locator('mark').first().innerText(),/申请在 5 个系统/)
  assert.match(await card.locator('mark').last().innerText(),/主持人总结/)
  const cdp=await page.context().newCDPSession(page)
  try{
    for(const [width,theme] of [[1024,'dark'],[1440,'light']]){
      await cdp.send('Emulation.setDeviceMetricsOverride',{width,height:850,deviceScaleFactor:1,mobile:false})
      await frame.locator('html').evaluate((el,t)=>el.dataset.theme=t,theme)
      await card.screenshot({path:join(out,'cowriting-'+theme+'.png')})
      assert.ok(await card.evaluate(el=>el.scrollWidth<=el.clientWidth))
    }
  }finally{await cdp.send('Emulation.clearDeviceMetricsOverride');await cdp.detach()}
  await card.getByText('忽略').click()
  assert.equal(await editor.innerText(),original)
  console.log('PASS D01 correct final decision and source locations, ignore unchanged')
  if(replay){
    await frame.locator('.ai-panel-collapse').click()
    await frame.locator('.ai-dock.collapsed').waitFor({state:'attached'})
    await run(true,0)
    await card.getByText('采用').click()
    await editor.getByText(suggestion,{exact:false}).first().waitFor()
    await page.keyboard.press('Control+z')
    await editor.getByText(paragraph,{exact:false}).first().waitFor()
    assert.equal(await editor.innerText(),original)
    console.log('PASS C02 collapsed assistant with no manual skill')
    await run(true,0)
    await page.keyboard.insertText('人工保留。')
    await card.getByText(/原句已变化/).waitFor()
    assert.equal(await card.getByText('采用').count(),0)
    await card.getByText('关闭',{exact:true}).click()
    assert.equal(await editor.innerText(),original.replace(sentence,'人工保留。'))
    await page.keyboard.press('Control+z')
    await editor.getByText(paragraph,{exact:false}).first().waitFor()
    await frame.locator('.ai-rail').click()
    console.log('PASS hand edit invalidates the suggestion')
  }
  const plus=frame.locator('.ai-plus-btn:visible').first()
  await plus.click()
  const root=frame.locator('.ai-plus-item:not(.ai-plus-manage)')
  if(await root.count())await root.last().click()
  await frame.locator('.ai-plus-skill').filter({hasText:'审阅修改'}).first().click()
  await page.keyboard.press('Escape')
  await frame.locator('.ai-panel-collapse').click()
  await frame.locator('.ai-dock.collapsed').waitFor({state:'attached'})
  await run(true,1)
  const count=(await probes()).length
  await card.getByText('采用').click()
  await editor.getByText(suggestion,{exact:false}).first().waitFor()
  assert.equal(await editor.innerText(),original.replace(sentence,suggestion))
  assert.equal((await probes()).length,count)
  await page.keyboard.press('Control+z')
  await editor.getByText(paragraph,{exact:false}).first().waitFor()
  assert.equal(await editor.innerText(),original)
  assert.deepEqual(await Promise.all(files.map(digest)),expected)
  console.log('PASS E01 C02 B02 D03 collapsed assistant, apply once, undo once, both originals intact')
  await page.keyboard.press('Control+y')
  await editor.getByText(suggestion,{exact:false}).first().waitFor()
  const saved=join(out,'cowriting-'+randomUUID()+'.docx')
  const click=fileAction(page)
  await Promise.all([click('另存为'),nativePicker(saved)])
  await page.getByText('未保存',{exact:true}).waitFor({state:'hidden'})
  const sha=await digest(saved)
  await click('新建')
  await frame.locator('.zx-minutes').waitFor({state:'detached'})
  await goHome(page)
  await home.getByRole('button',{name:'最近文件',exact:true}).click()
  await home.locator('.zx-file').filter({hasText:basename(saved)}).click()
  await editor.getByText(suggestion,{exact:false}).first().waitFor()
  assert.ok((await editor.innerText()).includes(paragraph.replace(sentence,suggestion)))
  assert.equal(await digest(saved),sha)
  console.log('PASS native save as, fresh document and reopen SHA256',sha)
}
