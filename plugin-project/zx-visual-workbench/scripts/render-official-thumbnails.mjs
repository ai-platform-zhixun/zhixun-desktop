import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { chartSamples, pluginRoot, requireWorkspace, startSamplePreview, workspaceModules } from './sample-preview-browser.mjs'

const executablePath = process.env.ZX_EDITOR_CHROMIUM ?? (process.platform === 'win32'
  ? [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean)
    .flatMap(directory => ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe']
      .map(filename => join(directory, filename))).find(filename => existsSync(filename))
  : undefined)
if (!executablePath) throw new Error('Set ZX_EDITOR_CHROMIUM to an installed Chromium executable to build the sample thumbnails')
const sharp = requireWorkspace(join(workspaceModules, 'sharp@0.35.5_@types+node@22.20.1/node_modules/sharp'))
const output = join(pluginRoot, 'dist/assets/echarts-examples/thumbnails')
const themes = ['light', 'dark']
await Promise.all(themes.map(theme => mkdir(join(output, theme), { recursive: true })))
const preview = await startSamplePreview({ executablePath, viewport: { width: 576, height: 324 } })

async function hasVisibleChart(image) {
  const { channels } = await sharp(image).stats()
  return channels.slice(0, 3).some(channel => channel.stdev >= 1)
}

const pending = chartSamples.flatMap(({ id, webgl }) => themes.map(theme => ({ id, theme, webgl })))
if (process.argv.includes('--repair')) {
  const missing = []
  for (const sample of pending) {
    const file = join(output, sample.theme, `${sample.id}.webp`)
    if (!existsSync(file) || !await hasVisibleChart(file)) missing.push(sample)
  }
  pending.splice(0, pending.length, ...missing)
}
const errors = []
let rendered = 0
try {
  await Promise.all(Array.from({ length: 5 }, async () => {
    const page = await preview.context.newPage()
    while (pending.length) {
      const { id, theme, webgl } = pending.shift()
      const file = join(output, theme, `${id}.webp`)
      try {
        const params = new URLSearchParams({ id, theme, thumbnail: '1' })
        await page.goto(`${preview.origin}/?${params}`, { waitUntil: 'domcontentloaded', timeout: 15000 })
        const frame = page.frameLocator('iframe')
        const root = frame.locator('html[data-state=ready], html[data-state=error]')
        await root.waitFor({ timeout: 18000 })
        if (await root.getAttribute('data-state') === 'error') throw new Error(await frame.locator('#state').textContent())
        if (id === 'graphic-stroke-animation') await page.waitForTimeout(1500)
        else if (webgl || id === 'lines-ny' || id === 'graph-force') await page.waitForTimeout(350)
        const chart = frame.locator('#chart')
        await chart.evaluate(() => new Promise(resolve => {
          const deadline = setTimeout(resolve, 180)
          requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(deadline); resolve() }))
        }))
        let png
        for (let attempt = 0; attempt < 8; attempt++) {
          const snapshot = await chart.screenshot({ type: 'png', scale: 'css', timeout: 8000 })
          if (await hasVisibleChart(snapshot)) { png = snapshot; break }
          await page.waitForTimeout(250)
        }
        if (!png) throw new Error('Chart pixels were not visible after repainting')
        await sharp(png).resize(384, 216).webp({ quality: 83 }).toFile(file)
        if (++rendered % 100 === 0) console.log(`Rendered ${rendered} chart thumbnails`)
      } catch (error) {
        errors.push(`${id} ${theme}: ${error.message.split('\n')[0]}`)
      }
    }
    await page.close()
  }))
} finally {
  await preview.close()
}
if (errors.length) throw new Error(`Thumbnail rendering failed for ${errors.length} samples:\n${errors.join('\n')}`)
console.log(`Packaged ${chartSamples.length * themes.length} light and dark chart thumbnails`)
