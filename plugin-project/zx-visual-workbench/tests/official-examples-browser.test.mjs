import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chartSamples, startSamplePreview } from '../scripts/sample-preview-browser.mjs'

const browserPath = process.env.ZX_EDITOR_CHROMIUM

test('the official ECharts snapshot includes 329 examples in 39 categories', () => {
  assert.equal(chartSamples.length, 329)
  assert.equal(new Set(chartSamples.map(example => example.id)).size, 329)
  assert.equal(new Set(chartSamples.flatMap(example => example.categories)).size, 39)
  assert.equal(chartSamples.filter(example => example.categories.includes('graph')).length, 13)
  assert.deepEqual(chartSamples.find(example => example.id === 'mix-line-bar')?.categories, ['bar'])
  for (const { name } of chartSamples) assert.doesNotMatch(`${name.zh} ${name.en}`, /ECharts|官网|official/i)
})

test('every packaged official example renders in the offline workbench sandbox', {
  skip: !browserPath && 'Set ZX_EDITOR_CHROMIUM to an installed Chromium executable',
  timeout: 360000,
}, async () => {
  const { context, origin, close } = await startSamplePreview({
    executablePath: browserPath, viewport: { width: 820, height: 530 },
  })
  try {
    const filter = process.env.ZX_OFFICIAL_EXAMPLE_IDS?.split(',')
    const pending = chartSamples.filter(example => !filter || filter.includes(example.id))
    assert.ok(pending.length)
    const failures = []
    await Promise.all(Array.from({ length: 4 }, async () => {
      const page = await context.newPage()
      let problems = []
      page.on('pageerror', error => problems.push(error.message))
      page.on('response', response => { if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`) })
      page.on('console', message => {
        if (message.type() === 'error' && /violates|Cannot|failed|does not exist/i.test(message.text())) problems.push(message.text())
      })
      while (pending.length) {
        const example = pending.shift()
        problems = []
        try {
          await page.goto(`${origin}/?id=${encodeURIComponent(example.id)}`, { waitUntil: 'domcontentloaded', timeout: 15000 })
          const frame = page.frameLocator('iframe')
          const state = frame.locator('html[data-state=ready], html[data-state=error]')
          await state.waitFor({ timeout: 14000 })
          assert.equal(await state.getAttribute('data-state'), 'ready', await frame.locator('#state').textContent())
          assert.ok(await frame.locator('#chart canvas').count(), 'chart canvas is missing')
          if (example.id === 'graphic-stroke-animation' || example.id === 'scatter-linear-regression') {
            const visibleOptions = await frame.locator('#chart').evaluate(element => {
              const options = window.echarts.getInstanceByDom(element).getOption()
              return JSON.stringify([options.graphic, options.title])
            })
            assert.doesNotMatch(visibleOptions, /Apache ECharts|echarts-stat|ecStat\.regression|https?:\/\//i)
            assert.match(visibleOptions, example.id === 'graphic-stroke-animation' ? /CHART SAMPLE/ : /Regression fit/)
          }
          assert.deepEqual(problems, [])
        } catch (error) {
          failures.push(`${example.id} ${error.message.split('\n')[0]} ${problems.slice(0, 4).join(' | ')}`)
        }
      }
      await page.close()
    }))
    assert.deepEqual(failures, [])
  } finally {
    await close()
  }
})

test('samples use the component theme in light and dark mode', {
  skip: !browserPath && 'Set ZX_EDITOR_CHROMIUM to an installed Chromium executable',
}, async () => {
  const { context, origin, close } = await startSamplePreview({
    executablePath: browserPath, viewport: { width: 820, height: 530 },
  })
  try {
    const page = await context.newPage()
    for (const [theme, accent, paper] of [
      ['light', '#175aca', 'rgb(255, 255, 255)'],
      ['dark', '#2879ef', 'rgb(35, 35, 36)'],
    ]) {
      await page.goto(`${origin}/?id=line-simple&theme=${theme}`)
      const frame = page.frameLocator('iframe')
      await frame.locator('html[data-state=ready]').waitFor()
      const style = await frame.locator('#chart').evaluate(element => ({
        accent: window.echarts.getInstanceByDom(element).getOption().color[0],
        paper: getComputedStyle(document.body).backgroundColor,
      }))
      assert.deepEqual(style, { accent, paper })
    }
  } finally {
    await close()
  }
})
