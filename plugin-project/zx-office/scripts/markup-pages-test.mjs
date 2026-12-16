import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

// Only the disposable copy made by native-test is edited.
export async function prepareMarkupPages(file, JSZip) {
  const zip = await JSZip.loadAsync(await readFile(file))
  const path = 'word/document.xml'
  const original = await zip.file(path).async('string')
  const deletion = id => '<w:del w:id="'+id+'" w:author="智询" w:date="2026-12-16T01:00:00Z"><w:r><w:delText>旧稿</w:delText></w:r></w:del>'
  const line = '验收人员核对交付清单，确认产品数量和质量，并逐项记录验收结果。'
  const block = text => '<w:p><w:r><w:t>'+text+'</w:t></w:r></w:p>'
  const pages = '<w:p>'+deletion(1)+'</w:p>' +
    Array.from({length:60},(_,i)=>block('第'+(i+1)+'项　'+line)).join('') +
    block(line.repeat(105)) + '<w:p>'+deletion(2)+'</w:p>'
  assert.ok(original.includes('<w:sectPr>'))
  zip.file(path, original.replace('<w:sectPr>',pages+'<w:sectPr>')
    .replace('w:top="1440"','w:top="1620"').replace('w:bottom="1440"','w:bottom="1350"'))
  await writeFile(file, await zip.generateAsync({type:'nodebuffer'}))
}

export async function verifyMarkupPages({app,page,frame,editor,out}) {
  await frame.getByText('审阅',{exact:true}).first().click()
  await frame.locator('button.rb-big').filter({hasText:/^显示标记$/}).first().click()
  await frame.getByText('在批注框中显示修订',{exact:true}).click()
  await frame.locator('.markup-strip').first().waitFor()
  await frame.locator('.rev-bubble-del').nth(1).waitFor({state:'attached'})
  const failures = []
  for(const [theme,width,zoom] of [['dark',1410,100],['light',1100,70],['dark',1550,150]]) {
    await app.evaluate(({BrowserWindow},w)=>BrowserWindow.getAllWindows()[0].setContentSize(w,880),width)
    await frame.locator('html').evaluate((el,t)=>{el.dataset.theme=t;el.dataset.docTheme=t},theme)
    await page.emulateMedia({colorScheme:theme})
    await page.waitForTimeout(850)
    await frame.locator('input.zoom-slider').evaluate((el,z)=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,String(z))
      el.dispatchEvent(new Event('input',{bubbles:true}))
    },zoom)
    await page.waitForTimeout(700)
    assert.equal(await frame.locator('button.zoom-value').innerText(),zoom+'%')
    const result=await editor.evaluate((pm,scale)=>{
      const wrap=pm.closest('.page-wrap')
      const scroller=wrap.closest('.editor-scroll')
      const gaps=Array.from(pm.querySelectorAll('.page-gap:not(.page-gap-carry)'),gap=>{
        const rect=gap.getBoundingClientRect()
        const s=getComputedStyle(gap)
        return {top:rect.top+parseFloat(s.getPropertyValue('--gap-mb'))*scale,
          bottom:rect.bottom-parseFloat(s.getPropertyValue('--gap-mt'))*scale,
          inline:gap.classList.contains('page-gap-inline')}
      }).sort((a,b)=>a.top-b.top)
      const strips=Array.from(wrap.querySelectorAll('.markup-strip'),el=>el.getBoundingClientRect())
      const edges=gaps.map((gap,i)=>[gap.inline?'inline':'block',
        strips[i] ? Math.round((strips[i].bottom-gap.top)*100)/100 : null,
        strips[i+1] ? Math.round((strips[i+1].top-gap.bottom)*100)/100 : null])
      const rect=wrap.getBoundingClientRect()
      const box=scroller.getBoundingClientRect()
      scroller.scrollLeft=scroller.scrollWidth
      scroller.scrollTop+=(gaps[0].top+gaps[0].bottom-box.top-box.bottom)/2
      return {dark:!!pm.closest('.page-dark'),edges, pages:strips.length, first:strips[0].top-rect.top,last:strips.at(-1).bottom-rect.bottom}
    },zoom/100)
    console.log(theme,width,zoom,JSON.stringify(result))
    await page.waitForTimeout(350)
    const clip=await page.locator('iframe').boundingBox()
    const image=await app.evaluate(async({BrowserWindow},box)=>{
      const win=BrowserWindow.getAllWindows()[0]
      const area={x:Math.floor(box.x+box.width-640),y:Math.floor(box.y+box.height/2-190),width:620,height:490}
      await win.webContents.capturePage()
      return (await win.webContents.capturePage(area)).resize({width:760}).toPNG().toString('base64')
    },clip)
    await writeFile(join(out,'markup-pages-'+theme+'-'+zoom+'.png'),Buffer.from(image,'base64'))
    const {edges,pages,first,last}=result
    assert.equal(result.dark,theme==='dark')
    if(pages!==edges.length+1 || Math.max(Math.abs(first),Math.abs(last))>1 ||
      !['inline','block'].every(kind=>edges.some(([type])=>type===kind)) ||
      !edges.every(([,a,b])=>Math.abs(a)<=1 && Math.abs(b)<=1)) failures.push(result)
  }
  assert.equal(failures.length,0,'Expected every markup strip to match both paper edges within 1px')
  console.log('PASS markup paper at block and inline breaks')
}
