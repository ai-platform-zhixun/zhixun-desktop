import { echartsGLResolver } from '../scripts/echarts-gl-resolver.mjs'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { readFile, writeFile, readdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const plugin = resolve(import.meta.dirname, '..')
const modules = resolve(plugin, '../../node_modules/.pnpm')
const evidence = resolve(plugin, '../../dist/draft-six-20261212')
const require = createRequire(import.meta.url)
const { chromium } = require(join(modules, 'playwright@1.61.1/node_modules/playwright'))
const { build } = require(join(modules, 'esbuild@0.28.2/node_modules/esbuild'))
const executablePath = process.env.ZX_EDITOR_CHROMIUM
assert.ok(executablePath)
const result = await build({
  plugins: [echartsGLResolver], bundle: true, jsx: 'automatic', write: false, define: { 'process.env.NODE_ENV': '"production"' },
  stdin: { resolveDir: plugin, loader: 'tsx', contents: `
    import { createRoot } from 'react-dom/client'
    import { getInstanceByDom } from 'echarts/core'
    import { GALLERY_CSS } from './src/client/app/workbenchGallery.css'
    import { VW_CSS } from './src/client/app/vw.css'
    import { DraftRegionOutline } from './src/client/app/DraftOutline'
    import { DraftDocumentPreview } from './src/client/app/GalleryWorkPreview'
    import { draftPreviewDocument } from './src/client/app/draftPreview'
    const css = document.createElement('style')
    css.textContent = VW_CSS + GALLERY_CSS
    document.head.append(css)
    const root = createRoot(document.getElementById('app'))
    window.show = ({doc, key, theme}) => {
      document.body.style.colorScheme = theme
      document.body.toggleAttribute('data-ds-dark-theme', theme === 'dark')
      doc.theme.mode = theme
      const presentation = draftPreviewDocument(doc, 0, 'zh')
      const regions = doc.pages[0].draftContext?.regions
      window.reply = ''
      const submit = text => { window.reply = text; return true }
      root.render(<div key={key} data-key={key} className="vw-gallery-shell" style={{height:'98vh', display:'block'}}>
        <div className="vw-gallery-draft-scroll" style={{width:'100%',height:'95vh'}}>
          {regions && <DraftRegionOutline regions={regions} population={doc.pages[0].draftContext?.travel?.population} lang="zh" submit={submit} insert={submit}/>}
          <DraftDocumentPreview presentation={presentation} pageIndex={0} lang="zh"/>
        </div>
      </div>)
    }
    window.observe = () => [...document.querySelectorAll('.zx-panel-body')].map(body => {
      const el = body.querySelector('[_echarts_instance_]')
      const chart = el && getInstanceByDom(el)
      const series = chart?.getOption()?.series
      return { text: body.innerText.slice(0,100), marks: body.querySelectorAll('svg path,svg rect,svg circle,canvas').length,
        series: series?.map(s => [s.type, s.data?.length]), width: Math.round(body.getBoundingClientRect().width) }
    })
  ` },
})
const browser = await chromium.launch({ executablePath })
const read = async path => JSON.parse(await readFile(join(evidence, path), 'utf8'))
const results = {}
try {
  const page = await browser.newPage()
  await page.route(/^https?:/u, route => route.abort())
  page.on('pageerror', err => console.warn(err.message))
  await page.setContent('<!doctype html><meta charset="utf-8"><div id="app"></div>')
  await page.addScriptTag({ content: result.outputFiles[0].text })
  async function render(doc, key, theme = 'light') {
    const start = performance.now()
    await page.evaluate(input => window.show(input), { doc, key, theme })
    await page.waitForFunction(key => document.querySelector('[data-key]')?.dataset.key === key &&
      ['checked','reflowed','fallback','outline'].includes(document.querySelector('[data-preview-review]')?.dataset.previewReview), key, { timeout: 5000 })
    await page.waitForTimeout(250)
    const panels = await page.evaluate(() => window.observe())
    const status = await page.locator('[data-preview-review]').getAttribute('data-preview-review')
    results[key] = { panels, status, ms: Math.round(performance.now() - start) }
    return panels
  }
  const docs = await read('guided.json')
  for (const width of [1200, 748, 620]) for (const theme of ['light','dark']) {
    await page.setViewportSize({ width, height: 810 })
    const key = theme + width
    const first = await render(docs[0], key, theme)
    assert.equal(first.length, 1)
    await page.getByText('稍后再做').click({ timeout: 1500 })
    assert.equal(await page.evaluate(() => window.reply), '')
    await page.getByText('继续确认', {exact:false}).click()
    await page.getByRole('button', { name:'部门全员', exact:true }).click()
    assert.equal(await page.evaluate(() => window.reply), '部门人均出差次数按部门全员计算')
    const last = await render(docs[2], key + '-changed', theme)
    assert.equal(last.length, 2)
    assert.ok([...first, ...last].every(panel => panel.marks && panel.width > 0))
    await page.getByRole('button', { name:'改按部门全员', exact:true }).click()
    assert.equal(await page.evaluate(() => window.reply), '部门人均出差次数按部门全员计算')
    await page.screenshot({ path: join(evidence, key + '.png') })
  }
  await page.setViewportSize({ width: 1200, height: 850 })
  for (const folder of ['real','corrections']) {
    if (!existsSync(join(evidence, folder))) continue
    for (const name of await readdir(join(evidence, folder))) {
    if (!/^(?:single|multi|shape|metric|edit)\d+\.json$/.test(name)) continue
    const { id, turns } = await read(folder + '/' + name)
    const doc = turns.find(t => t.doc)?.doc
    if (!doc) continue
    const key = folder === 'real' ? id : 'retry-' + id
    try { await render(doc, key) } catch (error) { results[key] = { error: error.message } }
    }
  }
} finally {
  await writeFile(join(evidence, 'preview.json'), JSON.stringify(results))
  console.log('Rendered', Object.keys(results).length)
  await browser.close()
}
