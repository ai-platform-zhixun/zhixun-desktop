import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {bookSample,measureBookSample} from './slides-long-fixture.mjs'
import {createRequire} from 'node:module'
import {join,resolve} from 'node:path'
import {nativePicker} from './history-test.mjs'
import {fileAction,goHome} from './office-actions.mjs'

const zip=createRequire(resolve(import.meta.dirname,'../../../../KnowWork-research/GenOffice-KW/package.json'))('jszip')
const brief='请从空白文稿直接制作一份完整的 4 页中文 PPT《青禾书店会员日复盘》，给店长开会用。以下是虚构的测试数据。到店 320 人，购买 128 人，购买转化率 40%，新会员 36 人。下月由店长负责试行预约取书。请自行规划大纲，包含封面、数据、发现与下一步行动。只使用上述事实和可编辑文字、图形。白底墨绿，重点数字醒目。不联网、不用图片，不需要提问或确认。'

/** Runs against the packaged editor and the host model. Only UI actions drive generation. */
export async function verifyCompleteDeck({page,out}){
  await mkdir(out,{recursive:true})
  const frame=page.frameLocator('.zx-slides-frame')
  const bar=page.locator('.zx-slides')
  const title=bar.locator('.zx-book-title')
  const status=frame.locator('.zx-slide-activity')
  const cards=frame.locator('.deck-progress-card')
  const click=fileAction(page)
  const name='slides-'+Date.now()+'.pptx'
  const target=join(out,name)
  const capture=async (locator,step)=>{
    const clip=await locator.boundingBox({timeout:2500})
    if(clip)await page.screenshot({clip,path:join(out,name+'-'+step+'.png'),scale:'css',timeout:5000})
  }
  await title.filter({hasText:'1 / 1'}).waitFor({timeout:30000})
  assert.equal(await frame.locator('.ai-msg-user').count(),0)
  const composer=frame.locator('.ai-dock textarea:visible').first()
  const group=process.argv.includes('--group')
  const count=Number(process.argv.find(arg=>arg.startsWith('--pages='))?.slice(8)??4)
  const sample=count===4?null:bookSample(count)
  if(sample)assert.ok(group,'Long report tests use the default group template')
  await composer.fill(sample?.prompt??(group?brief.replace('白底墨绿，','').replace('、不用图片',''):brief))
  const timeline=[]
  const start=Date.now()
  const seconds=()=>Math.round((Date.now()-start)/1000)
  await composer.press('Enter')
  await status.waitFor()
  console.log('Started real model in blank PPT',name)
  const screenshots=new Set()
  let previous='',printed=-20
  while(await status.isVisible()||await title.locator('[data-zx-writing]').isVisible()){
    assert.ok(seconds()<1800,'Acceptance exceeded 30 minutes')
    if(await frame.locator('.ai-clarify-chip').isVisible())throw Error('Brief was complete but model asked for clarification')
    const current=(await status.allInnerTexts()).join(' ').replaceAll('\n',' ')
    const phase=(await status.locator('strong').allInnerTexts()).join(' ')
    if(current&&(previous!==phase||seconds()-printed>=20)){
      console.log(seconds()+'s',current)
      timeline.push({ms:Date.now()-start,current})
      previous=phase
      printed=seconds()
    }
    const step=phase.includes('版式')?'layout':phase.includes('规划整份')||phase.includes('大纲')?'outline':phase.includes('事实校验')||phase.includes('制作幻灯片')?'pages':phase.includes('风格')?'style':''
    if(step&&!screenshots.has(step)){
      screenshots.add(step)
      await capture(group?frame.locator('.ai-dock'):status,step)
    }
    await page.waitForTimeout(550)
  }
  await title.locator('[data-zx-writing]').waitFor({state:'hidden'})
  const deck=(await cards.allInnerTexts()).join(' ')
  const elapsedMs=Date.now()-start
  const reply=(await frame.locator('.ai-msg-assistant').last().innerText()).slice(-240)
  console.log('Reply',reply)
  console.log('Finished',seconds()+'s',deck.slice(-400),await frame.locator('.ai-msg-error').allInnerTexts())
  assert.equal(await frame.locator('.ai-msg-error').count(),0)
  assert.ok(await cards.count()>0,'No generation card')
  await title.filter({hasText:' / '+count}).waitFor({timeout:5000})
  await title.getByText('未保存').waitFor()
  await capture(cards.last(),'result')
  if(group)await capture(frame.locator('.ai-dock'),'completed')
  await Promise.all([click('另存为'),nativePicker(target)])
  await bar.getByRole('status').filter({hasText:'已保存'}).waitFor()
  await title.filter({hasText:name}).waitFor()
  console.log('PASS native save as',target)
  const original=await readFile(target)
  const archive=await zip.loadAsync(original)
  const pages=archive.file(/^ppt\/slides\/slide\d+\.xml$/)
  assert.equal(pages.length,count)
  const ordered=Array.from({length:count},(_,i)=>archive.file('ppt/slides/slide'+(i+1)+'.xml'))
  const texts=[]
  for(const file of ordered){
    const xml=await file.async('string')
    const text=Array.from(xml.matchAll(/<a:t(?:\s[^>]*)?>([^<]+)<\/a:t>/g),m=>m[1]).join(' ')
    assert.ok(text.trim().length>4,file.name+' missing editable content')
    texts.push(text)
    console.log(file.name,text.slice(0,240))
  }
  const all=texts.join('').replace(/\s/g,'').replaceAll('％','%')
  if(group){
    assert.match(deck,/集团汇报模板/)
    assert.ok(deck.includes('已选定 '+count+' 页版式'))
    assert.doesNotMatch(all,/Slot\d+|汇报主题|小标题|说明关键进展|人工智能工作落实方案/)
    assert.ok(archive.file(/^ppt\/media\/.+/).length>0)
  }
  if(sample){
    const findings=measureBookSample(sample.records,texts)
    console.log('Coverage',JSON.stringify(findings))
    await writeFile(target+'.json',JSON.stringify({name,count,elapsedMs,timeline,reply,deck,sample,texts,findings},null,2))
  }else for(const keyword of ['青禾','320','128','40%','36','预约取书','店长'])assert.ok(all.includes(keyword),'Missing '+keyword)
  await click('新建')
  await title.filter({hasText:'1 / 1'}).waitFor()
  await goHome(page)
  await page.locator('.zx-docs .zx-file').filter({hasText:name}).click()
  await title.filter({hasText:'1 / '+count}).waitFor()
  await frame.locator('.ai-msg-user').filter({hasText:'青禾书店'}).first().waitFor()
  assert.deepEqual(await readFile(target),original)
  console.log('PASS full deck',count,'editable pages, recent reopen and conversation')
}
