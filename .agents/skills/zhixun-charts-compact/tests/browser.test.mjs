import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { makeScopedSkin, renderComponent } from '../../zhixun-charts-classic/scripts/render-dashboard.mjs'
import { makeContextStyles, renderContextComponent } from '../scripts/render-dashboard.mjs'

const root = fileURLToPath(new URL('../../../../', import.meta.url))
const out = join(root, '.local/zhixun-dshell-demos')
const requireWeb = createRequire(join(root, 'apps/web/package.json'))
const requireWorktable = createRequire(join(root, 'plugin-project/dsh-worktable/01_content/package.json'))
const { chromium } = requireWeb('playwright')
const { buildSync } = requireWorktable('esbuild')
const executablePath = process.env.DSH_TEST_CHROMIUM ?? [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(existsSync)

function buildPreviewSanitizer() {
  return buildSync({
    entryPoints: [join(root, 'plugin-project/dsh-worktable/01_content/src/client/staticPreview.ts')],
    bundle: true, write: false, format: 'iife', globalName: 'WorktablePreview',
  }).outputFiles[0].text
}

async function mountStaticPreview(page, sanitizer, html) {
  await page.goto('about:blank')
  await page.addScriptTag({ content: sanitizer })
  await page.evaluate(markup => {
    document.body.style.margin = '0'
    const frame = document.createElement('iframe')
    frame.setAttribute('sandbox', '')
    frame.style.cssText = 'display:block;width:100%;height:900px;border:0'
    frame.srcdoc = WorktablePreview.staticPreviewDocument(markup, 'http://127.0.0.1/preview/chart.html', 'http://127.0.0.1/preview/')
    document.body.append(frame)
  }, html)
  return page.frameLocator('iframe')
}

test('both component styles can render inside one host without applying document styles', async () => {
  assert.ok(executablePath, '需要本机 Edge、Chrome 或 DSH_TEST_CHROMIUM')
  const card = { title: '事项构成', blocks: [{ type: 'donut', items: [
    { label: '已交付', value: 42, color: 'green' }, { label: '待验收', value: 18, color: 'amber' },
  ] }] }
  const dshell = renderComponent(card)
  const context = renderContextComponent(card)
  for (const fragment of [dshell, context]) {
    assert.match(fragment, /^<section\b/)
    assert.doesNotMatch(fragment, /<!doctype|<(?:html|head|body|style|main)\b/i)
  }
  const browser = await chromium.launch({ executablePath, args: ['--disable-background-networking'] })
  try {
    const page = await browser.newPage()
    await page.setContent('<!doctype html><style>body{background:#faf2dc;font-size:18px}'
      + makeScopedSkin() + makeContextStyles() + '</style><p id="host" class="context-card dshell-card">宿主内容</p>'
      + `<div class="dshell-scope dshell-theme-light">${dshell}</div>`
      + `<div class="context-scope context-theme-dark">${context}</div>`)
    const body = await page.locator('body').evaluate(el => ({
      background: getComputedStyle(el).backgroundColor, size: getComputedStyle(el).fontSize,
      scheme: getComputedStyle(document.documentElement).colorScheme,
    }))
    assert.deepEqual(body, { background: 'rgb(250, 242, 220)', size: '18px', scheme: 'normal' })
    assert.equal(await page.locator('#host').evaluate(el => getComputedStyle(el).display), 'block')
    const dshellCard = page.locator('.dshell-scope .dshell-card')
    const contextCard = page.locator('.context-scope .context-card')
    assert.equal(await dshellCard.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)')
    assert.equal(await contextCard.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(35, 35, 36)')
    assert.equal(await page.locator('.context-ring').evaluate(el => el.offsetWidth), 96)
    assert.deepEqual(await page.locator('.dshell-donutCenter strong,.context-ring-center strong').allInnerTexts(), ['60', '60'])
    await page.locator('.dshell-scope').evaluate(el => el.classList.remove('dshell-theme-light'))
    await page.locator('.context-scope').evaluate(el => el.classList.add('context-theme-light'))
    assert.equal(await dshellCard.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(255, 255, 255, 0.02)')
    assert.equal(await contextCard.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)')

    await page.goto(pathToFileURL(join(out, 'index.html')).href)
    await page.getByRole('link', { name: /^环形图组件样式/ }).click()
    assert.deepEqual(await page.locator('.ring-sample figcaption').allInnerTexts(), [
      'dShell · 深色', 'dsh-context · 深色', 'dShell · 浅色', 'dsh-context · 浅色',
    ])
    assert.deepEqual(await page.locator('.dshell-donutCenter strong,.context-ring-center strong').allInnerTexts(), ['60', '60', '60', '60'])
    assert.equal(await page.locator('.ring-sample .context-theme-light .context-card').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)')
    assert.match(await page.locator('.ring-sample .dshell-donutGraphic').first().evaluate(el => getComputedStyle(el).backgroundImage), /conic-gradient/)
    assert.match(await page.locator('.ring-sample .context-ring').first().evaluate(el => getComputedStyle(el, '::before').backgroundImage), /conic-gradient/)
    await page.locator('.ring-preview').screenshot({ path: join(out, 'donut-preview.png') })
    await page.setViewportSize({ width: 360, height: 800 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  } finally {
    await browser.close()
  }
})

async function chartPairBounds(view) {
  return view.locator('.context-panels').first().locator(':scope > .context-card:has(.context-ring-row)').evaluateAll(cards => cards.map(card => {
    const { top, bottom, height } = card.getBoundingClientRect()
    const chartTop = card.querySelector('.context-ring-row').getBoundingClientRect().top
    return { top, bottom, height, chartTop }
  }))
}

async function verifyCardAlignment(view) {
  const [composition, timing] = await chartPairBounds(view)
  assert.equal(composition.top, timing.top, '同排卡片上边缘应对齐')
  assert.equal(composition.bottom, timing.bottom, '同排卡片下边缘应对齐')
  assert.equal(composition.chartTop, timing.chartTop, '绘图区应从同一高度开始')
}

test('the compact themes show identical values to dShell with independent chart geometry', async () => {
  assert.ok(executablePath, '需要本机 Edge、Chrome 或 DSH_TEST_CHROMIUM')
  const source = JSON.parse(readFileSync(new URL('../../zhixun-charts-classic/examples/data/context-charts.json', import.meta.url), 'utf8'))
  const compact = JSON.parse(readFileSync(new URL('../examples/delivery.json', import.meta.url), 'utf8'))
  const byTitle = sections => sections.map(({ title, blocks }) => [title, blocks]).sort(([a], [b]) => a.localeCompare(b))
  assert.deepEqual(byTitle([...compact.sections, ...compact.detailColumns.flat()]), byTitle(source.sections))
  assert.deepEqual(compact.metrics, source.metrics)

  const sanitizer = buildPreviewSanitizer()
  const browser = await chromium.launch({ executablePath, args: ['--disable-background-networking'] })
  try {
    const page = await browser.newPage()
    const requests = []
    await page.route(/^https?:\/\//, route => { requests.push(route.request().url()); return route.abort() })
    for (const [file, mode, bg, gap] of [
      ['context-compact', '深色', 'rgb(35, 35, 36)', '7px'],
      ['context-compact-light', '浅色', 'rgb(255, 255, 255)', '9px'],
    ]) {
      await page.setViewportSize({ width: 1120, height: 900 })
      await page.goto(pathToFileURL(join(out, 'index.html')).href)
      await page.getByRole('link', { name: new RegExp('^dsh-context · ' + mode) }).click()
      const rendered = await page.locator('main').boundingBox()
      assert.equal(rendered.width, 1120)
      await verifyCardAlignment(page)
      assert.equal(await page.locator('main').evaluate(el => getComputedStyle(el).gap), gap)
      assert.equal(await page.locator('.context-card').first().evaluate(el => getComputedStyle(el).backgroundColor), bg)
      assert.equal(await page.locator('.context-ring').first().evaluate(el => el.offsetWidth), 96)
      assert.equal(await page.locator('.context-column').first().evaluate(el => el.offsetWidth), 14)
      assert.match(await page.locator('.context-ring').first().evaluate(el => getComputedStyle(el, '::before').backgroundImage), /rgba\(0, 0, 0, 0\) 0%, rgba\(0, 0, 0, 0\) 0\.25%/)
      assert.deepEqual(await page.locator('.context-ring-center strong').allInnerTexts(), ['60', '54'])
      assert.deepEqual(await page.locator('.context-ring-row').first().locator('.context-share').allInnerTexts(), ['70%', '20%', '10%'])
      assert.equal(await page.locator('.context-time-axis span').count(), 5)
      assert.equal(await page.locator('.context-band').first().locator('span').count(), 5)
      assert.equal(await page.locator('.context-line').count(), 4)
      assert.match(await page.locator('.context-capacity').innerText(), /80% 已用/)
      const row = page.locator('.context-breakdown summary').filter({ hasText: '待验收' })
      await row.click()
      assert.ok(await page.getByText('业务复核', { exact: true }).isVisible())
      await page.locator('main').screenshot({ path: join(out, file + '.png') })
      for (const width of [360, 1600]) {
        await page.setViewportSize({ width, height: 900 })
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
        assert.equal(await page.locator('main').evaluate(el => el.offsetWidth), width)
        if (width === 360) {
          const [composition, timing] = await chartPairBounds(page)
          assert.ok(timing.top > composition.bottom, '窄屏卡片应叠放')
          assert.ok(timing.height > composition.height, '窄屏卡片应各自按内容取高')
        } else {
          await verifyCardAlignment(page)
        }
      }

      const frame = await mountStaticPreview(page, sanitizer, readFileSync(join(out, file + '.html'), 'utf8'))
      assert.equal(await frame.locator('.context-card').first().evaluate(el => getComputedStyle(el).backgroundColor), bg)
      await verifyCardAlignment(frame)
      assert.match(await frame.locator('.context-ring').first().evaluate(el => getComputedStyle(el, '::before').backgroundImage), /conic-gradient/)
      for (const selector of ['.context-band', '.context-marker', '.context-breakdown summary', '.context-line']) {
        assert.ok(await frame.locator(selector).first().isVisible(), selector)
      }
      await frame.getByText('查看时间线数据', { exact: true }).click()
      assert.equal(await frame.locator('.context-table-details table tbody tr').count(), 5)
    }
    assert.deepEqual(requests, [])
  } finally {
    await browser.close()
  }
})

async function verifyTableContents(view) {
  const table = view.getByRole('table').filter({ has: view.getByRole('columnheader', { name: '项目', exact: true }) })
  assert.equal(await table.getByRole('columnheader').count(), 6)
  assert.equal(await table.locator('tbody tr').count(), 3)
  const statuses = ['已交付', '待验收', '进行中']
  const colors = await Promise.all(statuses.map(status => table.getByText(status, { exact: true })
    .evaluate(el => getComputedStyle(el).color)))
  assert.equal(new Set(colors).size, statuses.length)
  const first = await table.locator('tbody tr').first().getByRole('cell').allInnerTexts()
  assert.deepEqual(first.slice(-3), ['0', '42', '已交付'])
  assert.equal(await table.getByRole('columnheader', { name: '待处理项' }).evaluate(el => getComputedStyle(el).textAlign),
    await table.locator('tbody tr').first().getByRole('cell').nth(3).evaluate(el => getComputedStyle(el).textAlign))

  const empty = view.getByRole('table').filter({ has: view.getByRole('columnheader', { name: '异常类型' }) })
  assert.equal(await empty.getByText('暂无数据', { exact: true }).getAttribute('colspan'), '2')
  const facts = view.locator('dl').filter({ has: view.getByText('缺失数据', { exact: true }) })
  assert.deepEqual(await facts.locator('dd').allInnerTexts(), ['本周全部交付事项', '本地演示数据', '0'])
  return table.locator('..')
}

test('both styles and themes retain table layout, status, empty rows and keyboard access', async () => {
  assert.ok(executablePath, '需要本机 Edge、Chrome 或 DSH_TEST_CHROMIUM')
  const sanitizer = buildPreviewSanitizer()
  const browser = await chromium.launch({ executablePath, args: ['--disable-background-networking'] })
  try {
    const page = await browser.newPage()
    const requests = []
    await page.route(/^https?:\/\//, route => { requests.push(route.request().url()); return route.abort() })
    for (const name of ['context-charts', 'context-charts-light', 'context-compact', 'context-compact-light']) {
      const file = join(out, name + '.html')
      await page.goto(pathToFileURL(file).href)
      for (const width of [360, 820, 1280]) {
        await page.setViewportSize({ width, height: 900 })
        const scroll = await verifyTableContents(page)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + ' 整页横向溢出')
        if (width === 360) {
          assert.ok(await scroll.evaluate(el => el.scrollWidth > el.clientWidth))
          await scroll.press('ArrowRight')
          await page.waitForFunction(() => document.activeElement.scrollLeft > 0, undefined, { timeout: 2000 })
        }
      }
      await page.setViewportSize({ width: 360, height: 900 })
      const frame = await mountStaticPreview(page, sanitizer, readFileSync(file, 'utf8'))
      await frame.getByRole('heading', { name: '项目明细表' }).waitFor()
      const scroll = await verifyTableContents(frame)
      assert.ok(await scroll.evaluate(el => el.scrollWidth > el.clientWidth))
      const timeline = frame.getByText('查看时间线数据', { exact: true })
      await timeline.press('Enter')
      const timeTable = frame.getByRole('table').filter({ has: frame.getByRole('columnheader', { name: '时间', exact: true }) })
      assert.equal(await timeTable.locator('tbody tr').count(), 5)
      assert.equal(await timeTable.locator('tbody tr').last().getByRole('cell').last().innerText(), '15')
    }
    assert.deepEqual(requests, [])
  } finally {
    await browser.close()
  }
})

async function verifyCatalog(view) {
  assert.deepEqual(await view.getByRole('heading', { level: 2 }).allInnerTexts(), [
    '环形图', '柱状图', '折线图', '堆叠条形图', '热力图', '时间轴图', '雷达图', '关系网络图',
    '指标卡', '进度条', '数据表格', '信息列表', '标签', '图标', '信息卡',
  ])
  for (const [selector, count] of [
    ['.zc-bar', 5], ['.zc-point', 5], ['.zc-line', 4], ['.zc-stack-segment', 9], ['.zc-heat-cell', 15],
    ['.zc-event', 3], ['.zc-radar-grid', 4], ['.zc-node', 4], ['.zc-edge', 4], ['.zc-metric', 3],
    ['.zc-icons i', 6], ['.zc-tags span', 3], ['.zc-info dt', 2],
  ]) {
    assert.equal(await view.locator(selector).count(), count, selector)
    assert.ok(await view.locator(selector).first().isVisible(), selector)
  }
  assert.equal(await view.getByRole('progressbar').count(), 3)
  assert.equal(await view.locator('.dshell-listItem,.zc-list li').count(), 3)
  assert.deepEqual(await view.locator('.dshell-donutCenter strong,.context-ring-center strong').allInnerTexts(), ['60'])
  assert.match(await view.locator('.zc-radar-data').evaluate(el => getComputedStyle(el).clipPath), /^polygon/)
  const cells = view.locator('.zc-heat-cell')
  const firstColor = await cells.first().evaluate(el => getComputedStyle(el).backgroundColor)
  const hotColor = await cells.nth(8).evaluate(el => getComputedStyle(el).backgroundColor)
  assert.notEqual(firstColor, hotColor)
  const table = view.getByRole('table').filter({ has: view.getByRole('columnheader', { name: '交付团队' }) })
  assert.equal(await table.locator('tbody tr').count(), 3)
  const relation = view.getByText('查看节点关系', { exact: true })
  await relation.press('Enter')
  assert.ok(await view.getByText('交付协调 → 产品开发 · 排期', { exact: true }).isVisible())
}

async function verifyCatalogCardEdges(view, columns) {
  const cards = await view.locator('.dshell-panels > .dshell-card, .context-panels > .context-card').evaluateAll(elements =>
    elements.map(element => {
      const { top, bottom, height } = element.getBoundingClientRect()
      const titleTop = element.querySelector('h2').getBoundingClientRect().top
      return { top, bottom, height, titleTop }
    }),
  )
  assert.equal(cards.length, 15)
  if (columns === 1) {
    assert.ok(cards.slice(1).every((card, index) => card.top > cards[index].bottom), '窄屏卡片应按顺序叠放')
    assert.ok(cards[0].height < cards[1].height, '窄屏卡片应按各自内容取高')
    return
  }
  const rows = Map.groupBy(cards, card => card.top)
  assert.deepEqual([...rows.values()].map(row => row.length), [2, 2, 2, 2, 2, 1, 2, 2])
  for (const row of rows.values()) {
    const [left, right] = row
    if (!right) continue
    assert.equal(left.bottom, right.bottom, '同排卡片下边缘应对齐')
    assert.equal(left.titleTop, right.titleTop, '同排卡片标题应对齐')
  }
}

async function verifyFoldableCards(view) {
  const cards = view.locator('.zc-fold-card')
  assert.equal(await cards.count(), 15)
  const card = cards.first()
  const toggle = card.locator(':scope > summary')
  const ring = card.locator('.dshell-donutGraphic, .context-ring')
  const expanded = await card.boundingBox()
  await toggle.click()
  assert.equal(await card.getAttribute('open'), null)
  assert.ok(await toggle.isVisible())
  assert.equal(await ring.isVisible(), false)
  assert.ok((await card.boundingBox()).height < expanded.height)
  assert.ok(await cards.nth(1).locator('.zc-bar').first().isVisible())
  await toggle.press('Space')
  assert.notEqual(await card.getAttribute('open'), null)
  assert.ok(await ring.isVisible())
}

test('all 15 catalog components render offline in both themes, two styles and the worktable sandbox', async () => {
  assert.ok(executablePath, '需要本机 Edge、Chrome 或 DSH_TEST_CHROMIUM')
  const sanitizer = buildPreviewSanitizer()
  const browser = await chromium.launch({ executablePath, args: ['--disable-background-networking'] })
  try {
    const page = await browser.newPage()
    const requests = []
    await page.route(/^https?:\/\//, route => { requests.push(route.request().url()); return route.abort() })
    for (const [name, barColor, squareWidth] of [
      ['classic-dark', 'rgb(79, 142, 247)', 276], ['classic-light', 'rgb(36, 91, 180)', 276],
      ['compact-dark', 'rgb(40, 121, 239)', 222], ['compact-light', 'rgb(23, 90, 202)', 222],
    ]) {
      const file = join(out, `catalog-${name}.html`)
      await page.setViewportSize({ width: 1120, height: 900 })
      await page.goto(pathToFileURL(file).href)
      await verifyCatalog(page)
      await verifyFoldableCards(page)
      await verifyCatalogCardEdges(page, 2)
      assert.equal(await page.locator('.zc-bar').first().evaluate(el => getComputedStyle(el).backgroundColor), barColor)
      assert.equal(await page.locator('.zc-square').first().evaluate(el => el.offsetWidth), squareWidth)
      await page.locator('main').screenshot({ path: join(out, `catalog-${name}.png`) })
      for (const width of [360, 820]) {
        await page.setViewportSize({ width, height: 900 })
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${name} ${width}px`)
        await verifyCatalogCardEdges(page, width === 360 ? 1 : 2)
      }
      await page.setViewportSize({ width: 360, height: 900 })
      const frame = await mountStaticPreview(page, sanitizer, readFileSync(file, 'utf8'))
      await frame.getByRole('heading', { name: '智询图表与展示组件验收' }).waitFor()
      await verifyCatalog(frame)
      await verifyFoldableCards(frame)
      await verifyCatalogCardEdges(frame, 1)
      await page.setViewportSize({ width: 1120, height: 900 })
      await verifyCatalogCardEdges(frame, 2)
    }
    assert.deepEqual(requests, [])
  } finally {
    await browser.close()
  }
})
