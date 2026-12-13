import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { echartsGLResolver } from '../scripts/echarts-gl-resolver.mjs'

const plugin = resolve(import.meta.dirname,'..')
const deps = resolve(plugin,'../../node_modules/.pnpm')
const require = createRequire(import.meta.url)
const executablePath = process.env.ZX_EDITOR_CHROMIUM
const capture = process.env.ZX_STUDIO_CAPTURE_DIR

test('studio imports a chart, reuses it in a linked group, and saves the board layout', {skip:!executablePath}, async () => {
  const {build} = require(join(deps,'esbuild@0.28.2/node_modules/esbuild'))
  const {chromium} = require(join(deps,'playwright@1.61.1/node_modules/playwright'))
  const [{text:script}] = (await build({
    plugins:[echartsGLResolver],
    stdin:{contents:`
      import { createRoot } from 'react-dom/client'
      import { WorkbenchGallery } from './src/client/app/WorkbenchGallery'
      createRoot(document.getElementById('root')).render(<WorkbenchGallery lang="zh" onOpenCanvas={() => {}} useWorkspaceHistory={() => undefined} />)
    `,loader:'tsx',resolveDir:plugin},
    bundle:true,write:false,jsx:'automatic',
    nodePaths:[join(deps,'react@18.3.1/node_modules'),join(deps,'react-dom@18.3.1_react@18.3.1/node_modules')],
    define:{'process.env.NODE_ENV':'"production"'},
  })).outputFiles
  const browser = await chromium.launch({executablePath})
  try {
    const page = await browser.newPage({viewport:{width:1420,height:920}})
    page.setDefaultTimeout(9000)
    const errors = []
    page.on('pageerror',error=>errors.push(error.message))
    const docs = new Map()
    const metas = new Map()
    let imported = 0
    await page.route('**/*',async route=>{
      const url = new URL(route.request().url())
      if (url.pathname === '/studio') return route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="zh"><meta charset="utf-8">
        <style>body{margin:0;color-scheme:light}body[data-ds-dark-theme]{color-scheme:dark;--dsw-alias-bg-base:#14161b;
        --dsw-alias-bg-layer-1:#1d2026;--dsw-alias-label-primary:#f5f5f8;--dsw-alias-label-secondary:#adb5c1}</style>
        <body><div id="root" style="height:100vh"></div></body></html>`})
      const action = url.pathname.split('/').at(-1)
      const body = route.request().postDataJSON()
      const json = result=>route.fulfill({json:{ok:true,...result}})
      if (action === 'gallery-workspace-state') return json({workspace:{id:'work',name:'数图工作区'}})
      if (action === 'gallery-workbenches-list') return json({artifacts:[]})
      if (action === 'projects-list') return json({projects:[...metas.values()]})
      if (action === 'project-get') return json({doc:docs.get(body.id)})
      if (action === 'project-data-import') {
        imported++
        assert.equal(body.name,'真实路径测试.csv')
        assert.equal(Buffer.from(body.contents,'base64').toString(),'部门,在职人数\n研发,14\n运营,9\n')
        return json({rows:[{部门:'研发',在职人数:14},{部门:'运营',在职人数:9}],fields:['部门','在职人数']})
      }
      if (action === 'project-save') {
        const doc = {...body.doc,updatedAt:new Date().toISOString()}
        const meta = {id:doc.id,name:doc.name,description:doc.description,updatedAt:doc.updatedAt,studioKind:doc.studio.kind,
          studioTemplate:doc.studio.template,assistantNote:doc.studio.assistantNote}
        docs.set(doc.id,doc)
        metas.set(doc.id,meta)
        return json({meta})
      }
      return route.abort()
    })
    const go = async () => {
      await page.goto('http://127.0.0.1/studio')
      await page.addScriptTag({content:script})
      await page.getByRole('heading',{name:'用图看数据'}).waitFor()
    }
    await go()
    const action = (name,scope=page)=>scope.getByRole('button',{name,exact:true})
    const choice = page.getByRole('dialog')
    await action('制作一张图').click()
    await action('选择数据').click()
    await choice.getByLabel('上传表格').setInputFiles({
      name:'真实路径测试.csv',mimeType:'text/csv',buffer:Buffer.from('部门,在职人数\n研发,14\n运营,9\n'),
    })
    await choice.locator('.zx-studio-data-source strong').getByText('真实路径测试.csv',{exact:true}).waitFor()
    await action('试算并预览',choice).click()
    await choice.getByRole('region',{name:'柱状图',exact:true}).waitFor()
    assert.ok(await choice.locator('.zx-panel-body svg').count() > 0)
    await action('确认添加',choice).click()
    assert.equal(imported,1)
    if (capture) await page.locator('.zx-studio').screenshot({path:join(capture,'chart-light.png')})
    await action('保存当前视图').click()
    await action('环形图').click()
    await action('保存当前视图').click()
    await action('保存到我的数图').click()
    await choice.getByLabel('名称',{exact:true}).fill('部门人数图')
    await choice.getByLabel('我的说明').fill('用于核对在职人数')
    await action('确认保存',choice).click()
    await page.getByRole('status').filter({hasText:'已保存到'}).waitFor()
    const chart = [...docs.values()].find(doc=>doc.studio.kind === 'chart')
    assert.equal(chart.studio.views.length,2)
    assert.deepEqual(chart.dataSources[0].rows,[{部门:'研发',在职人数:14},{部门:'运营',在职人数:9}])
    assert.equal(chart.description,'用于核对在职人数')
    await page.locator('.vw-gallery-home').click()
    await action('制作一组图').click()
    await action('左右双图').click()
    for (let index = 0; index < 2; index++) {
      await action('从我的数图选图或图组').click()
      await action('部门人数图',choice).click()
      await action('确认添加',choice).click()
    }
    await action('数据联动').click()
    await choice.getByLabel('来源图').selectOption({index:1})
    await choice.getByLabel('目标图').selectOption({index:2})
    await action('启用联动',choice).click()
    await action('保存到我的数图').click()
    await choice.getByLabel('名称',{exact:true}).fill('部门图组')
    await action('确认保存',choice).click()
    await page.getByRole('status').filter({hasText:'已保存到'}).waitFor()
    const group = [...docs.values()].find(doc=>doc.studio.kind === 'group')
    assert.equal(group.pages[0].blocks.length,2)
    assert.equal(group.interactions[0].action.field,'部门')
    await page.locator('.vw-gallery-home').click()
    await action('制作一个看板').click()
    assert.equal(await page.locator('.zx-studio-template-grid button').count(),9)
    await action('用图组模板快速搭建').click()
    await choice.getByRole('checkbox',{name:'左右双图',exact:true}).check()
    await action('应用布局',choice).click()
    await action('从我的数图选图或图组').click()
    await action('部门图组',choice).click()
    await choice.locator('.zx-panel').nth(1).waitFor()
    await action('确认添加',choice).click()
    await action('从我的数图选图或图组').click()
    await action('部门人数图',choice).click()
    await action('确认添加',choice).click()
    await action('整体预览').click()
    await choice.locator('.zx-panel').nth(2).waitFor()
    if (capture) await choice.screenshot({path:join(capture,'board-light.png')})
    await page.keyboard.press('Escape')
    await action('布局编辑器').click()
    const layout = page.locator('.zx-studio-layout')
    const grips = layout.locator('.zx-infinite-grip')
    await grips.first().click()
    await action('选中整个图组',layout).click()
    await layout.getByRole('status').filter({hasText:'已选中 2 个组件'}).waitFor()
    const props = grip => grip.locator('xpath=ancestor::*[@data-canvas-block]').evaluate(node=>({x:parseInt(node.style.left,10),y:parseInt(node.style.top,10)}))
    const original = await Promise.all([props(grips.nth(0)),props(grips.nth(1))])
    const grip = await grips.first().boundingBox()
    await page.mouse.move(grip.x + grip.width / 2,grip.y + grip.height / 2)
    await page.mouse.down()
    await page.mouse.move(grip.x + grip.width / 2 + 20,grip.y + grip.height / 2 + 14,{steps:5})
    await page.mouse.up()
    const moved = await Promise.all([props(grips.nth(0)),props(grips.nth(1))])
    assert.ok(moved[0].x > original[0].x)
    assert.equal(moved[0].x - original[0].x,moved[1].x - original[1].x)
    await action('锁定组件',layout).click()
    assert.equal(await grips.count(),2)
    assert.equal(await layout.getByLabel('横向位置').isDisabled(),true)
    await action('解锁组件',layout).click()
    if (capture) await layout.screenshot({path:join(capture,'layout-light.png')})
    await layout.getByLabel('横向位置').fill('37')
    await action('应用尺寸',layout).click()
    await action('保存到我的数图').click()
    await choice.getByLabel('名称',{exact:true}).fill('人力看板')
    await action('确认保存',choice).click()
    await page.getByRole('status').filter({hasText:'已保存到'}).waitFor()
    const board = [...docs.values()].find(doc=>doc.studio.kind === 'board')
    assert.ok(board.pages[0].blocks.some(block=>block.x === 37))
    assert.equal(board.interactions.length,1)
    assert.equal(board.pages[0].blocks.length,3)
    await go()
    await action('看板',page.locator('.vw-gallery-side-nav')).click()
    await page.getByRole('heading',{name:'人力看板',exact:true}).waitFor()
    await page.setViewportSize({width:560,height:820})
    await page.emulateMedia({colorScheme:'dark'})
    await page.evaluate(()=>document.body.setAttribute('data-ds-dark-theme',''))
    await page.locator('.vw-gallery-shell[data-preview-theme=dark]').waitFor()
    assert.ok(await page.locator('.vw-gallery-main').evaluate(node=>node.scrollWidth <= node.clientWidth + 1))
    await action('继续编辑',page.locator(`[data-project-id="${board.id}"]`)).click()
    await action('整体预览').click()
    await choice.locator('.zx-panel').nth(2).waitFor()
    assert.ok(await choice.evaluate(node=>node.getBoundingClientRect().width < window.innerWidth))
    assert.equal(await choice.evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(29, 32, 38)')
    assert.equal(await choice.locator('.zx-panel').first().evaluate(node=>getComputedStyle(node).backgroundColor) === 'rgb(255, 255, 255)',false)
    if (capture) await choice.screenshot({path:join(capture,'board-dark.png')})
    assert.deepEqual(errors,[])
  } finally { await browser.close() }
})
