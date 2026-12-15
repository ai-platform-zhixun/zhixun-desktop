import assert from 'node:assert/strict'
import {join,resolve} from 'node:path'
import {copyFile,readFile,writeFile} from 'node:fs/promises'
import {createRequire} from 'node:module'

export async function copyReviewSample(out,file){
  if(!process.argv.includes('--fixture')){
    try {
      await copyFile(join(out,'人机同写-保留修订.docx'),file)
      console.log('Replaying saved coauthoring sample')
      return
    } catch(error){
      if(error.code!=='ENOENT')throw error
    }
  }
  const lab=resolve(import.meta.dirname,'../../../../KnowWork-research')
  const zip=createRequire(join(lab,'GenOffice-KW/package.json'))('jszip')
  const doc=await zip.loadAsync(await readFile(join(lab,'DualWriteLab/word-run-q6UhC4/original.docx')))
  const name='word/document.xml'
  const xml=await doc.file(name).async('string')
  const paragraphs=['交付验收细则','材料清单','到货检查','功能核验','异议记录','整改复核','签字归档','本次验收记录归档完毕。']
  const ins=(id,text)=>`<w:ins w:id="${id}" w:author="${id?'智询':'人工编辑'}" w:date="2026-12-15T09:30:00Z"><w:r><w:t>${text}</w:t></w:r></w:ins>`
  const body='<w:p><w:r><w:t>30 天内付款。</w:t></w:r>'+ins(0,'联系人为林经理。')+'</w:p>'+
    paragraphs.map((text,i)=>'<w:p>'+ins(i+1,text)+'</w:p>').join('')
  const fixture=xml.replace(/<w:body>[\s\S]*?(?=<w:sectPr[ >]|<\/w:body>)/,'<w:body>'+body)
  assert.notEqual(fixture,xml)
  doc.file(name,fixture)
  await writeFile(file,await doc.generateAsync({type:'nodebuffer'}))
  console.log('Using offline synthetic revision fixture')
}

export async function verifyReview({app,page,frame,editor,out,select=true}) {
  if(app)await app.evaluate(({BrowserWindow})=>{
    const win=BrowserWindow.getAllWindows()[0]
    win.setSkipTaskbar(true)
    win.setOpacity(0)
    win.showInactive()
  })
  const bubbles=frame.locator('.rev-bubble-ins')
  const layouts=app?[[1520,'light'],[1280,'dark'],[1024,'light']]:[[0,'desktop']]
  for(const [width,scheme] of layouts){
    if(app){
      await app.evaluate(({BrowserWindow},w)=>BrowserWindow.getAllWindows()[0].setContentSize(w,915),width)
      await page.emulateMedia({colorScheme:scheme})
      await frame.locator('html').evaluate((el,v)=>{el.dataset.theme=v},scheme)
    }
    await page.waitForTimeout(800)
    const body=await editor.innerText()
    const info=await bubbles.evaluateAll(nodes=>nodes.map(n=>{
      const rect=n.getBoundingClientRect()
      return {author:n.querySelector('.rev-bubble-author').innerText,time:n.querySelector('.rev-bubble-when').innerText,
        text:n.querySelector('.rev-bubble-text').textContent,top:rect.top,bottom:rect.bottom,left:rect.left,right:rect.right}
    }))
    const area=await frame.locator('.editor-scroll').boundingBox()
    const size=await editor.boundingBox()
    console.log(scheme,width,'count',info.length,'bounds',Math.round(area.width),Math.round(size.width),info.map(i=>Math.round(i.top)),info[0]?.right)
    await page.screenshot({path:join(out,(process.argv.includes('--fixture')?'fixture-':'review-')+scheme+'-'+width+'.png'),clip:{...area,height:Math.min(670,area.height)},scale:'css'})
    assert.equal(info.length,9)
    assert.equal(info.filter(i=>i.author==='智询').length,8)
    assert.equal(info[0].author,'人工编辑')
    assert.ok(info.every((v,i)=>v.time&&body.includes(v.text)&&(!i||info[i-1].bottom<=v.top)))
    assert.ok(await frame.locator('.comment-leaders path').count()>=9)
    const rect=await bubbles.first().boundingBox()
    assert.ok(rect.x+rect.width<=area.x+area.width+1&&rect.x>=size.x+size.width-1,'Right margin outside editor')
  }
  if(!select)return
  await bubbles.nth(1).click()
  assert.equal(await editor.evaluate(el=>el.ownerDocument.getSelection().toString()),'交付验收细则')
  if(app){
    await frame.getByText('审阅',{exact:true}).first().click()
    const display=frame.locator('button.rb-big').filter({hasText:'显示标记'}).first()
    const menuOption=label=>frame.locator('.layout-menu button').filter({hasText:label}).first()
    const choose=async label=>{
      const option=menuOption(label)
      if(!await option.isVisible())await display.click()
      await option.click()
    }
    await choose('插入和删除')
    await bubbles.first().waitFor({state:'detached'})
    await choose('插入和删除')
    await bubbles.nth(8).waitFor()
    await choose('以嵌入方式显示所有修订')
    await bubbles.first().waitFor({state:'detached'})
    await choose('在批注框中显示修订')
    await bubbles.nth(8).waitFor()
    await page.keyboard.press('Escape')
    console.log('PASS hide/show insertions, inline and margin display')
    for(const [needle,action] of [['交付验收细则','接受'],['归档完毕','拒绝']]){
      const target=bubbles.filter({hasText:needle})
      await target.click({button:'right'})
      const menu=frame.locator('.ctx-menu')
      await menu.waitFor()
      console.log('Review actions',(await menu.innerText()).split('\n').filter(t=>/接受|拒绝/.test(t)))
      await menu.getByText(new RegExp('^'+action)).first().click()
      await page.waitForTimeout(700)
      console.log('after',action,'marks',await editor.locator('.doc-ins').filter({hasText:needle}).count(),'bubbles',await bubbles.count(),'menu',await menu.count())
      await target.waitFor({state:'detached',timeout:2500})
      assert.equal((await editor.innerText()).includes(needle),action==='接受')
    }
    assert.equal(await bubbles.count(),7)
    assert.equal(await bubbles.filter({hasText:'人工编辑'}).count(),1)
    console.log('PASS accept heading and reject closing sentence on throwaway copy')
  }
  console.log('PASS nine anchored revisions, human and AI authors, timestamps, connectors and selection')
}
