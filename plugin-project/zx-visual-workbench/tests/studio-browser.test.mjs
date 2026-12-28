import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { verifyStudioFlow } from './studio-acceptance.mjs'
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
      const conversation = ({doc}) => <output data-conversation-doc={doc.id}
        data-version={doc.dataSources[0]?.dataset?.version}>{doc.dataSources[0]?.name}</output>
      createRoot(document.getElementById('root')).render(<WorkbenchGallery lang="zh" onOpenCanvas={() => {}}
        renderStudioConversation={conversation} useWorkspaceHistory={() => undefined} />)
    `,loader:'tsx',resolveDir:plugin},
    bundle:true,write:false,jsx:'automatic',
    nodePaths:[join(deps,'node_modules')],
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
    let table
    await page.route('**/*',async route=>{
      const url = new URL(route.request().url())
      if (url.pathname === '/studio') return route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="zh"><meta charset="utf-8">
        <style>body{margin:0;color-scheme:light;--dsh-font-family-text-default:Arial,sans-serif;
        --dsw-font-family:var(--dsh-font-family-text,var(--dsh-font-family-text-default)),var(--dsh-font-family-text-default)}
        body[data-ds-dark-theme]{color-scheme:dark;--dsw-alias-bg-base:#14161b;
        --dsw-alias-bg-layer-1:#1d2026;--dsw-alias-label-primary:#f5f5f8;--dsw-alias-label-secondary:#adb5c1}</style>
        <body><div id="root" style="height:100vh"></div></body></html>`})
      const action = url.pathname.split('/').at(-1)
      const body = route.request().postDataJSON()
      const json = result=>route.fulfill({json:{ok:true,...result}})
      if (action === 'gallery-workspace-state') return json({workspace:{id:'work',name:'数图工作区'}})
      if (action === 'gallery-workbenches-list') return json({artifacts:[]})
      if (action === 'projects-list') return json({projects:[...metas.values()]})
      if (action === 'project-get') return json({doc:docs.get(body.id)})
      if (action === 'local-table-keep') {
        table = {datasetId:'local-sample',version:'1a45b7',savedAt:'2026-12-14T01:30:00Z',
          name:body.name,rows:body.rows,fields:Object.keys(body.rows[0]),rowCount:body.rows.length,columnCount:2}
        return json({table})
      }
      if (action === 'tables-list') return json({tables:table ? [table] : []})
      if (action === 'tables-read') return json({table})
      if (action === 'local-table-remove') {
        table = undefined
        return json({})
      }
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
      await page.getByRole('heading',{name:'数图首页'}).waitFor()
    }
    await go()
    const action = (name,scope=page)=>scope.getByRole('button',{name,exact:true})
    const choice = page.getByRole('dialog')
    const data = page.getByRole('region',{name:'数据',exact:true})
    await action('制作一张图').click()
    if (capture) await page.locator('.zx-studio').screenshot({path:join(capture,'start.png')})
    await action('其他来源',data).click()
    await data.getByLabel('通用样例').waitFor()
    await action('我的数据',data).click()
    await data.getByText(/本机还没有保留/).waitFor()
    await data.getByLabel('上传表格').setInputFiles({
      name:'真实路径测试.csv',mimeType:'text/csv',buffer:Buffer.from('部门,在职人数\n研发,14\n运营,9\n'),
    })
    await action('保留到本机',data).click()
    await page.getByText(/已保留到/).waitFor()
    if (process.env.ZX_TABLE_CAPTURE) await data.screenshot({path:join(process.env.ZX_TABLE_CAPTURE,'kept.png')})
    await go()
    await action('制作一张图').click()
    await action('我的数据',data).click()
    const selected = data.getByRole('button',{name:/真实路径测试/})
    const conversation = page.locator('.zx-chart-chat [data-conversation-doc]')
    const draft = await conversation.getAttribute('data-conversation-doc')
    assert.ok(draft)
    assert.equal(await conversation.textContent(),'')
    await selected.waitFor()
    await page.setViewportSize({width:760,height:790})
    await page.emulateMedia({colorScheme:'dark'})
    await page.evaluate(()=>document.body.setAttribute('data-ds-dark-theme',''))
    await page.locator('.vw-gallery-shell[data-preview-theme=dark]').waitFor()
    assert.ok(await data.evaluate(node=>node.scrollWidth<=node.clientWidth+1))
    if (process.env.ZX_TABLE_CAPTURE) await data.screenshot({path:join(process.env.ZX_TABLE_CAPTURE,'browse.png')})
    await selected.click()
    await conversation.filter({hasText:table.name}).waitFor()
    assert.equal(await conversation.textContent(),table.name)
    await action('手工制图').click()
    await action('应用到图表').click()
    await page.locator('.zx-studio-stage .zx-panel-body svg').first().waitFor()
    assert.equal(await conversation.getAttribute('data-conversation-doc'),draft)
    assert.equal(await conversation.getAttribute('data-version'),table.version)
    assert.equal(await conversation.textContent(),table.name)
    if (capture) await page.locator('.zx-studio').screenshot({path:join(capture,'narrow.png')})
    assert.equal(imported,1)
    await action('更换数据',data).click()
    await action('我的数据',data).click()
    await action('移除',data).click()
    await action('取消',data).click()
    await action('移除',data).click()
    await action('确认移除',data).click()
    await data.getByText(/本机还没有保留/).waitFor()
    await action('收起',data).click()
    await page.locator('.zx-studio-stage .zx-panel-body svg').first().waitFor()
    await page.setViewportSize({width:1420,height:920})
    await page.emulateMedia({colorScheme:'light'})
    await go()
    const {board} = await verifyStudioFlow(page,{readWork:name=>[...docs.values()].find(doc=>doc.name === name),capture})
    assert.equal(imported,2)
    await go()
    const recent = page.locator('.vw-gallery-welcome')
    await recent.getByRole('searchbox').fill(board.name)
    await recent.locator(`[data-project-id="${board.id}"]`).click()
    await action('整体预览').waitFor()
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
