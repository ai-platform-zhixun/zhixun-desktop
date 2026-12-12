import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const plugin = resolve(import.meta.dirname, '..')
const modules = resolve(plugin, '../../node_modules/.pnpm')
const require = createRequire(import.meta.url)
const browserPath = process.env.ZX_EDITOR_CHROMIUM
const manifest = JSON.parse(await readFile(join(plugin, 'vendor/echarts-examples/manifest.json'), 'utf8'))

test('the official ECharts snapshot includes 329 examples in 39 categories', () => {
  assert.equal(manifest.entries.length, 329)
  assert.equal(new Set(manifest.entries.map(example => example.id)).size, 329)
  assert.equal(new Set(manifest.entries.flatMap(example => example.categories)).size, 39)
  assert.equal(manifest.entries.filter(example => example.categories.includes('graph')).length, 13)
  assert.deepEqual(manifest.entries.find(example => example.id === 'mix-line-bar')?.categories, ['bar'])
  for (const { name } of manifest.entries) assert.doesNotMatch(`${name.zh} ${name.en}`, /ECharts|官网|official/i)
})

test('every packaged official example renders in the offline workbench sandbox', {
  skip: !browserPath && 'Set ZX_EDITOR_CHROMIUM to an installed Chromium executable',
  timeout: 360000,
}, async () => {
  const { build } = require(join(modules, 'esbuild@0.28.2/node_modules/esbuild'))
  const { chromium } = require(join(modules, 'playwright@1.61.1/node_modules/playwright'))
  const temp = await mkdtemp(join(tmpdir(), 'zx-official-examples-'))
  const output = join(temp, 'example-routes.mjs')
  await build({
    entryPoints: [join(plugin, 'src/host/officialExamples.ts')],
    outfile: output,
    bundle: true,
    format: 'esm',
    platform: 'node',
    define: { 'import.meta.url': JSON.stringify(pathToFileURL(join(plugin, 'dist/index.js')).href) },
  })
  const { readOfficialExampleFile } = await import(pathToFileURL(output))
  const fixture = (await build({
    stdin: {
      resolveDir: plugin,
      contents: `
        import { connectOfficialExample, officialExampleDocument } from './src/client/officialExamples/sandbox'
        import { getOfficialExample } from './src/shared/officialExamples'
        const sample = getOfficialExample(new URLSearchParams(location.search).get('id'))
        const frame = document.createElement('iframe')
        frame.style.cssText = 'border:0;width:800px;height:500px'
        frame.sandbox = 'allow-scripts'
        frame.srcdoc = officialExampleDocument(sample, 'light', 'zh')
        frame.onload = () => {
          const disconnect = connectOfficialExample(frame)
          window.addEventListener('pagehide', disconnect, { once: true })
        }
        document.body.append(frame)
      `,
    },
    bundle: true, platform: 'browser', write: false,
  })).outputFiles[0].text
  const server = createServer(async (incoming, outgoing) => {
    try {
      const url = new URL(incoming.url, `http://${incoming.headers.host}`)
      const request = new Request(url)
      const result = url.pathname === '/api/zx-visual-workbench/echarts-example-file' ? await readOfficialExampleFile(request)
        : url.pathname === '/fixture.js' ? new Response(fixture, { headers: { 'content-type': 'text/javascript; charset=utf-8' } })
        : new Response('<!doctype html><body><script defer src="/fixture.js"></script></body>',
          { headers: { 'content-type': 'text/html; charset=utf-8' } })
      outgoing.writeHead(result.status, Object.fromEntries(result.headers))
      outgoing.end(Buffer.from(await result.arrayBuffer()))
    } catch (error) {
      outgoing.writeHead(500)
      outgoing.end(String(error))
    }
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const origin = `http://127.0.0.1:${server.address().port}`
  const browser = await chromium.launch({ executablePath: browserPath, args: ['--enable-unsafe-swiftshader'] })
  try {
    const context = await browser.newContext({ viewport: { width: 820, height: 530 } })
    await context.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort())
    const filter = process.env.ZX_OFFICIAL_EXAMPLE_IDS?.split(',')
    const pending = manifest.entries.filter(example => !filter || filter.includes(example.id))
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
    await browser.close()
    await new Promise(resolve => server.close(resolve))
    await rm(temp, { recursive: true, force: true })
  }
})
