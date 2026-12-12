import { echartsGLResolver } from '../scripts/echarts-gl-resolver.mjs'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

const plugin = resolve(import.meta.dirname, '..')
const modules = resolve(plugin, '../../node_modules/.pnpm')
const require = createRequire(import.meta.url)
const executablePath = process.env.ZX_EDITOR_CHROMIUM

test('infinite canvas keeps the pointer anchored during zoom, preserves scrolling and saves edited card coordinates', {
  skip: executablePath ? false : 'Set ZX_EDITOR_CHROMIUM to an installed Chromium executable',
  timeout: 20000,
}, async () => {
  const { build } = require(join(modules, 'esbuild@0.28.2/node_modules/esbuild'))
  const { chromium } = require(join(modules, 'playwright@1.61.1/node_modules/playwright'))
  const script = (await build({
    plugins: [echartsGLResolver],
    stdin: {
      contents: `
        import { createRoot } from 'react-dom/client'
        import { useState } from 'react'
        import { WorkbenchPage } from './src/client/runtime/WorkbenchPage'
        const donut = { id: 'donut', componentId: 'dsh-context.donut', title: '收入构成', x: 0,y: 0, w: 6,h: 6,
          binding: { sourceId: 'donut-data', mapping:{category:'dept',value:'total'}, transforms: [] }, props:{unit:'元'}, style:{} }
        const table = { id: 'table', componentId: 'ui.table', title: '销售明细', x: 0,y: 0,w: 6,h: 5,
          binding: { sourceId: 'table-data', mapping:{label:'dept',detail:'total'}, transforms: [] }, props:{ maxRows:70 }, style:{} }
        const rows = Array.from({length:70}, (_, index) => ({dept:'销售团队 '+(index+1),total:index+1}))
        const fixture = { id:'workbench',name:'工作台',description:'',version:'1',
          theme:{mode:'dark',accent:'#2879ef',density:'compact'}, dependencies:{}, updatedAt:'', interactions:[],
          pages:[{id:'page', name:'页面', layout:'grid', blocks:[donut,table], filters:[]}],
          dataSources:[
            {id:'donut-data', name:'收入', kind:'inline', rows:[{dept:'研发',total:80},{dept:'质量',total:20}]},
            {id:'table-data', name:'明细', kind:'inline', rows},
          ],
        }
        function Harness() {
          const [doc,setDoc] = useState(() => JSON.parse(localStorage.getItem('canvas-fixture') ?? 'null') || fixture)
          const [mode,setMode] = useState('editing')
          const [selected,setSelected] = useState()
          const page = doc.pages[0]
          return <>
            <div style={{display:'flex',gap:8,height:26}}>
              <button onClick={() => setMode('editing')}>编辑</button>
              <button onClick={() => setMode('preview')}>画布预览</button>
              <button onClick={() => setMode('static')}>导出预览</button>
            </div>
            <div style={{height:'calc(100vh - 26px)'}}>
              <WorkbenchPage doc={doc} page={page} editing={mode==='editing'} infinite={mode!=='static'} selectedBlockId={selected}
                onSelectBlock={setSelected} onBlockPositionsChange={positions => {
                  const byId = new Map(positions.map(position => [position.id, position]))
                  const next = {...doc,pages:[{...page,positioning:'freeform',blocks:page.blocks.map(block => ({...block,...byId.get(block.id)}))}]}
                  localStorage.setItem('canvas-fixture', JSON.stringify(next))
                  setDoc(next)
                }} />
            </div>
          </>
        }
        createRoot(document.getElementById('app')).render(<Harness />)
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
    const page = await browser.newPage({ viewport: { width: 1180, height: 820 } })
    page.setDefaultTimeout(6000)
    await page.route('http://127.0.0.1/canvas', route => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><meta charset="utf-8"><body style="margin:0;overflow:hidden"><div id="app"></div>',
    }))
    await page.goto('http://127.0.0.1/canvas')
    await page.addScriptTag({ content: script })
    const viewport = page.locator('.zx-infinite-viewport')
    const scene = viewport.locator('.zx-infinite-scene')
    const controls = page.getByRole('group', { name: '画布视图' })
    const donut = page.getByRole('region', { name: '收入构成', exact: true })
    const table = page.getByRole('region', { name: '销售明细', exact: true })
    const matrix = () => scene.evaluate(node => {
      const view = new DOMMatrix(getComputedStyle(node).transform)
      return { x: view.e, y: view.f, scale: view.a }
    })
    const paint = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    await page.getByRole('button', { name: '导出预览' }).click()
    await page.locator('.zx-panel-grid').waitFor()
    assert.equal(await page.locator('.zx-infinite-controls').count(), 0)
    await page.getByRole('button', { name: '编辑', exact: true }).click()
    await donut.getByRole('button', { name: /^研发/u }).first().waitFor()
    await paint()
    const originalCamera = await matrix()
    const select = donut.locator('.zx-donut-row').first()
    await select.click()
    assert.equal(await select.getAttribute('aria-pressed'), 'true')
    assert.deepEqual(await matrix(), originalCamera)

    const tableBounds = await table.boundingBox()
    const scroll = table.locator('table').locator('..')
    await scroll.waitFor()
    const scrollMetrics = await scroll.evaluate(node => ({ client: node.clientHeight, content: node.scrollHeight }))
    assert.ok(scrollMetrics.content > scrollMetrics.client, JSON.stringify(scrollMetrics))
    const hitBlock = await page.evaluate(({ x, y }) => document.elementFromPoint(x + 80, y + 80)?.closest('[data-canvas-block]')?.getAttribute('data-canvas-block'), tableBounds)
    assert.equal(hitBlock, 'table')
    await page.mouse.move(tableBounds.x + 80, tableBounds.y + 80)
    await page.mouse.wheel(0, 260)
    await page.waitForFunction(element => element.scrollTop > 0, await scroll.elementHandle(), { timeout: 3000 })
    assert.ok(await scroll.evaluate(node => node.scrollTop) > 0)
    assert.deepEqual(await matrix(), originalCamera)

    const frame = await viewport.boundingBox()
    const blank = { x: frame.x + 120, y: frame.y + 430 }
    await page.mouse.move(blank.x, blank.y)
    await page.mouse.wheel(0, -90)
    await page.waitForFunction(scale => {
      const view = new DOMMatrix(getComputedStyle(document.querySelector('.zx-infinite-scene')).transform)
      return view.a > scale
    }, originalCamera.scale)
    const zoomed = await matrix()
    const pivot = { x: blank.x - frame.x, y: blank.y - frame.y }
    for (const axis of ['x', 'y']) {
      assert.ok(Math.abs((pivot[axis] - zoomed[axis]) / zoomed.scale - (pivot[axis] - originalCamera[axis]) / originalCamera.scale) < 0.1)
    }
    await controls.getByRole('button', { name: '重置视图' }).click()
    await paint()
    assert.deepEqual(await matrix(), originalCamera)
    await page.mouse.move(blank.x, blank.y)
    await page.mouse.down()
    await page.mouse.move(blank.x + 40, blank.y + 28, { steps: 5 })
    await page.mouse.up()
    assert.deepEqual(await matrix(), { x: originalCamera.x + 40, y: originalCamera.y + 28, scale: originalCamera.scale })

    await viewport.focus()
    const overCard = await select.boundingBox()
    await page.keyboard.down('Space')
    await page.mouse.move(overCard.x + 8, overCard.y + 8)
    await page.mouse.down()
    await page.mouse.move(overCard.x + 26, overCard.y + 20, { steps: 5 })
    await page.mouse.up()
    await page.keyboard.up('Space')
    assert.deepEqual(await matrix(), { x: originalCamera.x + 58, y: originalCamera.y + 40, scale: originalCamera.scale })
    assert.equal(await select.getAttribute('aria-pressed'), 'true')
    await page.mouse.move(overCard.x + 30, overCard.y + 35)
    await page.mouse.down({ button: 'middle' })
    await page.mouse.move(overCard.x + 42, overCard.y + 44, { steps: 3 })
    await page.mouse.up({ button: 'middle' })
    assert.deepEqual(await matrix(), { x: originalCamera.x + 70, y: originalCamera.y + 49, scale: originalCamera.scale })

    await controls.getByRole('button', { name: '重置视图' }).click()
    await controls.getByRole('button', { name: '放大' }).click()
    await viewport.focus()
    for (let step = 0; step < 4; step++) await page.keyboard.press('ArrowUp')
    await paint()
    const scale = (await matrix()).scale
    const header = donut.locator('[data-canvas-handle]')
    await header.waitFor()
    const handle = await header.boundingBox()
    const start = { x: Math.max(frame.x + 180, handle.x + 90), y: handle.y + handle.height / 2 }
    assert.equal(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-canvas-handle]') !== null, start), true)
    await page.mouse.move(start.x, start.y, { steps: 3 })
    await page.mouse.down()
    await page.mouse.move(start.x - 78, start.y + 84, { steps: 9 })
    await page.mouse.up()
    await page.waitForFunction(() => localStorage.getItem('canvas-fixture') !== null)
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('canvas-fixture')).pages[0])
    assert.equal(saved.positioning, 'freeform')
    assert.deepEqual(saved.blocks.map(({ x, y }) => [x, y]), [[Math.round(-78 / scale), Math.round(84 / scale)], [540, 0]])
    await controls.getByRole('button', { name: '适应画布' }).click()
    await paint()
    const resizedScale = (await matrix()).scale
    const resizeHandle = page.locator('[data-canvas-block="donut"] [data-canvas-resize="se"]')
    await resizeHandle.waitFor()
    const resizeBounds = await resizeHandle.boundingBox()
    const corner = { x: resizeBounds.x + resizeBounds.width / 2, y: resizeBounds.y + resizeBounds.height / 2 }
    await page.mouse.move(corner.x, corner.y)
    await page.mouse.down()
    await page.mouse.move(corner.x + 56, corner.y + 40, { steps: 5 })
    await page.mouse.up()
    const resized = await page.evaluate(() => JSON.parse(localStorage.getItem('canvas-fixture')).pages[0].blocks)
    assert.equal(resized[0].width, Math.round(532 + 56 / resizedScale))
    assert.equal(resized[0].height, Math.round(202 + 40 / resizedScale))
    assert.equal(resized[1].width, saved.blocks[1].width)
    if (process.env.ZX_EDITOR_CAPTURE_DIR) {
      await controls.getByRole('button', { name: '适应画布' }).click()
      await viewport.screenshot({ path: join(process.env.ZX_EDITOR_CAPTURE_DIR, 'infinite-canvas.png'), scale: 'css' })
    }

    await page.getByRole('button', { name: '画布预览' }).click()
    assert.equal(await donut.locator('[data-canvas-handle]').count(), 0)
    await page.getByRole('button', { name: '导出预览' }).click()
    await page.locator('.zx-static-canvas').waitFor()
    assert.equal(await page.locator('.zx-infinite-controls').count(), 0)
    await page.reload()
    await page.addScriptTag({ content: script })
    const storedCard = page.locator('[data-canvas-block="donut"]')
    await storedCard.waitFor()
    assert.equal(await storedCard.evaluate(node => parseFloat(node.style.left)), saved.blocks[0].x)
    assert.equal(await storedCard.evaluate(node => parseFloat(node.style.width)), resized[0].width)

    await page.evaluate(() => {
      const fixture = JSON.parse(localStorage.getItem('canvas-fixture'))
      const [old, table] = fixture.pages[0].blocks
      fixture.pages[0].blocks = [
        { ...old, id: 'icon', componentId: 'ui.icon', title: '状态图标', x: 0, y: 0, width: 172, height: 97, props: {} },
        { ...table, x: 0, y: 180, width: 840, height: 320 },
      ]
      localStorage.setItem('canvas-fixture', JSON.stringify(fixture))
    })
    await page.reload()
    await page.addScriptTag({ content: script })
    const drag = async (id, edge, dx, dy) => {
      const handle = page.locator(`[data-canvas-block="${id}"] [data-canvas-resize="${edge}"]`)
      await handle.waitFor()
      const { x, y, width, height } = await handle.boundingBox()
      const from = { x: x + width / 2, y: y + height / 2 }
      await page.mouse.move(from.x, from.y)
      await page.mouse.down()
      await page.mouse.move(from.x + dx, from.y + dy, { steps: 6 })
      await page.mouse.up()
    }
    const sizes = () => page.evaluate(() => JSON.parse(localStorage.getItem('canvas-fixture')).pages[0].blocks
      .map(({ x, y, width, height }) => [x, y, width, height]))
    await drag('icon', 'se', 430, 320)
    assert.deepEqual((await sizes())[0], [0, 0, 262, 132])
    const iconHandle = page.locator('[data-canvas-block="icon"] [data-canvas-resize="se"]')
    await iconHandle.press('ArrowRight')
    await iconHandle.press('ArrowDown')
    assert.deepEqual((await sizes())[0], [0, 0, 262, 132])
    await drag('icon', 'nw', 180, 100)
    assert.deepEqual((await sizes())[0], [90, 35, 172, 97])
    await drag('table', 'se', -470, -160)
    assert.deepEqual(await sizes(), [[90, 35, 172, 97], [0, 180, 622, 272]])
  } finally {
    await browser.close()
  }
})
