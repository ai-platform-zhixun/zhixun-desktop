import { echartsGLResolver } from '../scripts/echarts-gl-resolver.mjs'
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
  const { build } = require(join(modules, 'esbuild@0.28.2/node_modules/esbuild'))
  const result = await build({
    plugins: [echartsGLResolver],
    stdin: { resolveDir: plugin, loader: 'tsx', contents: `
      import { getInstanceByDom } from 'echarts/core'
      import { createRoot } from 'react-dom/client'
      import { registry } from './src/client/registry'
      import { componentSample } from './src/client/app/ComponentSample'
      import { galleryComponentCategories, galleryVariantPreview } from './src/client/app/galleryComponentCatalog'
      import { bindRows } from './src/shared/transforms'
      import { schemaDefault } from './src/shared/schema'
      const root = createRoot(document.querySelector('#app'))
      window.chartEvents = []
      window.samples = registry.all().filter(definition => definition.kind === 'chart' || definition.kind === 'process').map(definition => definition.id)
      window.categories = galleryComponentCategories.map(group => ({
        id: group.id, entries: group.components.map(entry => ({
          id: entry.id, kind: entry.definition.kind, variant: entry.variant,
          config: entry.values && galleryVariantPreview(entry.definition, entry.values).previewConfig,
        })),
      }))
      window.showSample = (id, overrides = {}, sample, width = 590, height = 320) => {
        const definition = registry.get(id)
        const config = { ...schemaDefault(definition.propsSchema), ...overrides }
        const { rows, mapping } = sample ?? definition.sample()
        const data = definition.prepare(bindRows(rows, mapping, []), config)
        const Chart = definition.render
        root.render(<div className="zx-compact" data-sample={id} key={id}>
          <Chart data={data} config={config} style={schemaDefault(definition.styleSchema)} width={width} height={height}
            emit={(type, payload) => window.chartEvents.push({ type, payload })} filter={{}} clearFilter={() => {}} />
        </div>)
      }
      window.showPreset = (id, config) => {
        const options = componentSample(registry.get(id), { previewConfig: config })
        window.showSample(id, options.config, options.sample)
      }
      window.activeChart = () => {
        const node = document.querySelector('[data-sample] [_echarts_instance_]')
        return node && getInstanceByDom(node)
      }
      window.chartStatus = () => {
        const node = document.querySelector('[data-sample] [_echarts_instance_]')
        const chart = window.activeChart()
        if (!chart?.getModel()) return null
        const series = chart.getOption()?.series ?? []
        const gl = node.dataset.chartRenderer === 'webgl'
        return { sample: node.closest('[data-sample]').dataset.sample, series: series.map(item => item.type), gl,
          marks: chart.getZr().storage.getDisplayList().length,
          layers: Object.values(chart.getZr().painter.getLayers?.() ?? {}).filter(layer => layer.renderer?.gl).length,
          dataCount: chart.getModel().getSeries().reduce((sum, item) => sum + item.getData().count(), 0) }
      }
    ` },
    bundle: true, jsx: 'automatic', write: false,
    nodePaths: [join(modules, 'react@18.3.1/node_modules'), join(modules, 'react-dom@18.3.1_react@18.3.1/node_modules')],
  })
  const script = result.outputFiles[0].text
  const browser = await chromium.launch({ executablePath, args: ['--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  try {
    const page = await browser.newPage()
    const errors = []
    const requests = []
    page.on('pageerror', error => errors.push(error.message))
    await page.route(/^https?:/u, route => { requests.push(route.request().url()); return route.abort() })
    await page.setContent('<!doctype html><meta charset="utf-8"><div id="app"></div>')
    await page.addScriptTag({ content: script })
    const ids = await page.evaluate(() => window.samples.filter(id => id !== 'chart.echarts-example'))
    assert.equal(ids.length, 60)
    const categories = await page.evaluate(() => window.categories)
    assert.deepEqual(categories.map(group => group.id), [
      'line', 'bar', 'pie', 'scatter', 'map', 'candlestick', 'radar', 'boxplot', 'heatmap', 'graph', 'lines',
      'tree', 'treemap', 'sunburst', 'parallel', 'sankey', 'funnel', 'gauge', 'pictorialBar', 'themeRiver',
      'calendar', 'matrix', 'chord', 'custom', 'dataset', 'dataZoom', 'graphic', 'rich', 'globe', 'bar3D',
      'scatter3D', 'surface', 'map3D', 'lines3D', 'line3D', 'scatterGL', 'linesGL', 'flowGL', 'graphGL',
    ])
    assert.ok(categories.every(group => group.entries.length && group.entries.every(entry => entry.kind === 'chart'
      || (group.id === 'custom' && entry.id === 'process.gantt')
      || (group.id === 'graphic' && ['ui.section-heading', 'ui.status-marker'].includes(entry.id)))))
    const lines = categories.find(group => group.id === 'line').entries
    assert.ok(lines.find(entry => entry.variant === 'step').config.step)
    assert.ok(lines.find(entry => entry.variant === 'stacked-area').config.stacked)
    for (const id of ids) {
      await page.evaluate(value => window.showSample(value), id)
      await page.waitForFunction(value => {
        const status = window.chartStatus()
        return status?.sample === value && (status.gl ? status.layers > 0 : status.marks > 0) && status.dataCount > 0
      }, id, { timeout: 2500 }).catch(async error => {
        throw new Error(`${id}: ${JSON.stringify(await page.evaluate(() => window.chartStatus()))} ${errors.join(' · ')}`, { cause: error })
      })
    }
    await page.evaluate(() => window.showPreset('chart.line', { intervalBand: true }))
    await page.waitForFunction(() => window.activeChart()?.getOption()?.series.some(series => series.id === 'interval-high-0'))
    const interval = await page.evaluate(() => {
      const series = window.activeChart().getOption().series
      return [series.find(item => item.id === 'interval-low-0').data[0], series.find(item => item.id === 'interval-high-0').data[0]]
    })
    assert.deepEqual(interval, [48, 16])
    for (const [variant, read, expected] of [
      ['reference-target', 'markLine', 450], ['reference-baseline', 'markLine', 400], ['reference-band', 'markArea', 320],
    ]) {
      const { config } = lines.find(entry => entry.variant === variant)
      await page.evaluate(config => window.showPreset('chart.line', config), config)
      await page.waitForFunction(([read, expected]) => {
        const data = window.activeChart()?.getOption()?.series?.[0]?.[read]?.data?.[0]
        return (Array.isArray(data) ? data[0]?.yAxis : data?.yAxis) === expected
      }, [read, expected])
    }
    const anomaly = lines.find(entry => entry.variant === 'anomaly-points')
    await page.evaluate(config => window.showPreset('chart.line', config), anomaly.config)
    await page.waitForFunction(() => window.activeChart()?.getOption()?.series?.[0]?.data?.[5]?.symbol === 'diamond')
    await page.evaluate(() => window.showSample('chart.line', { showAnomalies: true, anomalyThreshold: 1, anomalyValue: 'inspect' }, {
      rows: [{ period: 'Jan', orders: 9, flag: 'inspect' }, { period: 'Feb', orders: 99, flag: 'pass' }],
      mapping: { category: 'period', value: 'orders', anomaly: 'flag' },
    }))
    await page.waitForFunction(() => {
      const points = window.activeChart()?.getOption()?.series?.[0]?.data
      return points?.length === 2 && points[0]?.symbol === 'diamond' && points[0].value === 9 && points[1] === 99
    })
    await page.evaluate(() => window.showSample('ui.section-heading', { heading: '区域订单', subtitle: '按月汇总' }))
    await page.getByRole('heading', { name: '区域订单' }).waitFor()
    assert.ok(await page.getByText('按月汇总', { exact: true }).isVisible())
    await page.evaluate(() => window.showSample('ui.status-marker', { normal: 'pass', warning: 'watch', abnormal: 'blocked' }, {
      rows: [{ phase: 'pass' }, { phase: 'blocked' }, { phase: 'blocked' }],
      mapping: { category: 'phase' },
    }))
    assert.match(await page.locator('[data-sample="ui.status-marker"]').getByText('blocked', { exact: true }).locator('..').innerText(), /blocked\s*2/u)
    await page.evaluate(() => window.showSample('chart.linked-ranking-trend', {}, {
      rows: [
        { site: 'One', month_code: '01', count: 70 }, { site: 'One', month_code: '02', count: 60 },
        { site: 'Two', month_code: '01', count: 40 }, { site: 'Two', month_code: '02', count: 30 },
      ],
      mapping: { category: 'site', time: 'month_code', value: 'count' },
    }))
    await page.getByText('One · 趋势', { exact: true }).waitFor()
    const rankingPosition = await page.evaluate(() => window.activeChart()?.convertToPixel({ seriesIndex: 0 }, [35, 'Two']))
    await page.getByRole('img', { name: '排行', exact: true }).click({ position: { x: rankingPosition[0], y: rankingPosition[1] } })
    await page.getByText('Two · 趋势', { exact: true }).waitFor()
    await page.evaluate(() => window.showSample('chart.linked-status-details', {}, {
      rows: [
        { ref_code: 'N-19', phase: 'ready' }, { ref_code: 'Q-26', phase: 'review' }, { ref_code: 'Q-51', phase: 'review' },
      ],
      mapping: { category: 'phase', label: 'ref_code', detail: 'phase' },
    }))
    await page.getByText('全部 · 3 条', { exact: true }).waitFor()
    const segmentPosition = await page.evaluate(() => {
      const layout = window.activeChart().getModel().getSeriesByIndex(0).getData().getItemLayout(1)
      const angle = (layout.startAngle + layout.endAngle) / 2
      const radius = (layout.r + layout.r0) / 2
      return { x: layout.cx + Math.cos(angle) * radius, y: layout.cy + Math.sin(angle) * radius }
    })
    await page.getByRole('img', { name: '状态分布', exact: true }).click({ position: segmentPosition })
    await page.getByText('review · 2 条', { exact: true }).waitFor()
    assert.deepEqual(await page.getByRole('table').locator('tbody tr td:first-child').allTextContents(), ['Q-26', 'Q-51'])
    await page.getByRole('combobox', { name: '状态分布' }).selectOption({ label: '所有状态' })
    await page.getByText('全部 · 3 条', { exact: true }).waitFor()
    await page.evaluate(() => window.showPreset('chart.bar', { mode: 'ranking', orientation: 'horizontal' }))
    await page.waitForFunction(() => window.activeChart()?.getOption()?.timeline?.[0]?.data.length === 4)
    const ranking = await page.evaluate(() => {
      const chart = window.activeChart()
      const before = chart.getOption().series[0].data.map(item => item.value)
      chart.dispatchAction({ type: 'timelineChange', currentIndex: 3 })
      return { before, after: chart.getOption().series[0].data.map(item => item.value) }
    })
    assert.deepEqual(ranking, { before: [82, 70, 51, 40], after: [103, 92, 78, 125] })
    await page.evaluate(() => window.showPreset('chart.scatter', { brush: true }))
    await page.waitForFunction(() => window.activeChart()?.getOption()?.brush?.length)
    await page.evaluate(() => window.activeChart().dispatchAction({
      type: 'brush', areas: [{ brushType: 'rect', coordRange: [[37, 43], [80, 95]], xAxisIndex: 0, yAxisIndex: 0 }],
    }))
    await page.waitForFunction(() => window.chartEvents.some(event => event.type === 'filter' && event.payload.selected))
    const brushed = await page.evaluate(() => window.chartEvents.findLast(event => event.type === 'filter'))
    assert.deepEqual([...brushed.payload.categories].sort(), ['平台组', '算法组'].sort())
    await page.locator('[data-chart-brush-clear]').click()
    const cleared = await page.evaluate(() => window.chartEvents.findLast(event => event.type === 'filter'))
    assert.equal(cleared.payload.selected, false)
    // Real drafts omit optional columns and use wider panels than the library samples.
    const render = async (id, sample, props = {}, width = 1054, height = 301) => {
      await page.evaluate(args => window.showSample(...args), [id, props, sample, width, height])
      await page.waitForFunction(id => window.chartStatus()?.sample === id, id)
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      return page.locator('[data-chart-engine]').evaluate(node => ({
        texts: [...node.querySelectorAll('svg text')].map(item => item.textContent),
        marks: [...node.querySelectorAll('svg path')].map(item => {
          const { x, y, width, height } = item.getBoundingClientRect()
          return { x, y, width, height, fill: getComputedStyle(item).fill }
        }),
      }))
    }
    const groups = ['销售收入', '采购成本', '华东区域长期合作项目的全部设备服务费用', '研发投入', '运营费用', '仓储费用']
    const bar = await render('chart.bar', {
      rows: groups.map((group, index) => ({ category: '一月', value: index + 1, group })),
      mapping: { category: 'category', value: 'value', series: 'group' },
    }, { mode: 'grouped' }, 250, 190)
    assert.ok(bar.texts.some(text => /^\d+\/\d+$/u.test(text)), 'the legend paginates on a narrow chart')
    const seriesLegend = page.getByText('销售收入', { exact: true })
    assert.equal(await seriesLegend.evaluate(element => getComputedStyle(element).fontSize), '16px')
    await seriesLegend.click()
    assert.equal(await page.evaluate(() => window.activeChart().getOption().legend[0].selected['销售收入']), false)
    await page.evaluate(() => window.activeChart().dispatchAction({ type: 'legendScroll', scrollDataIndex: 2 }))
    const compactName = page.getByText(/^华东区域.*…$/u)
    assert.equal(await compactName.evaluate(element => getComputedStyle(element).fontSize), '16px')
    assert.ok(await page.evaluate(() => window.activeChart().getOption().legend[0].data
      ?.some(item => item === '华东区域长期合作项目的全部设备服务费用' || item.name === '华东区域长期合作项目的全部设备服务费用')
      ?? window.activeChart().getOption().series.some(series => series.name === '华东区域长期合作项目的全部设备服务费用')))

    const samples = Array.from({ length: 8 }, (_, index) => ({ 起拍价: index + 1, 成交价: 2 + index * 3 }))
    for (const grouped of [false, true]) {
      const result = await render('chart.scatter', {
        rows: samples.map((row, index) => grouped && index > 2 ? { ...row, 组: '陶瓷' } : row),
        mapping: { x: '起拍价', y: '成交价', ...(grouped ? { series: '组' } : {}) },
      }, { showTrend: false })
      assert.equal(result.marks.filter(mark => mark.fill !== 'none' && Math.abs(mark.width - 8) < 0.5 && Math.abs(mark.height - 8) < 0.5).length, 8)
      assert.ok(result.texts.includes('起拍价') && result.texts.includes('成交价'))
    }
    const map = await render('chart.map', {
      rows: ['河南', '四川', '河北', '云南', '甘肃'].map((省, i) => ({ 省, 场次: 12 + 7 * i })),
      mapping: { category: '省', value: '场次' },
    }, {}, 340, 310)
    const areaColors = new Set(map.marks.filter(mark => mark.width > 6 && mark.height > 6 && mark.fill !== 'none').map(mark => mark.fill))
    assert.equal(areaColors.size, 6, 'five differently shaded provinces plus regions without values')
    const flow = { mapping: { node: 'id', relation: 'target', label: 'label' }, rows: [
      ...['收货', '鉴定', '上架', '退回'].map((label, i) => ({ type: 'node', id: String(i), label })),
      { type: 'link', source: '0', target: '1' }, { type: 'link', source: '1', target: '2', label: '通过' },
      { type: 'link', source: '1', target: '3', label: '驳回' },
    ] }
    for (const direction of ['LR', 'TD']) {
      const result = await render('process.flow-chart', flow, { direction })
      const nodes = result.marks.filter(mark => mark.fill !== 'none' && mark.width > 40 && mark.height >= 20)
      assert.equal(nodes.length, 4)
      assert.ok(result.texts.includes('通过') && !result.texts.includes('undefined'))
      assert.equal(Math.abs(nodes[0].y - nodes[1].y) < 1, direction === 'LR')
      const chain = await render('process.flow-chart', {
        ...flow, rows: flow.rows.filter(row => row.id !== '3' && row.target !== '3'),
      }, { direction })
      assert.equal(chain.marks.filter(mark => mark.fill !== 'none' && mark.width > 40 && mark.height >= 20).length, 3)
    }
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  } finally {
    await browser.close()
  }
})
