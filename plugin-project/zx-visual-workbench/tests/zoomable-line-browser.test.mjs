import { echartsGLResolver } from '../scripts/echarts-gl-resolver.mjs'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

const plugin = resolve(import.meta.dirname, '..')
const modules = resolve(plugin, '../../node_modules/.pnpm')
const require = createRequire(import.meta.url)
const executablePath = process.env.ZX_EDITOR_CHROMIUM

test('the ECharts line keeps point events and preserves an optional offline zoom range', {
  skip: executablePath ? false : 'Set ZX_EDITOR_CHROMIUM to an installed Chromium executable',
  timeout: 20000,
}, async () => {
  const { build } = require(join(modules, 'esbuild@0.28.2/node_modules/esbuild'))
  const { chromium } = require(join(modules, 'playwright@1.61.1/node_modules/playwright'))
  const result = await build({
    plugins: [echartsGLResolver],
    stdin: {
      contents: `
        import { getInstanceByDom } from 'echarts/core'
        import { StrictMode, useState } from 'react'
        import { createRoot } from 'react-dom/client'
        import { SchemaForm } from './src/client/app/SchemaForm'
        import { registry } from './src/client/registry/index'
        import { bindRows } from './src/shared/transforms'

        const line = registry.get('chart.line')
        const rows = Array.from({ length: 365 }, (_, index) => {
          const date = new Date(Date.UTC(2025, 0, index + 1)).toISOString().slice(0, 10)
          return [{ date, series: 'sales', amount: (index % 11) + 5 }, { date, series: 'costs', amount: (index % 9) + 2 }]
        }).flat()
        const data = line.prepare(bindRows(rows, { category: 'date', value: 'amount', series: 'series' }, []), {})
        const current = () => getInstanceByDom(document.querySelector('[data-chart-range-zoom] [role="img"]'))
        window.chartStatus = {
          zoom: () => current().getOption().dataZoom[0],
          legend: () => current().getOption().legend[0],
          dragTargets: () => current().getZr().storage.getDisplayList()
            .filter(mark => mark.draggable && !mark.invisible)
            .map(mark => {
              const bounds = mark.getBoundingRect().clone()
              bounds.applyTransform(mark.getComputedTransform())
              return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }
            }).sort((a, b) => a.x - b.x),
          firstPoint: () => current().convertToPixel({ seriesIndex: 0 }, [data.categories[0], data.series[0].values[0]]),
          width: () => current().getWidth(),
          events: [],
        }
        function Fixture() {
          const [config, setConfig] = useState({})
          const [width, setWidth] = useState(600)
          return <main className="zx-compact">
            <SchemaForm lang="zh" schema={{ type: 'object', properties: { rangeZoom: line.propsSchema.properties.rangeZoom } }}
              value={config} onChange={setConfig} />
            <button onClick={() => setWidth(520)}>缩小卡片</button>
            {line.render({
              data, config: { ...config, mode: 'multi' }, width, height: 240, style: {}, filter: {},
              emit: (type, payload) => window.chartStatus.events.push({ type, payload }),
              clearFilter: () => {},
            })}
          </main>
        }
        createRoot(document.querySelector('#app')).render(<StrictMode><Fixture /></StrictMode>)
      `,
      loader: 'tsx',
      resolveDir: plugin,
    },
    bundle: true, jsx: 'automatic', write: false,
    nodePaths: [join(modules, 'react@18.3.1/node_modules'), join(modules, 'react-dom@18.3.1_react@18.3.1/node_modules')],
    define: { 'process.env.NODE_ENV': '"development"' },
  })
  const script = result.outputFiles[0].text
  const browser = await chromium.launch({ executablePath })
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(5000)
    const unexpected = []
    page.on('pageerror', error => unexpected.push(error.message))
    await page.route('**/*', route => {
      if (route.request().url() === 'http://127.0.0.1/zoomable-line') {
        return route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><meta charset="utf-8"><div id="app"></div>',
        })
      }
      unexpected.push(route.request().url())
      return route.abort()
    })
    await page.goto('http://127.0.0.1/zoomable-line')
    await page.addScriptTag({ content: script })
    await page.getByRole('img', { name: '折线图', exact: true }).locator('canvas').waitFor()
    const zoom = page.getByRole('checkbox', { name: '启用时间范围缩放' })
    assert.equal(await zoom.isChecked(), false)
    await zoom.check()
    const graph = page.getByRole('img', { name: '支持时间范围缩放的折线图' })
    await graph.locator('canvas').waitFor()
    assert.equal(await page.evaluate(() => window.chartStatus.zoom().start), 0)
    assert.deepEqual(await page.evaluate(() => {
      const legend = window.chartStatus.legend()
      return [legend.show, legend.type, legend.textStyle.fontSize]
    }), [true, 'scroll', 13])

    const box = await graph.boundingBox()
    const targets = await page.evaluate(() => window.chartStatus.dragTargets())
    assert.ok(targets.length >= 2, JSON.stringify(targets))
    const handleX = box.x + targets[0].x
    const handleY = box.y + targets[0].y
    await page.mouse.move(handleX, handleY)
    await page.mouse.down()
    await page.mouse.move(handleX + 160, handleY, { steps: 10 })
    await page.mouse.up()
    await page.waitForFunction(() => window.chartStatus.zoom().start > 20)
    await page.getByRole('button', { name: '缩小卡片' }).click()
    await page.waitForFunction(() => window.chartStatus.width() === 520)
    assert.ok(await page.evaluate(() => window.chartStatus.zoom().start) > 20)
    await page.getByRole('button', { name: '重置时间范围' }).click()
    await page.waitForFunction(() => window.chartStatus.zoom().start === 0 && window.chartStatus.zoom().end === 100)

    const [x, y] = await page.evaluate(() => window.chartStatus.firstPoint())
    const resized = await graph.boundingBox()
    await page.mouse.click(resized.x + x, resized.y + y)
    const events = await page.evaluate(() => window.chartStatus.events)
    assert.deepEqual(events.filter(event => event.type === 'click' || event.type === 'selection'), [
      { type: 'click', payload: { category: '2025-01-01', series: 'sales', value: 5 } },
      { type: 'selection', payload: { category: '2025-01-01' } },
    ])

    await zoom.uncheck()
    await page.getByRole('img', { name: '折线图', exact: true }).locator('canvas').waitFor()
    assert.equal(await graph.count(), 0)
    assert.deepEqual(unexpected, [])
  } finally {
    await browser.close()
  }
})
