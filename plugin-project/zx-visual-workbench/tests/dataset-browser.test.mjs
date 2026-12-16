import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { echartsGLResolver } from '../scripts/echarts-gl-resolver.mjs'

const root = resolve(import.meta.dirname, '..')
const modules = resolve(root, '../../node_modules/.pnpm')
const require = createRequire(import.meta.url)
const executablePath = process.env.ZX_EDITOR_CHROMIUM ?? process.env.DSH_TEST_CHROMIUM ?? [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(existsSync)

test('D3 selection trial shows loss of batches, cancel is read only, apply preserves transforms and filters', { skip: !executablePath }, async () => {
  const rows = JSON.parse(readFileSync(resolve(root, 'tests/selection-rates.json'), 'utf8'))[0].rows
  const { build } = require(resolve(modules, 'esbuild@0.28.2/node_modules/esbuild'))
  const { chromium } = createRequire(resolve(root, '../../apps/web/package.json'))('playwright')
  const { outputFiles } = await build({
    plugins: [echartsGLResolver], stdin: { loader: 'tsx', resolveDir: root, contents: `
      import { createRoot } from 'react-dom/client'
      import { useState } from 'react'
      import { BuilderPage } from './src/client/app/BuilderPage'
      import { FilterStore } from './src/client/runtime/eventBus'
      import { VW_CSS } from './src/client/app/vw.css'
      import { makeT } from './src/client/i18n'
      const style = document.createElement('style')
      style.textContent = VW_CSS
      document.head.append(style)
      const source = { id: 'orig', name: '质量', kind: 'inline', rows: ${JSON.stringify(rows)},
        dataset: { datasetId: 'quality', version: 'v1', keyFields: ['炉号','批次'] } }
      const chart = { id: 'chart', componentId: 'chart.bar', title: '炉级气泡率', props: {}, style: {}, x: 0, y: 0, w: 9, h: 6,
        binding: { sourceId: 'orig', mapping: { category: '炉号', value: '气泡率' }, transforms: [
          { op: 'ratioOfSums', numerator: '气泡件数', denominator: '烧制件数', as: '气泡率', groupField: '炉号' },
          { op: 'sort', field: '气泡率', order: 'desc' }] } }
      const doc = { id: 'doc', name: '核对', version: '1', interactions: [
        { id:'link', source:'chart', target:'table', enabled:true, event:'selection', action:{kind:'filter',field:'炉号',valueFrom:'category'} }
      ], theme: { mode: 'light', accent: '#306de7', density: 'compact' },
        pages: [{id:'p',name:'质量',filters:[],layout:'grid',blocks:[chart,
          {...chart,id:'table',componentId:'ui.table',title:'批次明细',y:300,binding:{sourceId:'orig',mapping:{},transforms:[]}}]}],
        dataSources: [source, { ...source, id: 'summary', name: '汇总', rows: [{炉号:'1号炉',气泡件数:30,烧制件数:1000}],
          dataset: { datasetId:'quality',version:'v2',keyFields:['炉号'] }},
          { ...source, id:'numeric',name:'数字炉号',rows:[{炉号:1,气泡件数:30,烧制件数:1000}],
            dataset:{datasetId:'quality',version:'v4',keyFields:['炉号']} },
          { ...source, id:'next',name:'新版',dataset:{...source.dataset,version:'v3'} }] }
      const store = new FilterStore()
      store.apply({ filters: {table:{炉号:'1号炉'}}, drilldowns:{}, refresh:[] })
      window.store = store
      window.historyCount = 0
      function App() {
        const [current,setCurrent] = useState(doc)
        window.current = current
        return <BuilderPage lang="zh" t={makeT('zh')} doc={current} pageId="p" selectedBlockIds={['chart','table']}
          filterStore={store} onDocChange={change => {window.historyCount++;setCurrent(change)}} />
      }
      createRoot(document.querySelector('#root')).render(<App/>)
    ` },
    nodePaths: [resolve(modules, 'react@18.3.1/node_modules'), resolve(modules, 'react-dom@18.3.1_react@18.3.1/node_modules')],
    bundle: true, jsx: 'automatic', write: false, define: { 'process.env.NODE_ENV': '"production"' },
  })
  const browser = await chromium.launch({ executablePath, args: ['--disable-background-networking'] })
  try {
    const errors = []
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 } })
    page.setDefaultTimeout(5000)
    page.on('pageerror', error => errors.push(error.message))
    await page.setContent('<div id="root" style="height:100vh"></div>')
    await page.addScriptTag({ content: outputFiles[0].text })
    const select = page.getByRole('combobox', { name: '选择数据源', exact: true })
    const click = name => page.getByRole('button', { name, exact: true }).click()
    await select.selectOption('summary')
    await click('绑定选择')
    await page.getByText(/批次明细.*缺少批次/u).waitFor()
    await click('取消')
    await select.selectOption('numeric')
    await click('绑定选择')
    await page.getByText(/两个字段类型不同/u).first().waitFor()
    assert.ok(await page.getByRole('button',{name:'仅应用兼容的 0 项'}).isDisabled())
    await click('取消')
    assert.equal(await page.evaluate(() => window.historyCount), 0)
    const original = await page.evaluate(() => window.current.pages[0].blocks)
    await select.selectOption('next')
    await click('绑定选择')
    await click('应用绑定')
    const applied = await page.evaluate(() => window.current.pages[0].blocks)
    assert.deepEqual(applied.map(block => block.binding.version), ['v3', 'v3'])
    assert.deepEqual(applied[0].binding.transforms, original[0].binding.transforms)
    assert.deepEqual(await page.evaluate(() => window.store.of('table')), { 炉号: '1号炉' })
    assert.equal(await page.evaluate(() => window.historyCount), 1)
    assert.deepEqual(errors, [])
  } finally { await browser.close() }
})

