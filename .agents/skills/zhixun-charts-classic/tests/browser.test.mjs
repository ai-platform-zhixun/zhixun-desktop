import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { makeDshellTheme } from '../assets/dshell-echarts.mjs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../../../..')
const requireHost = createRequire(join(root, 'apps/web/package.json'))
const requirePlugin = createRequire(join(root, 'plugin-project/dsh-worktable/01_content/package.json'))
const { chromium } = requireHost('playwright')
const { buildSync } = requirePlugin('esbuild')
const edge = process.env.DSH_TEST_CHROMIUM ?? [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(existsSync)
const outputs = join(root, '.local/zhixun-dshell-demos')

const samples = [
  ['hiring.html', '招聘与人员概览', ['.dshell-stat', '.dshell-table', '.dshell-progress', '.dshell-badgeWait']],
  ['delivery.html', '项目交付看板', ['.dshell-stat', '.dshell-table', '.dshell-listItem', '.dshell-progress', '.dshell-badgeDone']],
  ['policy.html', '制度复核工作台', ['.dshell-kvRow', '.dshell-listItem', '.dshell-divider', '.dshell-badgeWait']],
]

test('portable dashboard generation validates and escapes structured content', async () => {
  const { renderDashboard } = await import('../scripts/render-dashboard.mjs')
  const html = renderDashboard({ title: '制度 <草案>', sections: [{ title: '要点', blocks: [{ type: 'text', items: ['资料 & 来源'] }] }] })
  assert.match(html, /制度 &lt;草案&gt;/)
  assert.match(html, /资料 &amp; 来源/)
  assert.match(html, /<main class="dshell dshell-page dshell-theme-dark">/)
  assert.match(renderDashboard({ title: '浅色示例', theme: 'light' }), /<main class="dshell dshell-page dshell-theme-light">/)
  assert.throws(() => renderDashboard({ title: '主题测试', theme: 'custom' }), /主题/)
  assert.doesNotMatch(html.replace(/<style>[\s\S]*?<\/style>/g, ''), /<script|<link rel="stylesheet"/)
  assert.throws(() => renderDashboard({ title: '进度', sections: [{ title: '工期', blocks: [{ type: 'progress', items: [{ label: '越界', value: 101 }] }] }] }), /百分比/)
})

test('all static and React combinations render offline and fit narrow windows', async () => {
  assert.ok(edge, '需要本机 Edge、Chrome 或 DSH_TEST_CHROMIUM')
  const browser = await chromium.launch({ executablePath: edge, args: ['--disable-background-networking'] })
  try {
    const page = await browser.newPage()
    const network = []
    await page.route(/^https?:\/\//, route => { network.push(route.request().url()); return route.abort() })
    for (const width of [360, 820, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      for (const [file, title, selectors] of samples) {
        await page.goto(pathToFileURL(join(outputs, file)).href)
        assert.equal(await page.getByRole('heading', { level: 1 }).innerText(), title)
        assert.equal(await page.locator('.dshell').evaluate(el => getComputedStyle(el).display), 'flex')
        assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(11, 14, 20)')
        for (const selector of selectors) assert.ok(await page.locator(selector).first().isVisible(), file + ' ' + selector)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), file + ' 在 ' + width + 'px 发生横向溢出')
      }
      await page.goto(pathToFileURL(join(outputs, 'components.html')).href)
      for (const [selector, color] of [['.dshell-badgeDone', 'rgb(63, 185, 80)'], ['.dshell-badgeWait', 'rgb(210, 153, 34)'], ['.dshell-btnDanger', 'rgb(248, 81, 73)']]) {
        assert.equal(await page.locator(selector).first().evaluate(el => getComputedStyle(el).color), color)
      }
      for (const selector of ['.dshell-badge', '.dshell-dot', '.dshell-btnGhost', '.dshell-progressBar', '.dshell-input', '.dshell-textarea', '.dshell-table', '.dshell-kvRow', '.dshell-tabs']) {
        assert.ok(await page.locator(selector).first().isVisible(), selector)
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      await page.goto(pathToFileURL(join(outputs, 'react-dashboard.html')).href)
      await page.getByRole('heading', { name: '交付事项管理' }).waitFor()
      for (const selector of ['.dshell-stat', '.dshell-tabs', '.dshell-badge', '.dshell-btnDanger', '.dshell-table', '.dshell-input', '.dshell-textarea']) {
        assert.ok(await page.locator(selector).first().isVisible(), selector)
      }
      assert.equal(await page.locator('.dshell-scope').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(11, 14, 20)')
      assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(24, 30, 41)')
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      await page.getByRole('button', { name: '待处理' }).click()
      assert.equal(await page.locator('.dshell-table tbody tr').count(), 2)
      await page.getByRole('searchbox').fill('年度预算')
      assert.equal(await page.locator('.dshell-table tbody tr').count(), 1)
      await page.getByRole('button', { name: '清空筛选' }).click()
      assert.equal(await page.locator('.dshell-table tbody tr').count(), 4)
      await page.getByRole('textbox', { name: '跟进备注' }).fill('确认上线时间')
      await page.getByRole('button', { name: '记录备注' }).click()
      assert.equal(await page.getByRole('status').innerText(), '确认上线时间')
      await page.getByRole('button', { name: '清空备注' }).click()
      assert.equal(await page.getByRole('status').count(), 0)
    }
    assert.deepEqual(network, [])

    const preview = buildSync({
      entryPoints: [join(root, 'plugin-project/dsh-worktable/01_content/src/client/staticPreview.ts')],
      bundle: true, write: false, format: 'iife', globalName: 'WorktablePreview',
    }).outputFiles[0].text
    await page.goto('about:blank')
    await page.addScriptTag({ content: preview })
    for (const [file, title] of samples) {
      const html = readFileSync(join(outputs, file), 'utf8')
      await page.evaluate(({ html, file }) => {
        document.body.replaceChildren()
        const iframe = document.createElement('iframe')
        iframe.setAttribute('sandbox', '')
        iframe.srcdoc = WorktablePreview.staticPreviewDocument(html, 'http://127.0.0.1/fixture/' + file, 'http://127.0.0.1/fixture/')
        document.body.append(iframe)
      }, { html, file })
      const heading = page.frameLocator('iframe').getByRole('heading', { name: title })
      await heading.waitFor({ state: 'visible' })
      assert.equal(await heading.evaluate(el => getComputedStyle(el).fontSize), '19px')
    }
    assert.deepEqual(network, [])
  } finally {
    await browser.close()
  }
})


test('the chart theme keeps dShell defaults and honors the host color aliases', () => {
  const fallback = makeDshellTheme()
  assert.deepEqual(fallback.color.slice(0, 3), ['#4f8ef7', '#3fb950', '#d29922'])
  assert.equal(fallback.valueAxis.splitLine.lineStyle.color, '#262b36')
  assert.equal(fallback.tooltip.backgroundColor, '#0b0e14')
  const values = { '--dsw-alias-state-accent-primary': '#9b59b6', '--dsw-alias-label-secondary': '#bfc9d8' }
  const custom = makeDshellTheme({ getPropertyValue: (name) => values[name] ?? '' })
  assert.equal(custom.color[0], '#9b59b6')
  assert.equal(custom.categoryAxis.axisLabel.color, '#bfc9d8')
})

test('the dsh-context validation page opens from the gallery and links chart and rows offline', async () => {
  assert.ok(edge, '需要本机 Edge、Chrome 或 DSH_TEST_CHROMIUM')
  const browser = await chromium.launch({ executablePath: edge, args: ['--disable-background-networking'] })
  try {
    const page = await browser.newPage()
    const requests = []
    await page.route(/^https?:\/\//, route => { requests.push(route.request().url()); return route.abort() })
    await page.goto(pathToFileURL(join(outputs, 'index.html')).href)
    await page.getByRole('link', { name: /^项目交付构成/ }).click()
    await page.getByRole('heading', { level: 1, name: '项目交付构成' }).waitFor()
    assert.equal(await page.locator('.lc-donut-center b').innerText(), '60')
    assert.deepEqual(await page.locator('.lc-sl-pct').allInnerTexts(), ['70%', '20%', '10%'])
    assert.equal(await page.locator('.lc-donut-seg').count(), 3)

    for (const width of [360, 1000]) {
      await page.setViewportSize({ width, height: 600 })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    }

    const pending = page.locator('.lc-sl-row').filter({ hasText: '待验收' })
    await pending.focus()
    const selected = page.locator('.lc-donut-seg-on')
    assert.equal(await selected.evaluate(el => getComputedStyle(el).stroke), 'rgb(255, 157, 0)')
    assert.equal(await pending.evaluate(el => el.classList.contains('lc-sl-row-on')), true)
    await pending.blur()
    const chart = await page.locator('.lc-donut svg').boundingBox()
    assert.ok(chart)
    const rightEdgeOfRing = chart.x + chart.width * (0.5 + 15.9155 / 42)
    await page.mouse.move(rightEdgeOfRing, chart.y + chart.height / 2)
    assert.equal(await page.locator('.lc-sl-row-on .lc-sl-label').innerText(), '已交付')
    await pending.hover()
    await page.waitForFunction(() => {
      const dimmed = document.querySelector('.lc-donut-dim .lc-donut-seg:not(.lc-donut-seg-on)')
      return dimmed !== null && Number(getComputedStyle(dimmed).opacity) <= 0.36
    })
    const detail = page.getByRole('region', { name: '事项明细' })
    assert.equal(await detail.getByRole('heading', { level: 3 }).count(), 3)
    await pending.click()
    assert.equal(await pending.getAttribute('aria-pressed'), 'true')
    assert.equal(await page.getByRole('status').innerText(), '待验收 · 12 项')
    assert.equal(await detail.getByRole('heading', { level: 3 }).count(), 1)
    assert.ok(await detail.getByText('业务复核', { exact: true }).isVisible())
    assert.equal(await detail.getByText('功能交付', { exact: true }).count(), 0)
    await page.mouse.move(0, 0)
    assert.equal(await page.locator('.lc-sl-row-on .lc-sl-label').innerText(), '待验收')
    await page.locator('main').screenshot({ path: join(outputs, 'context-donut.png') })
    await detail.getByRole('button', { name: '全部' }).press('Enter')
    assert.equal(await page.getByRole('status').innerText(), '全部状态 · 60 项')
    assert.equal(await detail.getByRole('heading', { level: 3 }).count(), 3)
    await detail.getByRole('button', { name: /^进行中/ }).press('Space')
    assert.equal(await page.getByRole('status').innerText(), '进行中 · 6 项')
    assert.equal(await page.getByRole('button', { name: /^进行中/ }).first().getAttribute('aria-pressed'), 'true')
    assert.deepEqual(requests, [])
  } finally {
    await browser.close()
  }
})


test('chart templates enforce consistent series and numeric inputs', async () => {
  const { renderDashboard } = await import('../scripts/render-dashboard.mjs')
  const renderChart = (block) => renderDashboard({ title: '组件测试', sections: [{ title: '图表', blocks: [block] }] })
  const valid = renderChart({ type: 'donut', items: [{ label: '待复核', value: 4, color: 'amber' }] })
  assert.match(valid, /conic-gradient\(var\(--dshell-chart-amber,#d29922\) 0% 100%\)/)
  assert.match(renderChart({ type: 'timing', items: [] }), /暂无可显示的耗时/)
  assert.throws(() => renderChart({ type: 'donut', items: [{ label: '试验', value: 1, color: 'bad-color' }] }), /颜色/)
  assert.throws(() => renderChart({ type: 'capacity', limit: 10, threshold: 11, items: [{ label: '使用', value: 8, color: 'blue' }] }), /阈值/)
  assert.throws(() => renderChart({ type: 'timeline', series: [{ label: '完成', color: 'green' }], items: [
    { label: '一月', values: [1, 2], trend: 15 },
  ] }), /系列/)
})


async function verifyChartPalette(view, theme) {
  const computed = (selector, property) => view.locator(selector).first().evaluate(
    (el, name) => getComputedStyle(el)[name], property,
  )
  const light = theme === 'light'
  const [body, card, legend, badge, trend, ring, axis, threshold, track] = await Promise.all([
    computed('body', 'backgroundColor'), computed('.dshell-card', 'backgroundColor'),
    computed('.dshell-chartLegend small', 'color'), computed('.dshell-badgeWait', 'color'),
    computed('.dshell-timelineLine', 'backgroundColor'), computed('.dshell-donutGraphic', 'backgroundImage'),
    computed('.dshell-timelineAxis', 'color'), computed('.dshell-capacityMark', 'backgroundColor'),
    computed('.dshell-colorBand', 'backgroundColor'),
  ])
  assert.equal(await computed('html', 'colorScheme'), theme)
  assert.equal(body, light ? 'rgb(244, 246, 250)' : 'rgb(11, 14, 20)')
  assert.equal(card, light ? 'rgb(255, 255, 255)' : 'rgba(255, 255, 255, 0.02)')
  assert.equal(legend, light ? 'rgb(79, 91, 112)' : 'rgb(154, 164, 178)')
  assert.equal(axis, legend)
  assert.equal(badge, light ? 'rgb(152, 87, 0)' : 'rgb(210, 153, 34)')
  assert.equal(trend, light ? 'rgb(32, 37, 47)' : 'rgb(202, 213, 227)')
  assert.equal(threshold, light ? 'rgb(139, 72, 0)' : 'rgb(246, 209, 109)')
  assert.equal(track, light ? 'rgb(227, 232, 240)' : 'rgb(38, 43, 54)')
  assert.match(ring, light ? /conic-gradient\(rgb\(26, 116, 69\)/ : /conic-gradient\(rgb\(63, 185, 80\)/)
}

test('the five chart templates retain layout, palette and data in both themes and the worktable sandbox', async () => {
  assert.ok(edge, '需要本机 Edge、Chrome 或 DSH_TEST_CHROMIUM')
  const browser = await chromium.launch({ executablePath: edge, args: ['--disable-background-networking'] })
  try {
    const page = await browser.newPage({ viewport: { width: 1120, height: 900 } })
    const requests = []
    await page.route(/^https?:\/\//, route => { requests.push(route.request().url()); return route.abort() })
    const preview = buildSync({
      entryPoints: [join(root, 'plugin-project/dsh-worktable/01_content/src/client/staticPreview.ts')],
      bundle: true, write: false, format: 'iife', globalName: 'WorktablePreview',
    }).outputFiles[0].text
    let baseline
    for (const [theme, id, label] of [['dark', 'context-charts', '深色'], ['light', 'context-charts-light', '浅色']]) {
      await page.emulateMedia({ colorScheme: theme === 'dark' ? 'light' : 'dark' })
      await page.setViewportSize({ width: 1120, height: 900 })
      await page.goto(pathToFileURL(join(outputs, 'index.html')).href)
      await page.getByRole('link', { name: new RegExp('^多图组合 · ' + label) }).click()
      const main = page.locator('main')
      await page.getByRole('heading', { level: 1, name: '交付进度与资源分布' }).waitFor()
      await verifyChartPalette(page, theme)
      assert.deepEqual(await page.locator('.dshell-donutCenter strong').allInnerTexts(), ['60', '54'])
      assert.equal(await page.locator('.dshell-timeStrip .dshell-colorBand > span').count(), 5)
      assert.match(await page.locator('.dshell-capacitySummary').innerText(), /已用 80%/)
      assert.equal(await page.locator('.dshell-capacityMark').evaluate(el => el.style.left), '87.5%')
      assert.equal(await page.locator('.dshell-chartColumn').count(), 5)
      assert.equal(await page.locator('.dshell-timelineLine').count(), 4)
      assert.match(await page.locator('.dshell-timelineLine').first().evaluate(el => getComputedStyle(el).clipPath), /polygon/)
      await page.locator('.dshell-breakdown summary').filter({ hasText: '待验收' }).click()
      assert.ok(await page.getByText('业务复核', { exact: true }).isVisible())
      const layout = await main.locator('.dshell-card').evaluateAll(cards => cards.map(card => {
        const { x, y, width, height } = card.getBoundingClientRect()
        return { x, y, width, height, text: card.innerText }
      }))
      baseline ??= layout
      assert.deepEqual(layout, baseline)
      await main.screenshot({ path: join(outputs, id + '.png') })
      await page.setViewportSize({ width: 360, height: 900 })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))

      const html = readFileSync(join(outputs, id + '.html'), 'utf8')
      await page.goto('about:blank')
      await page.addScriptTag({ content: preview })
      await page.evaluate(({ html, id }) => {
        const iframe = document.createElement('iframe')
        iframe.setAttribute('sandbox', '')
        iframe.style.cssText = 'width:100%;height:850px;border:0'
        iframe.srcdoc = WorktablePreview.staticPreviewDocument(html, 'http://127.0.0.1/fixture/' + id + '.html', 'http://127.0.0.1/fixture/')
        document.body.append(iframe)
      }, { html, id })
      const frame = page.frameLocator('iframe')
      await frame.getByRole('heading', { level: 1, name: '交付进度与资源分布' }).waitFor()
      await verifyChartPalette(frame, theme)
      for (const selector of ['.dshell-donutGraphic', '.dshell-timeStrip', '.dshell-capacityMark', '.dshell-breakdown summary', '.dshell-timelineDot']) {
        assert.ok(await frame.locator(selector).first().isVisible(), selector)
      }
      await frame.locator('.dshell-breakdown summary').filter({ hasText: '待验收' }).click()
      assert.ok(await frame.getByText('业务复核', { exact: true }).isVisible())
      await frame.getByText('查看时间线数据', { exact: true }).click()
      assert.equal(await frame.locator('.dshell-chartDetails table tbody tr').count(), 5)
    }
    assert.deepEqual(requests, [])
  } finally {
    await browser.close()
  }
})

