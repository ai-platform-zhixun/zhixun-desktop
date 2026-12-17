import assert from 'node:assert/strict'
import {resolve,join} from 'node:path'
import {nativePicker} from './history-test.mjs'
import {fileAction} from './office-actions.mjs'

export async function verifyGroup({page,out,app}){
  await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];w.setSkipTaskbar(true);w.setOpacity(0);w.showInactive()})
  const frame=page.frameLocator('.zx-slides-frame')
  const input=frame.locator('.ai-dock textarea:visible').first()
  const title=page.locator('.zx-slides .zx-book-title')
  await title.filter({hasText:'1 / 1'}).waitFor({timeout:30000})
  const picker=frame.getByRole('combobox',{name:'PPT 生成风格'})
  assert.equal(await picker.inputValue(),'auto')
  const reference=process.argv.find(s=>s.startsWith('--reference='))?.slice(12)
  const mode=process.argv.includes('--brand')?'brand':'free'
  if(reference){
    const file=frame.locator('input[aria-label="选择本地参考模板"]')
    await file.setInputFiles(resolve(reference))
    assert.equal(await picker.inputValue(),'reference')
  }else await picker.selectOption(mode)
  await input.evaluate(()=>{
    const listeners=new Set()
    window.addEventListener('zx-report-audit',e=>window.result=e.detail)
    Object.assign(window.slidesApi,{
      onAiStream(listener){listeners.add(listener);return ()=>listeners.delete(listener)},
      async aiStream({requestId,system,zxSlides}){
        if(!zxSlides||system.includes('青禾'))throw Error('Bad routing')
        const emit=c=>{for(const l of listeners)l({...c,requestId})}
        const i=Number(system.match(/只制作第(\d+)页/)?.[1])
        const titles=['区域服务会议','经营概述','核对事项','行动安排']
        const layout=system.includes('整稿渲染结果')?i:0
        const x=[50,50,350,640,100][layout],y=layout===4?480:174
        const data=i?{pages:[{text:[titles[i-1],'建议对照签收单与交付记录','建议复核登记时间']}],boxes:[[44,20,980,60,27],[x,y,562,99,22],[x,y+105,510,85,20]],shapes:[[x-8,y-10,580,208,'mist']]}:{titles}
        emit({type:'delta',text:JSON.stringify(data)})
        emit({type:'done'})
      }
    })
  })
  await input.fill('从空白文稿生成4页PPT《区域服务会议》，供例会讨论。')
  await input.press('Enter')
  try{
    await title.filter({hasText:/[1-4] \/ 4/}).waitFor({timeout:16000})
    const result=await input.evaluate(()=>window.result)
    assert.equal(result.checks.length,4)
    if(reference)assert.equal(result.selected.length,4)
    else{
      assert.equal(result.initial[2].similar,2)
      assert.equal(result.repairs,2)
      assert.equal(result.checks.filter(x=>x.similar).length,0)
    }
    console.log('PASS visual review',JSON.stringify(result))
    const name='slides-'+Date.now()+'.pptx'
    await Promise.all([fileAction(page)('另存为'),nativePicker(join(out,name))])
    await title.filter({hasText:name}).waitFor()
    console.log('PASS native PPT',name)
  }catch(e){
    console.log((await frame.locator('.ai-dock').innerText()).slice(-500))
    console.log(await input.evaluate(()=>window.result))
    throw e
  }
}
