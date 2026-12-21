import {join} from 'node:path'
import {verifyWordStart} from './word-start-test.mjs'
import assert from 'node:assert/strict'
import {goHome} from './office-actions.mjs'

export async function professionalHomes(page,app,out){
  const activate=async label=>page.locator('.zx-actions nav').getByText(label,{exact:true}).click()
  await page.locator('.zx-create:enabled').waitFor()
  if(process.argv.includes('--word-home')){
    // Upgrades can leave obsolete sample ids in the employee's existing favorites.
    if(!process.argv.includes('--first-visit')){
      await page.evaluate(()=>localStorage.setItem('zx-office.word-templates.v1',JSON.stringify({stars:['notice','minutes','annual'],mine:[]})))
    }
    await activate('文字')
    const home=page.locator('.wh-home')
    const click=name=>home.getByRole('button',{name,exact:true}).click()
    if(process.argv.includes('--first-visit')){
      await home.locator('.wh-quick button:enabled').first().waitFor()
      assert.equal(await home.locator('.wh-resume').count(),0)
      assert.equal(await home.locator('.wh-quick button').count(),3)
      assert.ok(await home.locator('.wh-quick .wh-paper').first().evaluate(p=>p.offsetHeight<=p.offsetWidth*1.45))
      assert.deepEqual(await home.locator('.wh-preview>span:last-child').allTextContents(),['技术架构委员会会议纪要','技术管理委员-开源引入模板'])
      await home.screenshot({path:join(out,'word-first-real-templates.png'),scale:'css'})
      await click('空白文档')
      const body=page.frameLocator('iframe.zx-office-frame:visible').locator('.ProseMirror').first()
      await body.waitFor()
      assert.equal((await body.innerText()).trim(),'')
      await verifyWordStart({page,out,home,click,body})
      return
    }
    for(const [width,scheme] of [[390,'light'],[610,'dark'],[1024,'dark'],[1440,'light']]){
      await app.evaluate(({BrowserWindow},width)=>BrowserWindow.getAllWindows()[0].setContentSize(width,880),width)
      await page.emulateMedia({colorScheme:scheme})
      await page.waitForTimeout(180)
      await home.screenshot({path:join(out,'word-home-'+width+'.png'),scale:'css'})
      assert.ok(await home.evaluate(el=>[el,...el.querySelectorAll('.zx-actions,.zx-scroll,.wh-quick button')].every(n=>n.scrollWidth<=n.clientWidth+1)),'overflow '+width)
      assert.equal(await home.locator('textarea').count(),0)
      if(width===390)assert.ok(await home.locator('.wh-preview>span:last-child').first().evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    }
    await click('我的收藏')
    assert.equal(await home.locator('.wh-preview').count(),0)
    await click('最近文件')
    await click('收藏 contract.docx')
    await click('模板中心')
    assert.equal(await home.locator('.wh-categories').count(),1)
    assert.deepEqual(await home.locator('.wh-preview>span:last-child').allTextContents(),['技术架构委员会会议纪要','技术管理委员-开源引入模板'])
    await home.getByLabel('搜索模板').fill('工作总结')
    await home.getByText('没有匹配的结果').waitFor()
    await home.getByLabel('搜索模板').fill('纪要')
    await click('收藏模板 技术架构委员会会议纪要')
    await click('我的收藏')
    assert.equal(await home.locator('.wh-preview').count(),1)
    assert.equal(await home.locator('.zx-file').count(),1)
    await click('我的模板')
    await click('新建个人模板')
    await home.getByLabel('模板名称').fill('合成周报')
    await home.getByLabel('正文与填写项').fill('# 合成周报\n本周工作')
    await click('保存模板')
    await activate('办公首页')
    await activate('文字')
    await click('我的模板')
    await click('合成周报')
    await click('删除模板')
    await click('确认删除')
    await home.locator('.wh-resume').click()
    await page.locator('.zx-filename').filter({hasText:'contract.docx'}).waitFor()
    await goHome(page)
    await home.locator('.wh-resume').getByText('刚刚').waitFor()
    await click('我的收藏')
    await home.locator('.wh-preview').click()
    await click('使用模板')
    const body=page.frameLocator('iframe.zx-office-frame:visible').locator('.ProseMirror').first()
    await body.getByText('【会议结论及意见】').waitFor()
    await goHome(page)
    await home.locator('.wh-resume').getByText('未保存').waitFor()
    await home.locator('.wh-resume').click()
    await body.getByText('【会议结论及意见】').waitFor()
    console.log('PASS Word gallery, filters, favorites, personal templates, resume, timestamp and editable draft')
    return
  }
  if(!process.argv.includes('--draft')){
    for(const [width,scheme] of [[610,'dark'],[1024,'light'],[1440,'dark']]){
      await app.evaluate(({BrowserWindow},width)=>BrowserWindow.getAllWindows()[0].setContentSize(width,820),width)
      await page.emulateMedia({colorScheme:scheme})
      for(const [index,label] of ['办公首页','文字','表格','演示','模板中心'].entries()){
        await activate(label)
        await page.waitForTimeout(130)
        assert.ok(await page.locator('.zx-scroll').evaluate(el=>el.scrollWidth<=el.clientWidth),'overflow '+width+' '+label)
        if(label==='表格'){
          const table=page.locator('.wh-gallery table').first()
          assert.equal(await table.evaluate(el=>getComputedStyle(el).color===getComputedStyle(el.closest('button')).color),true)
          const heights=await page.locator('.wh-gallery .wh-preview').evaluateAll(items=>items.map(el=>el.offsetHeight))
          assert.equal(new Set(heights).size,1,'Template heights at '+width+': '+heights)
        }
        await page.locator('.zx-start').screenshot({path:join(out,'tasks-'+width+'-'+index+'.png'),scale:'css'})
      }
    }
    await page.locator('.zx-modes').getByRole('button',{name:'文字',exact:true}).click()
    assert.equal(await page.locator('.zx-library button').count(),2)
    assert.equal(await page.locator('.zx-library .wh-minutes').count(),2)
    await page.getByLabel('搜索模板').fill('会议纪要')
    await page.locator('.zx-library button').click()
    await page.getByRole('dialog',{name:'模板预览'}).getByText('技术架构委员会会议纪要',{exact:true}).waitFor()
    await page.getByRole('button',{name:'取消',exact:true}).click()
    await activate('办公首页')
    await page.locator('.zx-card-docs').click()
    await page.locator('.wh-gallery').waitFor()
    assert.equal(await page.locator('.zx-start textarea').count(),0)
    await activate('表格')
    const sheets=page.locator('.zx-start')
    assert.match(await sheets.locator('.zx-brand-row strong').innerText(),/^X\s*Excel 工作台$/)
    assert.equal(await sheets.locator('.zx-brand-row .zx-doc-icon.sheets').count(),1)
    assert.equal(await sheets.locator('textarea,.zx-composer,[contenteditable=true]').count(),0)
    assert.equal(await sheets.locator('.wh-preview').count(),4)
    assert.equal(await sheets.locator('.wh-resume').count(),0)
    const button=name=>sheets.getByRole('button',{name,exact:true})
    await button('最近文件').click()
    assert.equal(await sheets.locator('.zx-file').count(),0)
    await button('模板中心').click()
    const search=sheets.getByRole('searchbox')
    await search.fill('对账')
    assert.equal(await sheets.locator('.wh-preview').count(),1)
    await button('收藏模板 收支对账表').click()
    await button('我的收藏').click()
    assert.equal(await sheets.locator('.wh-preview').count(),1)
    await sheets.locator('.wh-preview').click()
    await button('取消').click()
    await button('取消收藏模板 收支对账表').click()
    await button('模板中心').click()
    await button('空白工作簿').click()
    const frame=page.frameLocator('iframe.zx-sheets-frame:visible')
    const request=frame.locator('.ai-composer textarea:visible').first()
    await request.waitFor()
    const starters=frame.locator('.ai-chat-empty .ai-starter')
    await starters.first().waitFor({timeout:5000})
    await frame.locator('.ai-chat-empty').screenshot({path:join(out,'starters-blank.png'),scale:'css'})
    assert.equal(await frame.locator('.zx-sheet-prompts').count(),0)
    const labels=['制定本周工作计划','制作会议签到表','跟踪各部门材料报送情况','建立问题整改台账','把附件内容整理成表格']
    assert.deepEqual(await starters.allTextContents(),labels)
    for(const [index,phrase] of ['工作计划','会议签到','材料报送','问题整改','附件'].entries()){
      await starters.nth(index).click()
      assert.ok((await request.inputValue()).includes(phrase))
      assert.ok(await request.evaluate(el=>el===document.activeElement))
      assert.equal(await starters.count(),0)
      await request.fill('')
    }
    await request.fill('合成材料 0001')
    await goHome(page)
    for(const width of [610,1024,1440]){
      await app.evaluate(({BrowserWindow},width)=>BrowserWindow.getAllWindows()[0].setContentSize(width,820),width)
      await page.waitForTimeout(130)
      assert.equal(await sheets.locator('.zx-scroll').evaluate(el=>el.scrollWidth<=el.clientWidth),true,'resume overflow '+width)
      await sheets.locator('.wh-quick').screenshot({path:join(out,'sheets-active-'+width+'.png'),scale:'css'})
    }
    await sheets.locator('.wh-resume').click()
    assert.equal(await request.inputValue(),'合成材料 0001')
    await request.fill('')
    await goHome(page)
    await button('全部办公模板').click()
    await page.locator('.zx-library button').filter({hasText:'预算执行表'}).click()
    await button('使用模板').click()
    await request.waitFor()
    const book=page.frames().find(child=>child.url().includes('/sheets/'))
    assert.ok(book,'Missing Sheets editor frame')
    await book.waitForFunction(()=>Array.from(document.querySelectorAll('.ai-composer textarea')).some(el=>el.value.includes('预算执行表')))
    assert.match(await request.inputValue(),/^智能建表/)
    assert.doesNotMatch(await request.inputValue(),/研发|375/)
    assert.equal(await frame.locator('.ai-msg').count(),0)
    await goHome(page)
    await sheets.locator('.wh-quick').getByRole('button',{name:'经营指标月表',exact:true}).click()
    await book.waitForFunction(()=>Array.from(document.querySelectorAll('.ai-composer textarea')).some(el=>el.value.includes('经营指标月表')))
    assert.doesNotMatch(await request.inputValue(),/预算执行表|华东区|315/)
    assert.equal(await frame.locator('.ai-msg').count(),0)
    await request.fill('')
    await goHome(page)
    console.log('PASS Excel home, favorites, task examples, resume and template handoff')
    {
      const kind='slides'
      await activate('演示')
      const text='测试任务'+kind
      await page.getByLabel('任务要求').fill(text)
      await page.getByRole('button',{name:'进入编辑器',exact:true}).click()
      try{
        await page.locator('iframe.zx-office-frame:visible').waitFor({timeout:30000})
        const frame=page.frames().find(child=>child.url().includes('/'+kind+'/'))
        assert.ok(frame,'editor '+kind)
        await frame.waitForFunction(expected=>Array.from(document.querySelectorAll('textarea')).some(input=>input.value.includes(expected)&&input.offsetWidth>0),text,{timeout:9000})
        console.log('PASS task transfer',kind)
      }catch(error){
        console.log('home error',await page.locator('.zx-warning,.zx-office [role=status]').allTextContents(),kind)
        const sub=page.frames().find(child=>child.url().includes('/'+kind+'/'))
        if(sub)console.log('frame controls',await sub.locator('textarea').evaluateAll(nodes=>nodes.map(node=>[node.offsetWidth,node.value.length])))
        throw error
      }
      await goHome(page)
      assert.equal(await page.getByLabel('任务要求').inputValue(),text)
    }
  }
  await page.getByTitle('转入文档工作台').click()
  await page.getByText('创建 Word 草稿',{exact:true}).click()
  try{
    const frame=page.frameLocator('iframe.zx-office-frame:visible')
    await frame.locator('.ProseMirror').first().getByText('月度会议纪要').waitFor()
    await frame.locator('.ProseMirror').first().getByText('• 汇总区域业绩').waitFor()
    await page.locator('.zx-status').getByText('未保存',{exact:true}).waitFor()
  }catch(error){
    console.log('draft error',await page.locator('.zx-reply-dialog [role=alert],.zx-status').allTextContents())
    const doc=page.frames().find(f=>f.url().includes('/docs/'))
    if(doc)console.log('draft blocks',await doc.locator('.ProseMirror').evaluateAll(nodes=>nodes.map(el=>[el.offsetWidth,el.innerText.slice(0,100)])))
    throw error
  }
}
