import { echartsGLResolver } from '../scripts/echarts-gl-resolver.mjs'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

const plugin = resolve(import.meta.dirname, '..')
const modules = resolve(plugin, '../../node_modules/.pnpm')
const require = createRequire(import.meta.url)
const executablePath = process.env.ZX_EDITOR_CHROMIUM
const screenshotDir = process.env.ZX_EDITOR_CAPTURE_DIR

async function nextPaint(page) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
}

async function settleOverlay(page, overlay) {
  await nextPaint(page)
  await overlay.evaluate(node => Promise.all(node.getAnimations().map(animation => animation.finished.catch(() => {}))))
}

async function assertEditableCanvas(page, canvas) {
  const view = canvas.getByRole('group', { name: '画布视图', exact: true })
  const scene = canvas.locator('.zx-infinite-scene')
  const scale = () => scene.evaluate(node => new DOMMatrixReadOnly(getComputedStyle(node).transform).m11)
  const zoomIn = view.getByRole('button', { name: '放大', exact: true })
  const reset = view.getByRole('button', { name: '重置视图', exact: true })
  const initialScale = await scale()
  await zoomIn.focus()
  await page.keyboard.press('Enter')
  await nextPaint(page)
  assert.ok(await scale() > initialScale, 'The canvas zoom control works from the keyboard')
  await reset.click()
  await nextPaint(page)
  assert.equal(await scale(), initialScale, 'Reset restores the initial zoom')

  const block = scene.locator('[data-canvas-block]').first()
  const handle = block.locator('[data-canvas-handle]')
  const position = await block.boundingBox()
  const grip = await handle.boundingBox()
  assert.ok(position && grip)
  const x = grip.x + grip.width / 2
  const y = grip.y + grip.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  try {
    await page.mouse.move(x + 56, y + 40, { steps: 6 })
  } finally {
    await page.mouse.up()
  }
  await nextPaint(page)
  const moved = await block.boundingBox()
  assert.ok(moved && moved.x >= position.x + 32 && moved.y >= position.y + 24, 'Dragging the component header moves the component on the canvas')
}

