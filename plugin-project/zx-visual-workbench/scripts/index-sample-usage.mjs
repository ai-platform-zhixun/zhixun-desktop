import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chartSamples, pluginRoot, startSamplePreview } from './sample-preview-browser.mjs'

const executablePath = process.env.ZX_EDITOR_CHROMIUM
if (!executablePath) throw new Error('Set ZX_EDITOR_CHROMIUM to an installed Chromium executable.')

const pending = [...chartSamples]
const verified = new Map()
const { context, origin, close } = await startSamplePreview({ executablePath, viewport: { width: 820, height: 530 } })
try {
  await Promise.all(Array.from({ length: 4 }, async () => {
    const page = await context.newPage()
    try {
      for (let sample = pending.shift(); sample; sample = pending.shift()) {
        await page.goto(`${origin}/?id=${encodeURIComponent(sample.id)}`, { waitUntil: 'domcontentloaded' })
        const frame = page.frameLocator('iframe')
        const state = frame.locator('html[data-state=ready], html[data-state=error]')
        await state.waitFor({ timeout: 15000 })
        assert.equal(await state.getAttribute('data-state'), 'ready', sample.id)
        const features = await frame.locator('#chart').evaluate(element => {
          const option = window.echarts.getInstanceByDom(element)?.getOption() ?? {}
          const list = value => Array.isArray(value) ? value : value ? [value] : []
          const features = []
          if (list(option.tooltip).some(item => item.show !== false && item.trigger !== 'none')) features.push('tooltip')
          if (list(option.legend).some(item => item.show !== false && item.selectedMode !== false)) features.push('legend')
          if (list(option.dataZoom).some(item => item.type === 'slider' && item.show !== false)) features.push('slider')
          if (list(option.dataZoom).some(item => item.type === 'inside' && item.disabled !== true && item.zoomOnMouseWheel !== false)) features.push('insideZoom')
          if (list(option.timeline).some(item => item.show !== false)) features.push('timeline')
          return features
        })
        verified.set(sample.id, features)
      }
    } finally {
      await page.close()
    }
  }))
} finally {
  await close()
}
assert.equal(verified.size, chartSamples.length)
const indexed = Object.fromEntries(chartSamples.map(({ id }) => [id, verified.get(id)]))
await writeFile(join(pluginRoot, 'vendor', 'echarts-examples', 'sample-usage.json'), JSON.stringify(indexed, null, 2) + '\n')
console.log(`Indexed ${verified.size} packaged samples without external network requests.`)
