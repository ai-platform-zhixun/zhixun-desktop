import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { buttonContrast, fixture } from './canvas-fixture.mjs'
import { echartsGLResolver } from '../scripts/echarts-gl-resolver.mjs'

const plugin = resolve(import.meta.dirname, '..')
const modules = resolve(plugin, '../../node_modules/.pnpm')
const require = createRequire(import.meta.url)
const executablePath = process.env.ZX_EDITOR_CHROMIUM
const capture = process.env.ZX_EDITOR_CAPTURE_DIR

test('D2 E1 E5 I1 Q1 V1 · editable copy, live ranking, evidence, linked detail, selective undo and reopen', {
  skip: !executablePath && 'Set ZX_EDITOR_CHROMIUM',
}, async () => {
  const { build } = require(join(modules,'esbuild@0.28.2/node_modules/esbuild'))
  const { chromium } = require(join(modules,'playwright@1.61.1/node_modules/playwright'))
  const script = (await build({plugins:[echartsGLResolver],stdin:{
    contents:`
      import {createRoot} from 'react-dom/client'
      import {App} from './src/client/app/App'
      import {CanvasTarget} from './src/client/CanvasConversation'
      import {VW_CSS} from './src/client/app/vw.css'
      import {makeT} from './src/client/i18n'
      import {publishWorkbenchOpen} from './src/client/sessionNavigation'
      import {registry} from './src/client/registry'
      import {runCanvasCommand} from './src/shared/canvasOperations'
      const style=document.createElement('style')
      style.textContent=VW_CSS
      document.head.append(style)
      window.fetch=async (url,init)=>{
        const body=JSON.parse(init.body)
        if(url.endsWith('session-artifact-save')){
          window.saved=body.doc
          return Response.json({ok:true,doc:body.doc,receipt:{sessionId:'s',artifactId:'kilns',revisionId:'v2',title:'生产质量'}})
        }
        return Response.json({ok:true,templates:[],projects:[]})
      }
      const root=createRoot(document.querySelector('#root'))
      window.openFixture=(doc,revisionId)=>publishWorkbenchOpen({doc,receipt:undefined,sessionId:'s',gallerySession:true,artifactId:'kilns',revisionId,canvasPageId:'p',title:'生产质量'})
      window.prepare=text=>{
        const {canvas,doc,pageId,selectedBlockIds}=window.current
        const result=runCanvasCommand(text,{doc,pageId,selectedIds:selectedBlockIds,recentIds:canvas.recentBlockIds,
          protectedIds:canvas.protectedBlockIds,components:registry.all(),filters:canvas.filters})
        return {...result,docId:doc.id,requestId:crypto.randomUUID(),pageId,revision:canvas.revision}
      }
      window.say=text=>{
        const result=window.prepare(text)
        window.current.canvas.onResult(result)
        return {kind:result.kind,message:result.message,preview:result.preview}
      }
      root.render(<App lang="zh" makeT={makeT} sessionContextKnown currentSessionId="s"
        renderGalleryConversation={(_,input)=>{
          window.current=input
          return <CanvasTarget lang="zh" ids={input.selectedBlockIds} doc={input.doc}
            pageId={input.pageId} onSelect={input.canvas.onSelect} />
        }} />)
    `,loader:'tsx',resolveDir:plugin},bundle:true,jsx:'automatic',write:false,
    nodePaths:[join(modules,'node_modules')],
    define:{'process.env.NODE_ENV':'"production"'}})).outputFiles[0].text
  const browser=await chromium.launch({executablePath})
  const errors=[]
  try {
    const page=await browser.newPage({viewport:{width:1440,height:900}})
    page.setDefaultTimeout(6000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('http://127.0.0.1/canvas',route=>route.fulfill({contentType:'text/html',body:
      '<!doctype html><meta charset="utf-8"><body style="margin:0"><div id="root" style="height:100vh"></div>'}))
    const open=async (doc,version)=>{
      await page.goto('http://127.0.0.1/canvas')
      await page.addScriptTag({content:script})
      await page.evaluate(([doc,id])=>window.openFixture(doc,id),[doc,version])
      await page.locator('[data-canvas-block=bar]').waitFor()
      const fold = page.getByRole('button',{name:'收起组件库',exact:true})
      if(await fold.isVisible()) await fold.click()
      const toggle=page.getByRole('button',{name:'AI 对话',exact:true})
      if(await toggle.getAttribute('aria-pressed')!=='true') await toggle.click()
    }
    const frame=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
    const say=async(text,kind='edit')=>{
      const result=await page.evaluate(text=>window.say(text),text)
      assert.equal(result.kind,kind,JSON.stringify({text,result}))
      await frame()
      return result
    }
    const block=id=>page.locator('[data-canvas-block='+id+']')
    const getBlock=id=>page.evaluate(id=>window.current.doc.pages[0].blocks.find(b=>b.id===id),id)
    await open(await fixture(),'v1')
    await block('bar').locator('svg text').filter({hasText:'3.00%'}).first().waitFor()
    await block('metric').getByText('5.04%',{exact:false}).first().waitFor()
    await block('bar').locator('[data-canvas-grip]').click()
    await say('横过来，按气泡率从高到低')
    assert.equal((await getBlock('bar')).props.orientation,'horizontal')
    await say('最高两个标红，其他保留')
    const highlighted=await getBlock('bar')
    assert.equal(highlighted.props.highlightTop,2)
    const colored=block('bar').locator('svg path[fill="'+highlighted.props.highlightColor+'"]')
    await colored.nth(1).waitFor()
    const resize=block('detail').locator('[data-canvas-resize=se]')
    const stale=await page.evaluate(()=>window.prepare('横过来'))
    const grip=await resize.boundingBox()
    await page.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2)
    await page.mouse.down()
    await page.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2+40,{steps:4})
    await page.mouse.up()
    await frame()
    const newHeight=(await getBlock('detail')).height
    assert.equal(newHeight,324)
    await page.evaluate(old=>window.current.canvas.onResult(old),stale)
    await frame()
    assert.equal((await getBlock('detail')).height,newHeight)
    await page.evaluate(()=>window.current.canvas.onSelect([]))
    await frame()
    await say('为什么1号炉是3%？','explain')
    await page.locator('.vw-dataset-evidence').filter({hasText:/30\s*\/\s*1000\s*=\s*3.00%/}).waitFor()
    assert.ok(await page.locator('.vw-chat-overlay').isVisible())
    const chatRect=await page.locator('.vw-chat-overlay').boundingBox()
    const evidenceRect=await page.locator('.vw-workspace-dock').boundingBox()
    assert.ok(chatRect.x+chatRect.width<=evidenceRect.x+1)
    const panel=page.getByRole('button',{name:'数据',exact:true})
    if(await panel.getAttribute('aria-pressed')==='true') await panel.click()
    await say('还有什么建议','review')
    await page.getByRole('button',{name:'点图筛选已有明细',exact:true}).click()
    await page.locator('.vw-generation-strip .vw-btn-primary').waitFor()
    await page.keyboard.press('Escape')
    await frame()
    assert.equal(await page.evaluate(()=>window.current.doc.interactions.length),0)
    const link=await say('点上面的炉号只筛下面的表，其他别动')
    assert.equal(link.preview,true)
    await page.locator('.vw-generation-strip .vw-btn-primary').click()
    await frame()
    const bars=block('bar').locator('svg path').filter({visible:true})
    const hitBar=async()=>{
      const point=await bars.evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect()).filter(r=>r.width>10&&r.height>8&&r.height<70)
        .sort((a,b)=>a.y-b.y).map(r=>({x:r.x+r.width/2,y:r.y+r.height/2})))
      assert.equal(point.length,4,JSON.stringify(point))
      await page.mouse.click(point[2].x,point[2].y)
      await frame()
    }
    await hitBar()
    const records=block('detail').locator('tbody tr')
    assert.equal(await records.count(),2)
    assert.equal(await page.evaluate(()=>window.current.canvas.filters.detail['炉号']),'1号炉')
    await say('上面改成从低到高，其他不动')
    assert.equal(await records.count(),2)
    assert.equal(await colored.count(),2)
    await say('只把刚才的红色恢复','restoreColor')
    assert.equal(await colored.count(),0)
    assert.equal((await getBlock('detail')).height,newHeight)
    assert.equal(await records.count(),2)
    await page.getByRole('button',{name:'撤销',exact:true}).click()
    assert.equal(await colored.count(),2)
    await page.getByRole('button',{name:'重做',exact:true}).click()
    assert.equal(await colored.count(),0)
    const probe = page.locator('.vw-chat-overlay').getByRole('button',{name:'清除',exact:true})
    const assertThemeContrast = async () => {
      // The foreground and background both transition when the host theme changes.
      await probe.evaluate(node=>Promise.all(node.getAnimations().map(animation=>animation.finished)))
      assert.ok(await probe.evaluate(buttonContrast) >= 4.5)
    }
    for(const [width,height] of [[1440,900],[1024,768],[1366,768]]){
      for(const scheme of ['dark','light']){
        await page.setViewportSize({width,height})
        await page.emulateMedia({colorScheme:scheme})
        await page.evaluate(theme=>{
          document.body.style.cssText=theme==='light'
            ? 'margin:0;color-scheme:light;--dsw-alias-bg-base:#fbfbfd;--dsw-alias-fill-l1:#f0f1f4;--dsw-alias-fill-l2:#e9ebf1;--dsw-alias-label-primary:#191a20;--dsw-alias-label-secondary:#4b515e;--dsw-alias-border-l1:#dbdce2;--dsw-alias-border-l2:#c8cbd4'
            : 'margin:0;color-scheme:dark'
        },scheme)
        await frame()
        assert.equal(await page.locator('.vw-workspace-header').evaluate(el=>getComputedStyle(el).backgroundColor),
          scheme==='light'?'rgb(251, 251, 253)':'rgb(25, 25, 26)')
        assert.ok(await page.locator('.vw-canvas-shell').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
        const scene = await page.locator('.vw-workspace-canvas').boundingBox()
        const metric = await block('metric').boundingBox()
        const chart = await block('bar').boundingBox()
        const toolbar = await page.locator('.vw-library-dock').boundingBox()
        assert.ok(toolbar.y + toolbar.height <= scene.y + 1)
        assert.ok(chart.x >= scene.x - 1 && chart.x + chart.width <= metric.x + 1)
        assert.ok(metric.x + metric.width <= scene.x + scene.width + 1, 'Resizing must keep the adjacent metric in view')
        await assertThemeContrast()
        if(capture) await page.locator('.vw-canvas-shell').screenshot({path:join(capture,'canvas-'+width+'-'+scheme+'.png')})
      }
    }
    // Some desktop themes supply the surface and ink without the fill aliases.
    await page.evaluate(() => {
      for(const level of ['l1','l2']) document.body.style.removeProperty('--dsw-alias-fill-'+level)
    })
    await assertThemeContrast()
    await page.setViewportSize({width:1440,height:900})
    await block('detail').getByTitle('清除联动筛选').click()
    await records.nth(7).waitFor()
    assert.deepEqual(await page.evaluate(()=>window.current.canvas.filters.detail),{})
    await page.getByRole('button',{name:'保存新版本',exact:true}).click()
    await page.waitForFunction(()=>window.saved&&!window.current.dirty)
    const saved=await page.evaluate(()=>window.saved)
    assert.equal(saved.interactions.length,1)
    assert.equal(saved.pages[0].blocks[0].binding.transforms.at(-1).order,'asc')
    await open(saved,'v2')
    await records.nth(7).waitFor()
    assert.equal(saved.dataSources[0].dataset.version,'v1')
    await hitBar()
    assert.equal(await records.count(),2)
    assert.equal((await getBlock('detail')).height,newHeight)
    const shortcuts=page.locator('.vw-insert-list button')
    assert.equal(await shortcuts.count(),6)
    const count=()=>page.evaluate(()=>window.current.doc.pages[0].blocks.length)
    await shortcuts.first().click()
    assert.equal(await count(),saved.pages[0].blocks.length+1)
    await page.getByRole('button',{name:'撤销',exact:true}).click()
    assert.equal(await count(),saved.pages[0].blocks.length)
    assert.equal(await records.count(),2)
    assert.deepEqual(errors,[])
  } catch(err) {
    assert.deepEqual(errors,[])
    throw err
  } finally { await browser.close() }
})
