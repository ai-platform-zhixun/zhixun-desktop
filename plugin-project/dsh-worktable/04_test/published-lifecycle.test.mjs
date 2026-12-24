import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const plugin = createRequire(new URL('../01_content/package.json', import.meta.url))
const host = createRequire(new URL('../../../apps/web/package.json', import.meta.url))
const { chromium } = host('playwright')
const executablePath = process.env.DSH_TEST_CHROMIUM ?? [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(existsSync)

test('published worktables follow main panel registration and release subscriptions', async () => {
  assert.ok(executablePath)
  const { outputFiles } = plugin('esbuild').buildSync({
    stdin: { resolveDir: fileURLToPath(new URL('../01_content/', import.meta.url)), loader: 'tsx', contents: `
      import { createRoot } from 'react-dom/client'
      import { createPublishedViews } from './src/client/published'
      import { css } from './src/client/styles'
      document.head.appendChild(document.createElement('style')).textContent = css
      const legacyOrder = ['zx-office/sheets','zx-visual-workbench','zx-office/docs','zx-office/templates','zx-office','zx-office/slides','unavailable']
      localStorage.setItem('dsh.worktable.order.v1', JSON.stringify(legacyOrder))
      const listeners = new Set()
      const panels = new Set()
      const layout = {
        panelInfo: { getSnapshot: () => ({ activePanelId: null }), subscribe: () => () => {} },
        selectPanel(id, opts) { window.selection = [id, opts] },
      }
      const { Drawer } = createPublishedViews(layout, {
        entries: () => Array.from(panels, key => ({ options: { key } })),
        subscribe(name, listener) { listeners.add(listener); return () => listeners.delete(listener) },
      })
      const root = createRoot(document.body.appendChild(document.createElement('div')))
      root.render(<><Drawer wide /><Drawer wide={false} /></>)
      window.update = ids => {
        panels.clear()
        ids.forEach(id => panels.add(id))
        listeners.forEach(listener => listener())
      }
      window.dispose = () => { root.unmount(); return listeners.size }
    ` },
    nodePaths: [fileURLToPath(new URL('../../../apps/web/node_modules', import.meta.url))],
    loader: { '.css': 'text' }, bundle: true, write: false, jsx: 'automatic', format: 'iife',
  })
  const browser = await chromium.launch({ executablePath })
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(5000)
    await page.route('http://localhost/**', route => route.fulfill({contentType:'text/html',body:'<body></body>'}))
    await page.goto('http://localhost/')
    await page.addScriptTag({ content: outputFiles[0].text })
    const office = page.getByRole('button', { name: '文档工作台' })
    const governance = page.getByRole('button', { name: '数据治理工作台' })
    await page.getByRole('button', { name: '个人工作台' }).first().waitFor()
    assert.equal(await office.count(), 0)
    assert.equal(await governance.count(), 0)
    const hr = page.getByRole('button', { name: '人力画像工作台' })
    assert.equal(await hr.count(), 0)
    await page.evaluate(() => window.update(['zx-hr-profile']))
    await hr.first().waitFor({ timeout: 3000 })
    assert.equal(await hr.count(), 2)
    await hr.first().click()
    assert.deepEqual(await page.evaluate(() => window.selection), ['zx-hr-profile', { collapseSidebar: true }])
    await page.evaluate(() => window.update([]))
    await hr.first().waitFor({ state: 'detached' })
    const ontology = page.getByRole('button', { name: '业务本体工作台' })
    assert.equal(await ontology.count(), 0)
    await page.evaluate(() => window.update(['zx-data-workbench']))
    await ontology.first().waitFor()
    assert.equal(await ontology.locator('svg').count(), 2)
    await ontology.first().click()
    assert.deepEqual(await page.evaluate(() => window.selection), ['zx-data-workbench', { collapseSidebar: true }])
    await page.evaluate(() => window.update([]))
    await ontology.first().waitFor({ state: 'detached' })
    for (let i = 0; i < 2; i++) {
      await page.evaluate(() => window.update(['zx-governance', 'unknown']))
      await governance.first().waitFor()
      assert.equal(await governance.count(), 2)
      for (const entry of await governance.all()) {
        await entry.click()
        assert.deepEqual(await page.evaluate(() => window.selection), ['zx-governance', { collapseSidebar: true }])
      }
      await page.evaluate(() => window.update(['zx-office', 'zx-visual-workbench', 'unknown']))
      await office.first().waitFor()
      assert.equal(await governance.count(), 0)
      assert.equal(await office.count(), 2)
      await office.first().click()
      assert.deepEqual(await page.evaluate(() => window.selection), ['zx-office', { collapseSidebar: true }])
      await page.getByTitle('管理工作台').first().click()
      const dialog = page.getByRole('dialog', {name:'管理工作台'})
      const names = dialog.locator('.dsh-wt_itemName')
      assert.deepEqual(await names.allTextContents(), i ? ['个人工作台','数图工作台','文档工作台'] : ['数图工作台','文档工作台','个人工作台'])
      assert.doesNotMatch(await dialog.innerText(), /＋|模板中心|文字|表格|演示/)
      if (!i) await page.getByTitle('置顶个人工作台').click()
      assert.deepEqual(await names.allTextContents(), ['个人工作台','数图工作台','文档工作台'])
      await page.getByRole('button',{name:'完成'}).last().click()
      assert.equal(await page.getByRole('button',{name:/^(文字|表格|演示|模板中心)$/}).count(),0)
      const saved = await page.evaluate(()=>JSON.parse(localStorage.getItem('dsh.worktable.order.v1')))
      assert.ok(saved.includes('unavailable'))
      assert.ok(!saved.some(id => id.startsWith('zx-office/')))
      await page.evaluate(() => window.update(['zx-visual-workbench']))
      await office.first().waitFor({state:'detached'})
      assert.equal(await page.getByRole('button', { name: '数图工作台' }).count(), 2)
    }
    assert.equal(await page.evaluate(() => window.dispose()), 0)
  } finally {
    await browser.close()
  }
})
