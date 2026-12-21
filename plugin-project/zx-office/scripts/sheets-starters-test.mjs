import assert from 'node:assert/strict'
import {join} from 'node:path'
import {nativePicker} from './native-picker.mjs'

export async function verifyStarters({page,app,grid,frame,out,live,click}){
  const starters=frame.locator('.ai-starter')
  const blank=starters.filter({hasText:'制作会议签到表'})
  const data=starters.filter({hasText:'根据数据生成图表'})
  const draft=frame.locator('.ai-composer textarea:visible').first()
  const cell=async value=>grid.evaluate((_,value)=>{
    const a1=window.__genofficeDebug.univerAPI.getActiveWorkbook().getActiveSheet().getRange('A1')
    if(value==='style')a1.setBackground('#ffeecc')
    else if(value===null)a1.clearContent()
    else a1.setValue(value)
  },value)
  const shot=async(locator,name)=>locator.screenshot({path:join(out,'starters-'+name+'.png'),scale:'css'})
  await blank.waitFor({timeout:5000})
  await cell('style')
  await page.waitForTimeout(500)
  assert.ok(await blank.isVisible())
  for(const value of [0,'=1-1']){
    await cell(value)
    await data.waitFor({timeout:4000})
    await cell(null)
    await blank.waitFor({timeout:4000})
  }
  await grid.evaluate(()=>{
    const ws=window.__genofficeDebug.univerAPI.getActiveWorkbook().getActiveSheet()
    ws.getRange('A1:B3').setValues([['部门','已报送'],['一部',3],['二部',5]])
  })
  await data.waitFor({timeout:4000})
  assert.deepEqual(await starters.allTextContents(),['分析数据趋势和异常','核对数据和公式错误','清理重复和缺失数据','按类别汇总数据','根据数据生成图表'])
  for(const [index,pattern] of [/^只读分析/,/^只读核对/,/重复和缺失/,/分类|按类别/,/可编辑.*图表/].entries()){
    await starters.nth(index).click()
    assert.match(await draft.inputValue(),pattern)
    assert.equal(await starters.count(),0)
    assert.equal(await frame.locator('.ai-msg').count(),0)
    await draft.fill('')
  }
  for(const [colorScheme,width,height] of [['light',900,660],['dark',1366,860]]){
    await app.evaluate(({BrowserWindow},size)=>BrowserWindow.getAllWindows()[0].setContentSize(...size),[width,height])
    await page.emulateMedia({colorScheme})
    await page.waitForTimeout(400)
    assert.ok(await starters.evaluateAll(nodes=>nodes.every(el=>el.scrollWidth<=el.clientWidth)))
    await shot(frame.locator('.ai-chat-empty'),colorScheme)
    await starters.last().click()
    assert.match(await draft.inputValue(),/可编辑/)
    await draft.fill('')
  }
  const {x,y}=await grid.boundingBox()
  const drag=async end=>{
    await page.mouse.move(x+66,y+34)
    await page.mouse.down()
    await page.mouse.move(x+end,y+80,{steps:10})
    await page.mouse.up()
    await page.waitForTimeout(320)
  }
  const trigger=frame.locator('.ai-ask-trigger')
  await draft.fill('保留未发送草稿')
  await drag(240)
  await page.locator('.zx-book-title').getByText('A1:C3').waitFor()
  assert.equal(await trigger.count(),0)
  assert.equal(await draft.inputValue(),'保留未发送草稿')
  await draft.fill('')
  await page.waitForTimeout(400)
  await page.mouse.click(x+360,y+140)
  await page.waitForTimeout(200)
  await drag(149)
  await trigger.click({timeout:4000})
  assert.equal(await frame.locator('.ai-ask-pop-sub').innerText(),'A1:B3')
  const chips=frame.locator('.ai-ask-chip')
  const box=frame.locator('.ai-ask-pop-input')
  assert.deepEqual(await chips.allTextContents(),['AI 分析','AI 校验','AI 制图'])
  for(const [i,pattern] of [/^只读分析/,/^只读核对/,/选区.*可编辑.*图表/].entries()){
    await chips.nth(i).click()
    assert.match(await box.inputValue(),pattern)
    assert.equal(await frame.locator('.ai-msg').count(),0)
  }
  await shot(frame.locator('.ai-ask-pop'),'selection')
  if(live){
    const title=page.locator('.zx-book-title')
    const busy=title.getByText('智询处理中')
    await Promise.all([busy.waitFor(),frame.locator('.ai-ask-confirm').click()])
    await busy.waitFor({state:'hidden',timeout:180000})
    const rows=await grid.evaluate(()=>window.__genofficeDebug.univerAPI.getActiveWorkbook()
      .getSheets()[0].getRange('A1:B3').getValues())
    assert.deepEqual(rows,[['部门','已报送'],['一部',3],['二部',5]])
    const name='selection-chart-'+Date.now()+'.xlsx'
    await Promise.all([click('另存为'),nativePicker(join(out,name))])
    await title.filter({hasText:name}).waitFor()
    console.log('Saved selection chart request',name)
    const {requireKw}=await import('./dev-paths.mjs')
    const {readFile}=await import('node:fs/promises')
    const book=await requireKw('jszip').loadAsync(await readFile(join(out,name)))
    const charts=book.file(/^xl\/charts\/chart\d+\.xml$/)
    assert.equal(charts.length,1,'Expected a single native chart')
    const xml=await charts[0].async('string')
    assert.match(xml,/\$?A\$?2:\$?A\$?3/)
    assert.match(xml,/\$?B\$?2:\$?B\$?3/)
    console.log('PASS unmodified selection prompt, native chart and preserved A1:B3')
    return
  }
  await box.fill('手写要求')
  assert.equal(await frame.locator('.ai-ask-chip:disabled').count(),3)
  await frame.locator('.ai-ask-cancel').click()
  assert.equal(await draft.inputValue(),'')
  console.log('PASS style, zero, formula, clear, data, drafts, light/dark, selection and cancel')
}

// Send an unmodified starter in a clean workbook, after explicitly pressing Enter.
export async function verifyWeeklyPlan({page,frame,grid,out,click}){
  const title=page.locator('.zx-book-title')
  const draft=frame.locator('.ai-composer textarea:visible').first()
  await frame.locator('.ai-starter').filter({hasText:'制定本周工作计划'}).click()
  assert.match(await draft.inputValue(),/本周工作计划/)
  assert.equal(await frame.locator('.ai-msg').count(),0)
  await draft.press('Enter')
  const busy=title.getByText('智询处理中')
  await busy.waitFor()
  await busy.waitFor({state:'hidden',timeout:160000})
  const rows=await grid.evaluate(()=>window.__genofficeDebug.univerAPI.getActiveWorkbook()
    .getSheets().flatMap(ws=>ws.getRange('A1:L12').getValues()))
  const headers=rows.find(row=>row.join('').includes('负责人'))
  assert.ok(headers,'Missing weekly plan headers')
  assert.match(headers.join(' '),/工作事项.*负责人.*截止日期.*预期成果.*进展/)
  console.log('PASS weekly plan fields',headers.filter(Boolean))
  const name='weekly-'+Date.now()+'.xlsx'
  await Promise.all([click('另存为'),nativePicker(join(out,name))])
  await title.filter({hasText:name}).waitFor()
  console.log('PASS saved weekly plan',name)
}
