import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

const plugin = resolve(import.meta.dirname, '..')
const modules = resolve(plugin, '../../node_modules/.pnpm')
const require = createRequire(import.meta.url)
const executablePath = process.env.ZX_EDITOR_CHROMIUM

test('every chart and diagram draws its bound sample with ECharts offline', {
  skip: !executablePath && 'Set ZX_EDITOR_CHROMIUM to an installed Chromium executable', timeout: 45000,
}, async () => {
  const { chromium } = require(join(modules, 'playwright@1.61.1/node_modules/playwright'))
  const { buildSync } = require(join(modules, 'esbuild@0.28.2/node_modules/esbuild'))
  const script = buildSync({
    stdin: { resolveDir: plugin, loader: 'tsx', contents: `
      import { getInstanceByDom } from 'echarts/core'
      import { createRoot } from 'react-dom/client'
      import { registry } from './src/client/registry'
      import { bindRows } from './src/shared/transforms'
      import { schemaDefault } from './src/shared/schema'
      const root = createRoot(document.querySelector('#app'))
      window.samples = registry.all().filter(definition => definition.kind === 'chart' || definition.kind === 'process').map(definition => definition.id)
      window.showSample = (id, overrides = {}) => {
        const definition = registry.get(id)
        const config = { ...schemaDefault(definition.propsSchema), ...overrides }
        const { rows, mapping } = definition.sample()
        const data = definition.prepare(bindRows(rows, mapping, []), config)
        const Chart = definition.render
        root.render(<div className="zx-compact" data-sample={id} key={id}>
          <Chart data={data} config={config} style={schemaDefault(definition.styleSchema)} width={590} height={320}
            emit={() => {}} filter={{}} clearFilter={() => {}} />
        </div>)
      }
      window.chartStatus = () => {
        const node = document.querySelector('[data-sample] [_echarts_instance_]')
        const chart = node && getInstanceByDom(node)
        if (!chart) return null
        const series = chart.getOption()?.series ?? []
        return { sample: node.closest('[data-sample]').dataset.sample, series: series.map(item => item.type),
          marks: chart.getZr().storage.getDisplayList().length,
          dataCount: series.reduce((sum, item) => sum + (item.data?.length ?? 0), 0) }
      }
    ` },
    bundle: true, jsx: 'automatic', write: false,
    nodePaths: [join(modules, 'react@18.3.1/node_modules'), join(modules, 'react-dom@18.3.1_react@18.3.1/node_modules')],
  }).outputFiles[0].text
  const browser = await chromium.launch({ executablePath })
  try {
    const page = await browser.newPage()
    const errors = []
    const requests = []
    page.on('pageerror', error => errors.push(error.message))
    await page.route(/^https?:/u, route => { requests.push(route.request().url()); return route.abort() })
    await page.setContent('<!doctype html><meta charset="utf-8"><div id="app"></div>')
    await page.addScriptTag({ content: script })
    const ids = await page.evaluate(() => window.samples)
    assert.equal(ids.length, 39)
    for (const id of ids) {
      await page.evaluate(value => window.showSample(value), id)
      await page.waitForFunction(value => {
        const status = window.chartStatus()
        return status?.sample === value && status.marks > 0 && status.dataCount > 0
      }, id, { timeout: 2500 }).catch(async error => {
        throw new Error(`${id}: ${JSON.stringify(await page.evaluate(() => window.chartStatus()))} ${errors.join(' · ')}`, { cause: error })
      })
    }
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  } finally {
    await browser.close()
  }
})