test('the component tabs, canvas and session revision save work through the editor UI', {
  skip: executablePath ? false : 'Set ZX_EDITOR_CHROMIUM to an installed Chromium executable',
}, async () => {
  const { build } = require(join(modules, 'esbuild@0.28.2/node_modules/esbuild'))
  const { chromium } = require(join(modules, 'playwright@1.61.1/node_modules/playwright'))
  const script = (await build({
    plugins: [echartsGLResolver],
    stdin: {
      contents: `
        import { createRoot } from 'react-dom/client'
        import { App } from './src/client/app/App'
        import { VW_CSS } from './src/client/app/vw.css'
        import { makeT } from './src/client/i18n'
        import { publishWorkbenchOpen } from './src/client/sessionNavigation'
        const style = document.createElement('style')
        style.textContent = VW_CSS
        document.head.append(style)
        window.publishWorkbenchOpen = publishWorkbenchOpen
        window.requests = []
        window.fetch = async (url, init) => {
          const body = JSON.parse(init.body)
          window.requests.push({url, body})
          if (url.endsWith('session-artifact-save') && body.artifactId === 'result-2') {
            return Response.json({ok:false,error:{code:'zx-visual-workbench/revision-conflict',message:'此成果已有新版本。'}})
          }
          if (url.endsWith('session-artifact-fork')) {
            return Response.json({ok:true,doc:{...body.doc,id:'fork-1'},receipt:{
              sessionId:body.sessionId,artifactId:'fork-1',revisionId:'first-fork-revision',title:body.doc.name,
            }})
          }
          if (url.endsWith('templates-list')) return Response.json({ok:true, templates:[{id:'group-1',name:'页面 1',kind:'group'}]})
          if (url.endsWith('projects-list')) return Response.json({ok:true, projects:[]})
          if (url.endsWith('session-artifacts-list')) return Response.json({ok:true, artifacts:[
            {sessionId:body.sessionId,artifactId:'result-2',
              revisionId:window.requests.some(entry => entry.url.endsWith('session-artifact-save') && entry.body.artifactId === 'result-2') ? 'rel-2-latest' : 'rel-2-current',
              title:'第二份会话成果'},
          ]})
          if (url.endsWith('session-artifact-get')) {
            const source = window.requests.find(entry => entry.url.endsWith('template-save')).body.doc
            const title = '第二份会话成果'
            return Response.json({ok:true,doc:{...source,id:body.artifactId,name:title},receipt:{...body,title}})
          }
          if (url.endsWith('templates-seed')) {
            const template = window.requests.find(entry => entry.url.endsWith('template-save')).body.doc
            const dataSources = template.dataSources.map(source => ({...source, rows:[]}))
            return Response.json({ok:true,doc:{...template,dataSources}})
          }
          return Response.json(url.endsWith('session-artifact-save')
            ? {ok:true, doc:body.doc, receipt:{sessionId:body.sessionId, artifactId:body.artifactId, revisionId:'revision-new', title:body.doc.name}}
            : url.endsWith('template-save') ? {ok:true, template:{id:'group-1',name:body.name,kind:body.kind}}
            : {ok:true,meta:{id:body.doc?.id}})
        }
        const root = createRoot(document.getElementById('app'))
        window.renderWorkbench = sessionId => root.render(<App lang="zh" makeT={makeT} currentSessionId={sessionId}
          sessionContextKnown={sessionId !== undefined}
          renderProjectConversation={() => <div aria-label="项目会话">内嵌会话</div>} />)
        window.renderWorkbench()
      `,
      loader: 'tsx',
      resolveDir: plugin,
    },
    bundle: true,
    jsx: 'automatic',
    write: false,
    nodePaths: [join(modules, 'react@18.3.1/node_modules'), join(modules, 'react-dom@18.3.1_react@18.3.1/node_modules')],
    define: { 'process.env.NODE_ENV': '"production"' },
  })).outputFiles[0].text
  const browser = await chromium.launch({ executablePath })
  try {
    const page = await browser.newPage({ viewport: { width: 1160, height: 880 } })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.route('http://127.0.0.1/workbench-editor', route => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><meta charset="utf-8"><body style="margin:0;overflow:hidden"><div id="app" style="height:100vh"></div>',
    }))
    await page.goto('http://127.0.0.1/workbench-editor')
    await page.addScriptTag({ content: script })
    const dock = page.locator('.vw-library-dock')
    const library = page.getByRole('region', { name: '组件库', exact: true })
    const openLibrary = page.getByRole('button', { name: '展开组件库', exact: true })
    const closeLibrary = library.getByRole('button', { name: '收起组件库', exact: true })
    const openChat = page.getByRole('button', { name: 'AI 对话', exact: true })
    const chat = page.locator('.vw-chat-overlay')
    const stage = page.locator('.vw-workspace-stage')
    const canvas = page.locator('.vw-workspace-canvas')
    await canvas.waitFor()
    assert.equal(await canvas.evaluate(node => getComputedStyle(node).borderRadius), '0px')
    const canvasBounds = async () => {
      await nextPaint(page)
      return canvas.boundingBox()
    }
    await chat.waitFor({ state: 'hidden' })
    assert.notEqual(await stage.getAttribute('data-chat-open'), 'true')
    assert.equal(await openChat.getAttribute('aria-pressed'), 'false')
    assert.equal(await library.isVisible(), false)
    await openLibrary.click()
    await library.waitFor()
    assert.equal(await dock.getByRole('region', { name: '组件库' }).count(), 1)
    for (const [width, height] of [[1160, 880], [520, 680]]) {
      await page.setViewportSize({ width, height })
      await nextPaint(page)
      if (!await library.isVisible()) await openLibrary.click()
      await library.waitFor()
      await settleOverlay(page, library)
      const pickerBounds = await library.boundingBox()
      const expandedCanvas = await canvasBounds()
      assert.ok(pickerBounds.x >= 0 && pickerBounds.x + pickerBounds.width <= width)
      assert.ok(pickerBounds.width <= 423 && pickerBounds.y + pickerBounds.height <= height+1)
      const bars = library.getByRole('listitem').filter({ hasText: '柱状图' })
      await bars.locator('.vw-library-preview svg').first().waitFor()
      if (screenshotDir) await library.screenshot({ path: join(screenshotDir, `library-${width}.png`), scale: 'css' })
      await closeLibrary.click()
      await library.waitFor({ state: 'hidden' })
      await openLibrary.waitFor()
      const before = await canvasBounds()
      assert.deepEqual(expandedCanvas, before, 'Browsing components preserves the scene')
      const toolbar = await dock.boundingBox()
      assert.ok(toolbar.y + toolbar.height <= pickerBounds.y + 1)
      await page.getByRole('button', {name:'收起组件栏',exact:true}).click()
      assert.equal(await dock.isVisible(),false)
      assert.equal(await page.evaluate(()=>localStorage.getItem('zx-visual-workbench:insert-bar')),'collapsed')
      assert.equal(await page.locator('.vw-insert-toggle').evaluate(node=>node===document.activeElement),true)
      assert.ok((await canvasBounds()).height >= before.height + 25)
      await page.getByRole('button', {name:'组件栏',exact:true}).click()
      assert.deepEqual(await canvasBounds(),before)
      await openChat.click()
      await chat.waitFor()
      await settleOverlay(page, chat)
      assert.equal(await stage.getAttribute('data-chat-open'), 'true')
      const chatBounds = await chat.boundingBox()
      assert.ok(chatBounds.x <= 2, 'AI chat belongs on the left edge')
      assert.ok(chatBounds.x >= 0 && chatBounds.x + chatBounds.width <= width + 1)
      const editing = await canvasBounds()
      if (width > 820) {
        assert.ok(Math.abs(editing.x - chatBounds.x - chatBounds.width) < 2)
        assert.ok(editing.width >= 520)
      } else assert.deepEqual(editing, before)
      if (screenshotDir) await chat.screenshot({ path: join(screenshotDir, `ai-${width}.png`), scale: 'css' })
      await openChat.click()
      await page.locator('.vw-chat-overlay[aria-hidden="true"]').waitFor({ state: 'attached' })
      assert.notEqual(await stage.getAttribute('data-chat-open'), 'true')
      assert.deepEqual(await canvasBounds(), before)
    }
    await page.setViewportSize({ width: 1160, height: 880 })
    const fixedCanvas = await canvasBounds()
    const tools = page.getByRole('group', { name: '工作台布局操作' })
    for (const label of ['数据', '属性']) {
      const pane = tools.getByRole('button', { name: label, exact: true })
      await pane.click()
      assert.equal(await stage.getAttribute('data-dock'), label === '数据' ? 'bottom' : 'right')
      const changed = await canvasBounds()
      assert.ok(label === '数据' ? changed.height < fixedCanvas.height : changed.width < fixedCanvas.width)
      await pane.click()
      assert.equal(await stage.getAttribute('data-dock'), 'closed')
      assert.deepEqual(await canvasBounds(), fixedCanvas)
    }
    await openLibrary.click()
    await library.getByRole('searchbox').focus()
    await page.keyboard.press('Escape')
    await library.waitFor({state:'hidden'})
    await openLibrary.click()
    const charts = page.getByRole('tab', { name: '图表', exact: true })
    await charts.focus()
    await page.keyboard.press('ArrowRight')
    const tables = page.getByRole('tab', { name: '表格', exact: true })
    assert.equal(await tables.getAttribute('aria-selected'), 'true')
    assert.equal(await tables.evaluate(node => node === document.activeElement), true)
    await page.getByRole('searchbox').fill('definitely impossible component')
    await page.getByRole('status').getByText('未找到匹配的组件').waitFor()
    assert.equal(await page.getByRole('button', { name: '添加到画布' }).count(), 0)
    await library.getByRole('searchbox').fill('dsh-context.donut')
    await library.getByRole('button', { name: '添加到画布 · 环形图', exact: true }).click()
    assert.equal(await library.isVisible(), true, 'Adding a chart keeps the component library open')
    await closeLibrary.click()
    await library.waitFor({ state: 'hidden' })
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await page.getByRole('status').getByText('已保存', { exact: true }).waitFor()
    const initialBlock = await page.evaluate(() => window.requests.findLast(entry => entry.url.endsWith('project-save')).body.doc.pages[0].blocks[0])
    await assertEditableCanvas(page, canvas)
    await page.getByLabel('更多画布操作', { exact: true }).click()
    await page.getByRole('group', { name: '选中组件操作' }).waitFor()
    await page.getByRole('button', { name: '当前页存为组件组' }).click()
    await page.getByRole('button', { name: '确认', exact: true }).click()
    await page.getByRole('status').getByText('已保存到项目管理的模板库').waitFor()
    const stored = await page.evaluate(() => window.requests.find(entry => entry.url.endsWith('template-save')).body)
    assert.equal(stored.kind, 'group')
    assert.equal(stored.doc.pages[0].blocks.length, 1)
    assert.equal(stored.doc.pages[0].positioning, 'freeform')
    assert.ok(stored.doc.pages[0].blocks[0].x > initialBlock.x && stored.doc.pages[0].blocks[0].y > initialBlock.y,
      'The manually moved position is retained in the reusable group')
    assert.ok(stored.doc.dataSources[0].rows.length > 0)
    await page.getByRole('button', { name: '项目管理' }).click()
    await page.getByRole('button', { name: '应用到当前画布' }).click()
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await page.getByRole('status').getByText('已保存', { exact: true }).waitFor()
    const reapplied = await page.evaluate(() => window.requests.findLast(entry => entry.url.endsWith('project-save')).body.doc)
    assert.equal(reapplied.pages[0].blocks.length, 2)
    assert.notEqual(reapplied.pages[0].blocks[0].id, reapplied.pages[0].blocks[1].id)
    assert.equal(reapplied.dataSources.length, 1)
    await openLibrary.click()
    await library.getByRole('button', { name: '组合与模板', exact: true }).click()
    await library.getByRole('button', { name: '添加到画布 · 页面 1', exact: true }).click()
    await canvas.getByRole('region', { name: '环形图', exact: true }).nth(2).waitFor()
    assert.equal(await library.isVisible(), true, 'Applying a saved group keeps the component library open')
    await library.getByRole('button', { name: '组件', exact: true }).click()
    await closeLibrary.click()
    await page.getByRole('textbox', { name: '工作台名称' }).fill('待保存的工作台')
    const result = {
      sessionId: 'session-1', artifactId: 'result-1', revisionId: 'revision-1', title: '会话成果',
      doc: { ...stored.doc, id: 'result-1', name: '会话成果' },
    }
    await page.evaluate(result => window.publishWorkbenchOpen(result), result)
    await page.getByRole('dialog').waitFor()
    await page.getByRole('button', { name: '保留当前编辑' }).click()
    assert.notEqual(await page.getByRole('textbox', { name: '工作台名称' }).inputValue(), '会话成果')
    await page.evaluate(result => window.publishWorkbenchOpen(result), result)
    await page.getByRole('button', { name: '切换工作台' }).click()
    const donut = canvas.getByRole('region', { name: '环形图', exact: true })
    const legend = donut.locator('button.zx-donut-row').first()
    await legend.scrollIntoViewIfNeeded()
    const chartBounds = await donut.boundingBox()
    const beforeClick = await canvasBounds()
    const hit = await legend.boundingBox()
    await page.mouse.move(hit.x + hit.width / 2, hit.y + hit.height / 2)
    await page.mouse.down()
    try {
      assert.deepEqual(await canvasBounds(), beforeClick)
      assert.deepEqual(await donut.boundingBox(), chartBounds)
    } finally {
      await page.mouse.up()
    }
    assert.deepEqual(await canvasBounds(), beforeClick)
    assert.deepEqual(await donut.boundingBox(), chartBounds)
    assert.equal(await legend.getAttribute('aria-pressed'), 'true')
    if (screenshotDir) await donut.screenshot({ path: join(screenshotDir, 'canvas-chart.png'), scale: 'css' })
    await page.getByRole('button', { name: '保存新版本' }).click()
    await page.getByTitle('revision-new', { exact: true }).filter({ hasText: '会话成果版本' }).waitFor()
    const saved = await page.evaluate(() => window.requests.find(entry => entry.url.endsWith('session-artifact-save')).body)
    assert.equal(saved.revisionId, 'revision-1')
    assert.equal(saved.artifactId, 'result-1')
    assert.equal(saved.sessionId, 'session-1')
    await page.getByRole('textbox', { name: '工作台名称' }).fill('会话草稿')
    await page.getByRole('button', { name: '项目管理' }).click()
    await page.getByRole('region', { name: '当前会话成果' }).getByRole('button', { name: '第二份会话成果' }).click({ timeout: 3000 })
    await page.getByRole('dialog').waitFor()
    await page.getByRole('button', { name: '切换工作台' }).click()
    await page.getByTitle('rel-2-current', { exact: true }).filter({ hasText: '会话成果版本' }).waitFor()
    const history = await page.evaluate(() => window.requests.filter(entry => /session-artifacts?-/.test(entry.url)))
    assert.deepEqual(history.find(entry => entry.url.endsWith('session-artifacts-list')).body, { sessionId: 'session-1' })
    assert.deepEqual(history.find(entry => entry.url.endsWith('session-artifact-get')).body, {
      sessionId: 'session-1', artifactId: 'result-2', revisionId: 'rel-2-current',
    })
    await page.getByRole('textbox', { name: '工作台名称' }).fill('历史成果分支')
    await page.getByRole('button', { name: '保存新版本' }).click()
    await page.getByRole('button', { name: '打开最新版本' }).click()
    await page.getByRole('dialog').waitFor()
    await page.getByRole('button', { name: '保留当前编辑' }).click()
    await page.getByRole('button', { name: '另存为会话成果' }).click()
    await page.getByTitle('first-fork-revision', { exact: true }).filter({ hasText: '会话成果版本' }).waitFor()
    const fork = await page.evaluate(() => window.requests.find(entry => entry.url.endsWith('session-artifact-fork')).body)
    assert.equal(fork.doc.name, '历史成果分支')
    assert.equal(fork.revisionId, 'rel-2-current')
    await page.evaluate(() => window.renderWorkbench('session-b'))
    await page.getByRole('button', { name: '工作台画布' }).click()
    assert.notEqual(await page.getByRole('textbox', { name: '工作台名称' }).inputValue(), '历史成果分支')
    await page.evaluate(() => window.renderWorkbench('session-1'))
    await page.getByTitle('first-fork-revision', { exact: true }).filter({ hasText: '会话成果版本' }).waitFor()
    if (!await library.isVisible()) await openLibrary.click()
    await page.getByRole('tab', { name: '信息' }).click()
    await page.getByRole('searchbox').fill('ui.attachment')
    await library.getByRole('button', { name: '查看详情 · 文件附件', exact: true }).click()
    await page.getByRole('button', { name: '样式', exact: true }).click()
    const picker = page.locator('.vw-field').filter({ hasText: '文件名颜色' })
    assert.equal(await picker.locator('input[type=color]').inputValue(), '#f4f4f5')
    assert.equal(await picker.locator('input:not([type=color])').inputValue(), 'var(--zx-ink, #f4f4f5)')
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