test('the portrait canvas switches same-name employees and reuses a sample dataset at narrow widths', { skip: !executablePath }, async () => {
  const { build } = require(resolve(modules, 'esbuild@0.28.2/node_modules/esbuild'))
  const { chromium } = createRequire(resolve(root, '../../apps/web/package.json'))('playwright')
  const { outputFiles } = await build({
    plugins: [echartsGLResolver], stdin: { loader: 'tsx', resolveDir: root, contents: `
      import { createRoot } from 'react-dom/client'
      import { App } from './src/client/app/App'
      import { VW_CSS } from './src/client/app/vw.css'
      import { makeT } from './src/client/i18n'
      import { createDatasetTemplates } from './src/shared/datasetTemplates'
      import { publishWorkbenchOpen } from './src/client/sessionNavigation'
      const style = document.createElement('style')
      style.textContent = VW_CSS
      document.head.append(style)
      window.fetch = async (url, init) => {
        if (String(url).endsWith('session-artifact-save')) {
          const body = JSON.parse(init.body)
          window.saved = body.doc
          return Response.json({ ok: true, doc: body.doc, receipt: {
            sessionId: body.sessionId, artifactId: body.artifactId, revisionId: 'v2', title: body.doc.name,
          } })
        }
        return Response.json({ ok: true, templates: [], projects: [] })
      }
      const doc = createDatasetTemplates().find(item => item.id === 'template-employee-portrait')
      createRoot(document.getElementById('root')).render(<App lang="zh" makeT={makeT} />)
      publishWorkbenchOpen({ doc, receipt: { sessionId: 'portrait', artifactId: doc.id, revisionId: 'v1', title: doc.name } })
    ` },
    nodePaths: [resolve(modules, 'react@18.3.1/node_modules'), resolve(modules, 'react-dom@18.3.1_react@18.3.1/node_modules')],
    bundle: true, jsx: 'automatic', write: false, define: { 'process.env.NODE_ENV': '"production"' },
  })
  const browser = await chromium.launch({ executablePath, args: ['--disable-background-networking'] })
  try {
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 } })
    page.setDefaultTimeout(7000)
    await page.setContent('<div id="root" style="height:100vh"></div>')
    await page.addScriptTag({ content: outputFiles[0].text })
    const profile = page.getByRole('region', { name: '员工资料', exact: true })
    const records = page.getByRole('region', { name: '经历与成果明细', exact: true })
    const picker = page.getByRole('combobox', { name: '员工编号', exact: true })
    await profile.getByText('运营分析师', { exact: true }).waitFor()
    assert.equal(await picker.inputValue(), 'ZX-E01')
    assert.match(await profile.innerText(), /2021-06-15 入职/u)
    await picker.selectOption('ZX-E02')
    await profile.getByText('产品经理', { exact: true }).waitFor()
    await records.getByText('上线反馈闭环看板', { exact: true }).waitFor()
    assert.equal(await records.getByText('改造工单核数流程', { exact: true }).count(), 0)
    assert.equal(await records.getByTitle('清除联动筛选').count(), 0)
    await page.getByRole('button', { name: '数据', exact: true }).click()
    await page.setViewportSize({ width: 760, height: 700 })
    await page.emulateMedia({ colorScheme: 'dark' })
    const samples = page.getByRole('combobox', { name: '选择通用示例数据集', exact: true })
    await samples.selectOption('example-regional-sales')
    const add = page.getByRole('button', { name: '添加数据集', exact: true })
    const pickerRect = await samples.boundingBox()
    const addRect = await add.boundingBox()
    assert.ok(pickerRect.x + pickerRect.width <= 760 && addRect.x + addRect.width <= 760)
    await add.click()
    await add.click()
    await page.locator('.vw-dataset').getByText('华东', { exact: true }).first().waitFor()
    await page.getByRole('button', { name: '保存新版本', exact: true }).click()
    await page.waitForFunction(() => Array.isArray(window.saved?.dataSources))
    const saved = await page.evaluate(() => window.saved)
    assert.equal(saved.dataSources.length, 4)
    assert.equal(saved.dataSources.at(-1).dataset.datasetId, 'example-regional-sales')
    assert.ok(saved.pages[0].blocks.every(block => block.binding.datasetId && block.binding.version))
  } finally { await browser.close() }
})
