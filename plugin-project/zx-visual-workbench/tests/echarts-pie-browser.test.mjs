import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

const plugin = resolve(import.meta.dirname, '..')
const modules = resolve(plugin, '../../node_modules/.pnpm')
const require = createRequire(import.meta.url)
const executablePath = process.env.ZX_EDITOR_CHROMIUM

test('ECharts pie renders source area and emits raw values from real sectors', {
  skip: executablePath ? false : 'Set ZX_EDITOR_CHROMIUM to an installed Chromium executable',
}, async () => {
  const { buildSync } = require(join(modules, 'esbuild@0.28.2/node_modules/esbuild'))
  const { chromium } = require(join(modules, 'playwright@1.61.1/node_modules/playwright'))
  const script = buildSync({
    stdin: { loader: 'tsx', resolveDir: plugin, contents: `
      import { getInstanceByDom } from 'echarts/core'
      import { StrictMode, useState } from 'react'
      import { createRoot } from 'react-dom/client'
      import { pieChart } from './src/client/components/charts/basic/pie'
      import { bindRows } from './src/shared/transforms'

      const { rows, mapping } = pieChart.sample()
      const data = pieChart.prepare(bindRows(rows, mapping, []), {})
      const current = () => getInstanceByDom(document.querySelector('[data-chart-echarts-pie]'))
      const series = (index = 0) => current().getModel().getSeriesByIndex(index).getData()
      window.result = {
        events: [],
        layout: (index, ring) => series(ring).getItemLayout(index),
        series: () => current().getOption().series,
        styles: index => {
          const style = series().getItemGraphicEl(index).style
          return { fill: style.fill, opacity: style.opacity }
        },
      }
      function Fixture() {
        const [mode, setMode] = useState('rose')
        const [width, setWidth] = useState(540)
        return <main className="zx-compact" style={{ '--zx-blue': '#123abc' }}>
          <label>样式 <select value={mode} onChange={event => setMode(event.target.value)}>
            {['rose','pie','donut','half-donut','rounded-donut','nested-donut'].map(value => <option key={value}>{value}</option>)}
          </select></label>
          <button onClick={() => setWidth(320)}>缩小卡片</button>
          {pieChart.render({ data, config: { renderer: 'echarts', mode }, style: {}, width, height: 300,
            emit: (type, payload) => window.result.events.push({ type, payload }), filter: {}, clearFilter: () => {} })}
        </main>
      }
      createRoot(document.querySelector('#app')).render(<StrictMode><Fixture /></StrictMode>)
    ` },
    bundle: true, jsx: 'automatic', write: false,
    nodePaths: [join(modules, 'react@18.3.1/node_modules'), join(modules, 'react-dom@18.3.1_react@18.3.1/node_modules')],
  }).outputFiles[0].text
  const browser = await chromium.launch({ executablePath })
  try {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.setContent('<!doctype html><meta charset="utf-8"><div id="app"></div>')
    await page.addScriptTag({ content: script })
    const layer = page.locator('[data-chart-echarts-pie]')
    await layer.locator('canvas').waitFor()
    const max = await page.evaluate(() => window.result.layout(0))
    const second = await page.evaluate(() => window.result.layout(1))
    assert.ok(Math.abs((second.r ** 2 - second.r0 ** 2) / (max.r ** 2 - max.r0 ** 2) - 74 / 112) < 1e-8)
    assert.ok(Math.abs((max.endAngle - max.startAngle) - (second.endAngle - second.startAngle)) < 1e-8)
    assert.deepEqual(await page.evaluate(() => [window.result.styles(0).fill, window.result.styles(9).fill]), ['#123abc', '#5a6572'])

    const box = await layer.boundingBox()
    const angle = (max.startAngle + max.endAngle) / 2
    const radius = (max.r0 + max.r) / 2
    await page.mouse.move(box.x + max.cx + Math.cos(angle) * radius, box.y + max.cy + Math.sin(angle) * radius)
    await page.waitForFunction(() => window.result.styles(1).opacity === 0.35)
    assert.equal(await page.evaluate(() => window.result.styles(0).opacity), 1)
    await page.mouse.down()
    await page.mouse.up()
    const event = await page.evaluate(() => window.result.events.find(entry => entry.type === 'click'))
    assert.deepEqual(event, { type: 'click', payload: { category: '云平台/计算', value: 112 } })
    await page.locator('select').hover()
    await page.waitForFunction(() => window.result.styles(1).opacity === 1)

    for (const mode of ['pie', 'donut', 'half-donut', 'rounded-donut', 'nested-donut']) {
      await page.locator('select').selectOption(mode)
      const options = await page.evaluate(() => window.result.series())
      assert.equal(options.length, mode === 'nested-donut' ? 2 : 1)
      assert.equal(options[0].data.reduce((sum, slice) => sum + slice.value, 0), 607)
      if (mode === 'half-donut') assert.deepEqual([options[0].startAngle, options[0].endAngle], [180, 0])
      if (mode === 'rounded-donut') assert.ok(options[0].itemStyle.borderRadius > 0)
      if (mode === 'nested-donut') assert.equal(options[1].data.reduce((sum, slice) => sum + slice.value, 0), 607)
    }
    const legend = page.getByRole('group', { name: '图例' })
    const firstLegend = legend.getByRole('button').first()
    assert.equal(await firstLegend.evaluate(element => getComputedStyle(element).fontSize), '13px')
    assert.equal(await legend.evaluate(element => parseFloat(element.style.left) > 0), true)
    await page.getByRole('button', { name: '缩小卡片' }).click()
    await page.waitForFunction(() => document.querySelector('[data-chart-legend]').style.left === '0px')
    assert.ok(await legend.evaluate(element => parseFloat(element.style.top) > 0 && element.scrollHeight > element.clientHeight))
    const last = legend.getByRole('button').last()
    await last.press('Enter')
    assert.ok(await legend.evaluate(element => element.scrollTop > 0))
    assert.deepEqual(await page.evaluate(() => window.result.events.findLast(entry => entry.type === 'selection').payload),
      { category: '其他' })
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
