import {join} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {requireKw} from './dev-paths.mjs'
import {nativePicker} from './native-picker.mjs'

const cases=[
  ['按金额从高到低画横向排名',[['项目','金额'],['华东技术服务中心',22],['华北区域销售服务中心',41],['华南采购支持中心',36]],41],
  ['画一季度月度趋势，缺数要能看见',[['月份','新增'],['3月',40],['1月',10],['2月',null]],10],
  ['用面积图看累计交付量',[['月份','新增'],['1月',10],['2月',20],['3月',5]],10],
  ['画费用占比饼图',[['项目','费用'],['培训',30],['差旅',20],['材料',50]],30],
  ['用环形图表示预算使用情况',[['状态','预算'],['已用',70],['剩余',30],['总额',100]],70],
  ['画成本和工时散点图',[['成本（元）','工时（小时）'],[10,8],[30,2],[20,5],[40,null]],8],
  ['画两组评分雷达图',[['维度','组一','组二'],['质量',70,85],['交期',90,75],['服务',60,80]],70],
  ['用柱形和折线一起展示实收和完成率',[['月份','实收','目标'],['1月',80,100],['2月',150,300]],80],
]
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')

export async function insights({page,title,out,grid,click,ask,frame,app}){
  const run=async(text,errors=0)=>{
    console.log('Query',text)
    const {answer,receipt}=await ask(text,'insights')
    if(receipt.errors!==errors)console.log('Diagnostic',await grid.evaluate(()=>{
      const ws=window.__genofficeDebug.univerAPI.getActiveWorkbook().getSheets().at(-1)
      return [ws.getSheetName(),ws.getRange('A1:C5').getRawValues(),ws.getRange('A1:C5').getFormulas()]
    }))
    assert.equal(receipt.errors,errors,answer)
    return answer
  }
  const focus=async index=>{
    await grid.evaluate((_,i)=>{
      const book=window.__genofficeDebug.univerAPI.getActiveWorkbook()
      book.setActiveSheet(book.getSheets()[i])
    },index)
    await page.waitForTimeout(550)
  }
  const save=async prefix=>{
    const name=prefix+'-'+Date.now()+'.xlsx'
    const start=Date.now()
    await Promise.all([click('另存为'),nativePicker(join(out,name))])
    await title.filter({hasText:name}).waitFor({timeout:120000})
    await title.getByText('未保存',{exact:true}).waitFor({state:'hidden'})
    console.log('Saved',name,Date.now()-start)
    return join(out,name)
  }
  const edit=process.argv.find(arg=>arg.startsWith('--edit-plots='))
  if(edit){
    const file=edit.slice('--edit-plots='.length)
    assert.match(file,/^insights-[0-9]{13}\.xlsx$/)
    const path=join(out,file)
    const before=hash(await readFile(path))
    await Promise.all([click('打开'),nativePicker(path)])
    await title.filter({hasText:file}).waitFor()
    await page.locator('.zx-sheets fieldset:not([disabled])').waitFor()
    await focus(1)
    const chart=frame.locator('figure.xlsx-chart:visible').first()
    await chart.waitFor({timeout:18000})
    for(const colorScheme of ['light','dark']){
      await page.emulateMedia({colorScheme})
      for(const width of [610,1024,1440]){
        await app.evaluate(({BrowserWindow},width)=>BrowserWindow.getAllWindows()[0].setContentSize(width,870),width)
        await page.waitForTimeout(650)
        const box=await grid.boundingBox()
        const client=await page.evaluate(()=>innerWidth)
        console.log('Window',client,colorScheme,box?.width)
        assert.ok(box&&box.width>0)
        await page.screenshot({path:join(out,'rank-'+colorScheme+'-'+width+'.png'),scale:'css'})
      }
    }
    const order=await chart.evaluate(node=>[...node.querySelectorAll('svg text')].filter(t=>t.textContent.includes('中心')).map(t=>[t.textContent,t.getBoundingClientRect().top]).sort((a,b)=>a[1]-b[1]).map(a=>a[0]))
    assert.deepEqual(order,['华北区域销售服务中心','华南采购支持中心','华东技术服务中心'])
    await chart.hover({timeout:5000})
    await chart.locator('.chart-edit-button').click({timeout:5000})
    await chart.locator('.chart-editor-title').fill('排名前两项')
    await chart.locator('.chart-editor-type .gs-dd-btn').click()
    await frame.getByRole('option',{name:'柱形图',exact:true}).click({timeout:4500})
    const ranges=chart.locator('.chart-editor-range')
    await ranges.nth(0).fill('B2:B3')
    await ranges.nth(1).fill('A2:A3')
    await chart.locator('.chart-editor-apply').click()
    await title.getByText('未保存',{exact:true}).waitFor({timeout:7000})
    const target=await save('edited-chart')
    const archive=await requireKw('jszip').loadAsync(await readFile(target))
    const xml=await archive.file('xl/charts/chart1.xml').async('string')
    assert.match(xml,/排名前两项/)
    assert.match(xml,/barDir val="col"/)
    assert.match(xml,/\$B\$2:\$B\$3/)
    assert.equal(hash(await readFile(path)),before)
    console.log('PASS title, range, type edits and intact source')
    return
  }
  if(!process.argv.includes('--large-only')){
    await grid.evaluate((_,blocks)=>{
      const ws=window.__genofficeDebug.univerAPI.getActiveWorkbook().getActiveSheet()
      ws.setName('制图来源')
      blocks.forEach((values,i)=>ws.getRange(i*6,0,values.length,values[0].length).setValues(values))
    },cases.map(c=>c[1]))
    await title.getByText('未保存',{exact:true}).waitFor()
    await save('plots-input')
    await click('新建')
    await title.filter({hasText:'plots-input'}).waitFor({state:'hidden'})
    await click('最近工作簿')
    await page.locator('dialog .zx-file').filter({hasText:'plots-input'}).first().click()
    await title.filter({hasText:'plots-input'}).waitFor()
    await page.locator('.zx-sheets fieldset:not([disabled])').waitFor()
    for(const [i,[prompt,values,value]] of cases.entries()){
      if(i)await focus(0)
      const address='A'+(1+i*6)+':'+(values[0].length===2?'B':'C')+(i*6+values.length)
      await page.waitForTimeout(650)
      await grid.evaluate((_,address)=>{window.__genofficeDebug.univerAPI.getActiveWorkbook().getActiveSheet().getRange(address).activate()},address)
      await page.waitForTimeout(300)
      console.log('Scope',await title.innerText())
      await title.getByText(address,{exact:true}).waitFor({timeout:8000})
      if(process.argv.includes('--plot-guards')){
        const count=()=>grid.evaluate(()=>window.__genofficeDebug.univerAPI.getActiveWorkbook().getSheets().length)
        if(i===0){
          await run(prompt)
          assert.equal(await count(),2)
          await frame.locator('.ai-undo-btn').last().click({timeout:6000})
          for(let j=0;j<40&&(await count())!==1;j++)await page.waitForTimeout(150)
          assert.equal(await count(),1)
          console.log('PASS chart undo')
          continue
        }
        const [cell,value,reason]=i===3?['B21',-20,/负数/]:i===4?['B26',-70,/负数/]:
          i===6?['A39','交期（天）',/单位|尺度/]:i===7?['C44',0,/目标/]:[]
        if(!cell)continue
        await grid.evaluate((_,[cell,value])=>{
          window.__genofficeDebug.univerAPI.getActiveWorkbook().getActiveSheet().getRange(cell).setValue(value)
        },[cell,value])
        await page.waitForTimeout(450)
        assert.match(await run(prompt,1),reason)
        assert.equal(await count(),1)
        if(i===7){
          console.log('PASS negative values, inconsistent units and zero targets left no extra sheets')
          return
        }
        continue
      }
      const answer=await run(prompt)
      assert.match(answer,/插入图表/)
      const read=await grid.evaluate(()=>{
        const book=window.__genofficeDebug.univerAPI.getActiveWorkbook()
        return book.getActiveSheet().getRange('A1:C5').getRawValues()
      })
      assert.equal(read[1][1],value)
      console.log('PASS G0'+(i+2),JSON.stringify(read))
      await page.waitForTimeout(550)
      if(i>=6)await grid.evaluate(()=>{
        const book=window.__genofficeDebug.univerAPI.getActiveWorkbook()
        book.getActiveSheet().getRange('E1').activate()
      })
      const box=await grid.boundingBox()
      await page.screenshot({path:join(out,'insight-G0'+(i+2)+'.png'),clip:{x:box.x,y:box.y,width:Math.min(1150,box.width),height:Math.min(420,box.height)},scale:'css'})
    }
    await save('insights')
    await click('新建')
    await title.filter({hasText:'insights-'}).waitFor({state:'hidden'})
    await click('最近工作簿')
    await page.locator('dialog .zx-file').filter({hasText:'insights-'}).first().click()
    await title.filter({hasText:'insights-'}).waitFor()
    await page.locator('.zx-sheets fieldset:not([disabled])').waitFor()
    await focus(8)
    // A reopened sheet activates before lazy hydration and calculation settle.
    const deadline=Date.now()+20000
    let values
    do{
      values=await grid.evaluate(()=>window.__genofficeDebug.univerAPI.getActiveWorkbook().getActiveSheet().getRange('B2:C3').getRawValues())
      if(values.flat().every(v=>v!=null))break
      await page.waitForTimeout(160)
    }while(Date.now()<deadline)
    assert.deepEqual(values,[[80,0.8],[150,0.5]])
    console.log('PASS reopened combo')
    if(process.argv.includes('--plots-only'))return
  }
  for(const size of [60000,100000]){
    const stem=join(out,'large-'+size)
    const oracle=JSON.parse(await readFile(stem+'.json','utf8'))
    const name='large-'+size+'.xlsx'
    assert.equal(hash(await readFile(stem+'.xlsx')),oracle.sha256)
    // Sample the renderer's JS heap only. Native index and process RSS are separate.
    await grid.evaluate(()=>{
      const samples=[]
      const tick=()=>samples.push(performance.memory?.usedJSHeapSize??0)
      tick()
      window.zxHeap={samples,timer:setInterval(tick,250)}
    })
    const start=Date.now()
    await Promise.all([click('打开'),nativePicker(stem+'.xlsx')])
    await title.filter({hasText:name}).waitFor({timeout:90000})
    await page.locator('.zx-sheets fieldset:not([disabled])').waitFor({timeout:30000})
    console.log('File ready',size,Date.now()-start)
    await page.waitForTimeout(1200)
    const check=async(prompt,total)=>{
      const answer=await run(prompt)
      assert.ok(answer.includes('合计 '+total+'，'),answer)
    }
    await check('全表合计差异分钟',oracle.total)
    await check('仅华东',oracle.east)
    await check('仅三月',oracle.march)
    if(process.argv.includes('--interrupt-query')){
      // Stop an in-flight chunk before any result sheet may be created.
      const startDelayed=async()=>{
        await grid.evaluate(()=>{
          const api=window.desktopApi
          const read=api.readWorkbookRange
          const audit=window.sourceAudit
          audit.waiting=false
          api.readWorkbookRange=async request=>{
            api.readWorkbookRange=read
            audit.waiting=true
            await new Promise(resolve=>{audit.resume=resolve})
            return read.call(api,request)
          }
        })
        const pending=ask('绘制按日趋势','insights')
        await grid.evaluate(async()=>{
          const end=Date.now()+9000
          while(!window.sourceAudit.waiting){
            if(Date.now()>end)throw Error('Scan did not start')
            await new Promise(r=>setTimeout(r,50))
          }
        })
        return {pending}
      }
      const resume=()=>grid.evaluate(()=>window.sourceAudit.resume())
      const update=async value=>{
        await grid.evaluate((_,n)=>{
          const sheet=window.__genofficeDebug.univerAPI.getActiveWorkbook().getActiveSheet()
          sheet.getRange('I2').setValue(n)
        },value)
        await page.waitForTimeout(300)
      }
      const cancelled=await startDelayed()
      await frame.locator('.ai-stop-btn').first().click({timeout:5000})
      await resume()
      assert.equal((await cancelled.pending).receipt.changes,0)
      await title.getByText('智询处理中').waitFor({state:'hidden',timeout:8000})
      const raced=await startDelayed()
      await update(-57)
      await resume()
      const {receipt}=await raced.pending
      assert.equal(receipt.changes,0)
      assert.deepEqual(await grid.evaluate(()=>{
        const wb=window.__genofficeDebug.univerAPI.getActiveWorkbook()
        return [wb.getSheets().length,wb.getActiveSheet().getRange('I2').getRawValues()[0][0]]
      }),[2,-57])
      await check('全表合计差异分钟',oracle.total+20)
      assert.equal(hash(await readFile(stem+'.xlsx')),oracle.sha256)
      console.log('PASS cancelled scan, concurrent edit retained, unsaved delta and source digest')
      return
    }
    const path=stem+'-'+Date.now()+'.csv'
    const [message]=await Promise.all([run('导出本次差异'),nativePicker(path)])
    assert.ok(message.includes('匹配 '+oracle.count+' 行'))
    const content=(await readFile(path,'utf8')).replace(/^\uFEFF/,'').trimEnd()
    assert.equal(hash(content),oracle.csv)
    console.log('PASS CSV',size,oracle.count)
    assert.match(await run('绘制按日趋势'),/插入图表/)
    const daily=await grid.evaluate(()=>window.__genofficeDebug.univerAPI.getActiveWorkbook().getActiveSheet().getRange('A2:B32').getRawValues())
    assert.deepEqual(daily,oracle.daily)
    await focus(1)
    assert.match(await run('回看上次范围'),/考勤.*华东.*3月/)
    assert.match(await run('仅三月',1),/工作表|全表/)
    await check('全表合计差异分钟',999)
    await save('daily-'+size)
    assert.equal(hash(await readFile(stem+'.xlsx')),oracle.sha256)
    const peak=await grid.evaluate(()=>{
      if(!window.zxHeap)return 0
      clearInterval(window.zxHeap.timer)
      return Math.max(...window.zxHeap.samples)
    })
    console.log('Renderer heap sampled peak in bytes',size,peak)
    console.log('PASS full scan, follow-ups, daily chart and switch',size)
  }
}
