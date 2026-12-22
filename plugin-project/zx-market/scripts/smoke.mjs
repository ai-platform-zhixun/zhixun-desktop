import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../..', import.meta.url))
const { chromium } = createRequire(new URL('../../../apps/web/package.json', import.meta.url))('playwright')
const home = await mkdtemp(join(tmpdir(), 'zx-market-smoke-'))
const managedPreview = join(home, 'managed-market.patch.yml')
await writeFile(managedPreview, `- id: ui-settings-general
  config:
    welcomeNoticeVersion: '2026-09-28.1'
- id: ui-settings-models
  config:
    credentialOnboarding: false
- id: plugin-manager
  disabled: true
- id: tool-plugin-manager
  disabled: true
- id: plugin-market
  disabled: true
- id: ui-plugin-manager
  disabled: true
- id: ui-plugin-market
  disabled: true
`)
const child = spawn(process.execPath, ['--import', 'tsx/esm', 'apps/cli/src/bin.ts', 'web',
  '--patch', 'apps/web/tests/pin-browse-picker.overlay.yml', '--patch', 'plugin-project/zx-market/preview.patch.yml',
  '--patch', 'apps/desktop/resources/desktop-pilot.patch.yml', '--patch', managedPreview,
  '--no-open', '--host', '127.0.0.1', '--port', '0'], {
  cwd: root, env: { ...process.env, DSH_HOME: home, DSH_TELEMETRY_DISABLED: '1' },
  stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
})
const exited = once(child, 'exit')
let output = ''
let browser
try {
  const url = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Market preview did not start within 45 seconds')), 45_000)
    const onOutput = chunk => {
      output = (output + chunk.toString()).slice(-12_000)
      const url = output.match(/http:\/\/127\.0\.0\.1:\d+\/\?token=[^\s]+/)?.[0]
      if (url !== undefined) { clearTimeout(timer); resolve(url) }
    }
    child.stdout.on('data', onOutput)
    child.stderr.on('data', onOutput)
    void exited.then(([code]) => { clearTimeout(timer); reject(new Error(`Market preview exited with code ${code}`)) }, reject)
  })
  const origin = new URL(url).origin
  browser = await chromium.launch({ executablePath: process.env.ZX_MARKET_BROWSER })
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1360, height: 840 } })
  const external = []
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin || !['http:', 'https:'].includes(url.protocol)) return route.continue()
    external.push(url.origin)
    return route.abort()
  })
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: '插件市场Pro', exact: true }).click({ timeout: 20_000 })
  const market = page.locator('.dsh_market_section')
  await market.getByText('智询上下文', { exact: true }).waitFor()
  const cards = market.locator('.dsh_market_catalogCard:visible')
  assert.equal(await cards.count(), 5)
  const screenshot = process.env.ZX_MARKET_SCREENSHOT_DIR
  if (screenshot) await market.screenshot({ path: join(screenshot, 'market-plugins.png') })
  await cards.filter({ has: page.getByText('智询上下文', { exact: true }) }).getByRole('button', { name: '查看详情' }).click()
  const pluginDetail = page.getByRole('dialog', { name: '智询上下文' })
  await pluginDetail.getByText('随包提供', { exact: true }).waitFor()
  await pluginDetail.getByRole('button', { name: '关闭', exact: true }).last().click()
  const pluginSearch = market.locator('input[type="search"]').first()
  await pluginSearch.fill('zx-context')
  await market.getByText('智询上下文', { exact: true }).waitFor()
  assert.equal(await cards.count(), 1)
  assert.equal(await market.getByText('智询技能中心', { exact: true }).count(), 0)
  await pluginSearch.clear()
  await market.getByRole('tab', { name: '技能', exact: true }).click()
  await market.getByText('会议纪要', { exact: true }).waitFor()
  assert.equal(await cards.count(), 22)
  for (const title of ['Office task routing', 'Word documents', 'PowerPoint presentations', 'Excel workbooks']) {
    await market.getByText(title, { exact: true }).waitFor()
  }
  if (screenshot) await market.screenshot({ path: join(screenshot, 'market-skills.png') })
  await cards.filter({ has: page.getByText('会议纪要', { exact: true }) }).getByRole('button', { name: '查看详情' }).click()
  await page.getByRole('dialog', { name: '会议纪要' }).waitFor()
  await page.getByRole('dialog', { name: '会议纪要' }).getByRole('button', { name: '关闭', exact: true }).last().click()
  await market.getByRole('tab', { name: 'MCP', exact: true }).click()
  await market.getByRole('tabpanel', { name: 'MCP' }).waitFor()
  assert.equal(await cards.count(), 0)
  if (screenshot) await market.screenshot({ path: join(screenshot, 'market-mcp.png') })
  assert.equal(await market.locator('a[href^="http"]:visible').count(), 0)
  await page.setViewportSize({ width: 640, height: 760 })
  await market.getByRole('tab', { name: '插件', exact: true }).click()
  await market.getByText('智询上下文', { exact: true }).waitFor()
  assert.equal(await market.evaluate(node => node.scrollWidth <= node.clientWidth), true)
  assert.deepEqual(external, [], 'The preview must not request external HTTP resources')
  console.log('Offline market smoke passed (upstream cards, local Host, search, plugin and skill detail, MCP, narrow layout)')
} catch (error) {
  console.error(output.replaceAll(/([?&]token=)[^\s]+/g, '$1<redacted>'))
  throw error
} finally {
  await browser?.close()
  if (child.exitCode === null && child.signalCode === null) child.kill()
  await exited.catch(() => undefined)
  await rm(home, { recursive: true, force: true })
}
