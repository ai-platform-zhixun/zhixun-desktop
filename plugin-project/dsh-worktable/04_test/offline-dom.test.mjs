import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const requirePlugin = createRequire(new URL('../01_content/package.json', import.meta.url))
const requireHost = createRequire(new URL('../../../apps/web/package.json', import.meta.url))
const { buildSync } = requirePlugin('esbuild')
const { chromium } = requireHost('playwright')
const chromiumPath = process.env.DSH_TEST_CHROMIUM ?? [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(existsSync)

test('saved local HTML shows its local assets but never makes requests outside the preview', async () => {
  assert.ok(chromiumPath, 'The browser regression requires an installed Chromium executable')
  const entry = fileURLToPath(new URL('../01_content/src/client/staticPreview.ts', import.meta.url))
  const bundle = buildSync({
    entryPoints: [entry], bundle: true, write: false, format: 'iife', globalName: 'WorktableStaticPreview',
  }).outputFiles[0].text
  const requested = new Set()
  const foreignRequests = []
  const foreign = createServer((request, response) => {
    foreignRequests.push(request.url)
    response.writeHead(204).end()
  }).listen(0, '127.0.0.1')
  await once(foreign, 'listening')
  const outside = 'http://127.0.0.1:' + foreign.address().port
  const previewPath = '/api/worktable/preview-static/fixture/'
  const stylesheet = previewPath + 'assets/page.css'
  const localImage = previewPath + 'assets/photo.svg'
  const image = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" /></svg>'
  const host = createServer((request, response) => {
    requested.add(request.url)
    if (request.url === '/shell') {
      return response.writeHead(200, { 'content-type': 'text/html' }).end(
        '<html><head><link rel="icon" href="data:,"></head><body></body></html>',
      )
    }
    if (request.url === stylesheet) {
      return response.writeHead(200, { 'content-type': 'text/css' }).end(
        '@import url("' + outside + '/css"); h1 { color: rgb(12,34,56) }',
      )
    }
    if (request.url === localImage) return response.writeHead(200, { 'content-type': 'image/svg+xml' }).end(image)
    response.writeHead(404).end()
  }).listen(0, '127.0.0.1')
  await once(host, 'listening')
  const authority = 'http://127.0.0.1:' + host.address().port
  const directory = authority + previewPath
  const main = authority + '/shell'
  let browser
  try {
    browser = await chromium.launch({ executablePath: chromiumPath, args: ['--disable-background-networking'] })
    const page = await browser.newPage()
    await page.goto(main)
    await page.addScriptTag({ content: bundle })
    await page.evaluate(({ directory, outside }) => {
      const raw = [
        '<link rel="stylesheet" href="assets/page.css">',
        '<link rel="dns-prefetch" href="' + outside + '">',
        '<meta http-equiv="refresh" content="0;url=' + outside + '">',
        '<h1>Offline fixture</h1>',
        '<img src="assets/photo.svg" srcset="' + outside + '/srcset" alt="Local image">',
        '<img src="' + outside + '/photo" alt="External image">',
        '<img src="/unrelated.png">',
        '<a href="' + outside + '/open" ping="' + outside + '/ping">Read the label</a>',
        '<script>location.href = "' + outside + '/script"</' + 'script>',
        '<div style="background-image:url(' + outside + '/inline)"></div>',
        '<form action="' + outside + '/form"><button>Submit</button></form>',
        '<iframe src="' + outside + '/frame"></iframe>',
      ].join('')
      const frame = document.createElement('iframe')
      frame.setAttribute('sandbox', '')
      frame.srcdoc = WorktableStaticPreview.staticPreviewDocument(raw, directory + 'index.html', directory)
      document.body.append(frame)
    }, { directory, outside })
    const frame = page.frameLocator('iframe')
    await frame.getByRole('heading', { name: 'Offline fixture' }).waitFor()
    const element = await page.locator('iframe').elementHandle()
    const embedded = await element.contentFrame()
    await embedded.waitForFunction(() => getComputedStyle(document.querySelector('h1')).color === 'rgb(12, 34, 56)')
    await embedded.waitForFunction(() => document.querySelector('img').naturalWidth === 10)
    assert.equal(await frame.locator('h1').evaluate(el => getComputedStyle(el).color), 'rgb(12, 34, 56)')
    assert.equal(await frame.getByRole('img', { name: 'Local image' }).evaluate(el => el.naturalWidth), 10)
    await frame.getByText('Read the label').click()
    assert.equal(await frame.locator('a, form, script, iframe, meta[http-equiv="refresh"], [srcset]').count(), 0)
    assert.deepEqual([...requested].sort(), ['/shell', stylesheet, localImage].sort())
    assert.deepEqual(foreignRequests, [])
  } finally {
    try { await browser?.close() } finally { host.close(); foreign.close() }
  }
})

test('the dShell component sample loads the same CSS from disk and from the plugin route', async () => {
  assert.ok(chromiumPath, 'The browser regression requires an installed Chromium executable')
  const example = new URL('../01_content/template/dshell.html', import.meta.url)
  const skin = new URL('./dshell.css', example)
  const prefix = '/api/worktable/template/'
  const host = createServer((request, response) => {
    if (request.url === prefix + 'dshell.html') {
      return response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(readFileSync(example))
    }
    if (request.url === prefix + 'dshell.css') {
      return response.writeHead(200, { 'content-type': 'text/css; charset=utf-8' }).end(readFileSync(skin))
    }
    response.writeHead(404).end()
  }).listen(0, '127.0.0.1')
  await once(host, 'listening')
  let browser
  try {
    browser = await chromium.launch({ executablePath: chromiumPath, args: ['--disable-background-networking'] })
    const page = await browser.newPage()
    const served = new URL(prefix + 'dshell.html', 'http://127.0.0.1:' + host.address().port)
    for (const address of [example, served]) {
      await page.goto(address.href)
      assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor),
        'rgb(11, 14, 20)', address.protocol + ' dShell page did not load its dark background')
      assert.equal(await page.locator('.dshell-grid').evaluate(el => getComputedStyle(el).display),
        'grid', address.protocol + ' dShell cards did not use the grid')
      assert.equal(await page.locator('.dshell-badgeDone').first().evaluate(el => getComputedStyle(el).color),
        'rgb(63, 185, 80)', address.protocol + ' dShell status colors did not load')
    }
  } finally {
    try { await browser?.close() } finally { host.close() }
  }
})
