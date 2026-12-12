import { echartsGLResolver } from '../scripts/echarts-gl-resolver.mjs'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

const plugin = resolve(import.meta.dirname, '..')
const modules = resolve(plugin, '../../node_modules/.pnpm')
const require = createRequire(import.meta.url)
const executablePath = process.env.ZX_EDITOR_CHROMIUM

test('the narrow component picker supports keyboard tabs, purpose search, preview, and bound insertion', {
  skip: executablePath ? false : 'Set ZX_EDITOR_CHROMIUM to an installed Chromium executable',
}, async () => {
  const { build } = require(join(modules, 'esbuild@0.28.2/node_modules/esbuild'))
  const { chromium } = require(join(modules, 'playwright@1.61.1/node_modules/playwright'))
  const script = (await build({
    plugins: [echartsGLResolver],
    stdin: {
      contents: `
        import { createRoot } from 'react-dom/client'
        import { CatalogPage } from './src/client/app/CatalogPage'
        import { VW_CSS } from './src/client/app/vw.css'
        import { makeT } from './src/client/i18n'
        const style = document.createElement('style')
        style.textContent = VW_CSS
        document.head.append(style)
        const sources = [{ id: 'sales', name: '分部收入', kind: 'inline', rows: [{ 区域: '华东', 销售额: 128 }] }]
        const actions = []
        window.actions = actions
        createRoot(document.getElementById('app')).render(<CatalogPage lang="zh" t={makeT('zh')} sources={sources}
          onOpen={id => actions.push({ preview: id })} onAdd={(id, binding) => actions.push({ add: id, ...binding })} />)
      `,
      loader: 'tsx',
      resolveDir: plugin,
    },
    bundle: true,
    jsx: 'automatic',
    write: false,
    nodePaths: [join(modules, 'react@18.3.1/node_modules'), join(modules, 'react-dom@18.3.1_react@18.3.1/node_modules')],
    define: { 'process.env.NODE_ENV': '"production"' },
  })).outputFiles[0].text
  const browser = await chromium.launch({ executablePath })
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 670 } })
    await page.setContent('<!doctype html><meta charset="utf-8"><div id="app" class="vw-root"></div>')
    await page.addScriptTag({ content: script })
    const tabs = page.getByRole('tab')
    await tabs.first().waitFor()
    assert.deepEqual(await tabs.allTextContents(), ['图表', '表格', '指标', '信息', '筛选'])
    await tabs.first().focus()
    await page.keyboard.press('End')
    assert.equal(await tabs.last().getAttribute('aria-selected'), 'true')
    await page.getByRole('searchbox').fill('我想看各区域收入占比')
    assert.equal(await tabs.first().getAttribute('aria-selected'), 'true')
    const row = page.getByRole('listitem').filter({ hasText: '环形图' })
    assert.match(await row.innerText(), /可用数据：分部收入/u)
    await row.getByRole('button', { name: /查看详情/u }).click()
    await row.getByRole('button', { name: /添加到画布/u }).click()
    assert.deepEqual(await page.evaluate(() => window.actions), [
      { preview: 'dsh-context.donut' },
      { add: 'dsh-context.donut', sourceId: 'sales', mapping: { category: '区域', value: '销售额' } },
    ])
    await page.getByRole('searchbox').fill('ui.tag')
    await page.getByRole('status').getByText('未找到匹配的组件').waitFor()
    assert.equal(await page.locator('.vw-library').evaluate(node => node.scrollWidth <= node.clientWidth), true)
  } finally {
    await browser.close()
  }
})
