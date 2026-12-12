import assert from 'node:assert/strict'

export const galleryInstruction = '请设计一张按部门统计人数的环形图。'

export async function waitForGalleryBinding(page) {
  await page.locator('.vw-gallery-create:enabled').waitFor({ timeout: 15000 })
  return galleryState(page)
}

export async function startGalleryCreation(page, name = 'AI 创建') {
  await page.getByRole('button', { name: '新建数图', exact: true }).click({ timeout: 8000 })
  const chat = page.getByRole('complementary', { name: '会话', exact: true })
  await chat.getByRole('heading', { name: '新建数图', exact: true }).waitFor()
  if (name !== 'AI 创建') await chat.getByRole('button', { name, exact: true }).click()
}

export async function galleryState(page) {
  const result = await page.evaluate(async () => {
    const response = await fetch('api/zx-visual-workbench/gallery-workspace-state', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
    })
    return response.json()
  })
  assert.equal(result.ok, true, JSON.stringify(result.error))
  return result
}

function chatFor(shell, sessionId) {
  const pane = shell.getByRole('complementary', { name: '会话', exact: true })
  const transcript = pane.locator(`[data-conversation-session=${JSON.stringify(sessionId)}]`)
  return { pane, composer: transcript.locator('[contenteditable="true"][role="textbox"]') }
}

async function assertGalleryThemes(page, shell, pane, switchTheme, capture) {
  const samples = []
  const previews = []
  for (const mode of ['light', 'dark']) {
    await switchTheme(mode)
    await page.waitForFunction(dark => document.body.hasAttribute('data-ds-dark-theme') === dark, mode === 'dark')
    await shell.and(page.locator(`[data-preview-theme=${mode}]`)).waitFor()
    const [host, gallery, sidebar] = await shell.evaluate(node => {
      const reference = document.createElement('span')
      reference.style.backgroundColor = 'var(--dsw-alias-bg-base)'
      reference.style.color = 'var(--dsw-alias-label-primary)'
      document.body.append(reference)
      const colorPair = element => {
        const style = getComputedStyle(element)
        return [style.backgroundColor, style.color]
      }
      const colors = [colorPair(reference), colorPair(node), colorPair(node.querySelector('.vw-gallery-sidebar'))]
      reference.remove()
      return colors
    })
    assert.deepEqual(gallery, host, `The gallery follows the host ${mode} palette`)
    assert.deepEqual(sidebar, host, `The gallery sidebar follows the host ${mode} palette`)
    const chat = await pane.evaluate(node => {
      const style = getComputedStyle(node)
      return [style.backgroundColor, style.color]
    })
    assert.deepEqual(chat, host, `The native conversation pane follows the host ${mode} palette`)
    samples.push(host)
    previews.push(await shell.locator('article.vw-gallery-card img').first().getAttribute('src'))
    if (capture) await capture(mode, shell)
  }
  assert.notDeepEqual(samples[0], samples[1], 'Changing host appearance repaints the gallery and conversation')
  assert.notEqual(previews[0], previews[1], 'Work previews are rendered in the current host appearance')
  await switchTheme('light')
}

async function assertMasonryOrder(collection, expectedColumns, { tallestFirst = true, balanced = false } = {}) {
  await collection.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const columns = await collection.evaluate(node => {
    const columns = new Map()
    for (const card of node.querySelectorAll('article.vw-gallery-card')) {
      const { left, top, bottom, height } = card.getBoundingClientRect()
      const column = columns.get(left) ?? []
      column.push({ top, bottom, height })
      columns.set(left, column)
    }
    return [...columns.entries()].sort(([left], [right]) => left - right).map(([, cards]) => cards)
  })
  assert.equal(columns.length, expectedColumns)
  const bottoms = columns.map(column => column.at(-1).bottom)
  assert.ok(bottoms.every((bottom, index) => index === 0 || bottoms[index - 1] >= bottom - 1),
    `Masonry columns are longest on the left: ${bottoms}`)
  const firstCardHeight = columns[0][0].height
  if (tallestFirst) assert.ok(columns.flat().every(card => card.height <= firstCardHeight + 1), 'The tallest work starts at the top left')
  if (balanced) assert.ok(bottoms[0] - bottoms.at(-1) < (bottoms[0] - columns[0][0].top) * 0.35, 'Short template collections use balanced columns')
  for (const column of columns) {
    assert.ok(Math.abs(column[0].top - columns[0][0].top) < 1.1, 'Masonry columns start at the same height')
    assert.ok(column.slice(1).every((card, index) => Math.abs(card.top - column[index].bottom - 12) < 1.1),
      'Consecutive cards in each column keep the masonry gap')
  }
}

async function assertComponentCardLayout(componentCards) {
  const layout = await componentCards.evaluateAll(cards => cards.map(card => {
    const heading = card.querySelector('h2, h3')
    const button = card.querySelector('button[aria-haspopup="dialog"]')
    const preview = card.querySelector('.vw-gallery-component-thumbnail').getBoundingClientRect()
    const detail = button.getBoundingClientRect()
    const bounds = card.getBoundingClientRect()
    const title = heading.getBoundingClientRect()
    return { id: card.dataset.componentId, border: parseFloat(getComputedStyle(card).borderTopWidth),
      titleSize: parseFloat(getComputedStyle(heading).fontSize), titleInset: title.left - bounds.left,
      titleAlign: getComputedStyle(heading).textAlign, titleToDetail: detail.left - title.right,
      detailSize: parseFloat(getComputedStyle(button).fontSize), detailHeight: detail.height,
      detailInset: bounds.right - detail.right, detailToPreview: preview.top - detail.bottom,
      bottomInset: bounds.bottom - preview.bottom, hasFooter: Boolean(card.querySelector('footer')) }
  }))
  assert.ok(layout.length > 0)
  assert.deepEqual(layout.filter(card => card.border <= 0 || card.border > 1.05 || card.titleSize < 16 || card.titleInset > 10
    || !['left', 'start'].includes(card.titleAlign) || card.titleToDetail < 4 || card.detailSize >= 12
    || card.detailHeight < 24 || card.detailHeight > 25 || card.detailInset > 10 || card.detailToPreview < 0
    || card.bottomInset > 1.1 || card.hasFooter), [], 'Component cards have a left-aligned title, compact top-right action and no bottom strip')
}

export async function verifyGalleryWelcome(page, capture) {
  const shell = page.locator('.vw-gallery-shell')
  const welcome = shell.getByRole('region', { name: '欢迎使用数图工作台', exact: true })
  await welcome.waitFor({ timeout: 3500 })
  await welcome.getByRole('heading', { name: '工作台介绍', exact: true }).waitFor()
  const shortcuts = welcome.getByRole('navigation', { name: '常用功能', exact: true })
  assert.equal(await shell.locator('.vw-gallery-collection').count(), 0, 'Opening the workbench starts at the welcome page')
  const sidebar = shell.locator('.vw-gallery-sidebar')
  const main = shell.locator('.vw-gallery-main')
  const before = await main.boundingBox()
  await shell.getByRole('button', { name: '收起侧栏', exact: true }).click()
  await sidebar.waitFor({ state: 'hidden' })
  const expanded = await main.boundingBox()
  assert.ok(expanded.width > before.width)
  assert.ok(Math.abs(expanded.x - (await shell.boundingBox()).x) <= 1)
  await shortcuts.getByRole('button', { name: '模板库', exact: true }).click()
  await shell.getByRole('heading', { name: '全部模板', exact: true }).waitFor()
  await shell.getByRole('button', { name: '首页', exact: true }).click()
  await welcome.waitFor()
  await shortcuts.getByRole('button', { name: '组件库', exact: true }).click()
  await shell.getByRole('heading', { name: '全部组件', exact: true }).waitFor()
  await shell.getByRole('button', { name: '首页', exact: true }).click()
  await shortcuts.getByRole('button', { name: '我的数图', exact: true }).click()
  await shell.getByRole('heading', { name: '我的数图', exact: true }).waitFor()
  await shell.getByRole('button', { name: '首页', exact: true }).click()
  await shortcuts.getByRole('button', { name: '空白画布', exact: true }).waitFor()
  await shell.getByRole('button', { name: '展开侧栏', exact: true }).click()
  await sidebar.waitFor({ state: 'visible' })
  if (capture) await capture('welcome', welcome)
}

export async function verifyGallery(page, { reopen, switchTheme, capture } = {}) {
  const shell = page.locator('.vw-gallery-shell')
  await shell.waitFor({ timeout: 10000 })
  const initial = await waitForGalleryBinding(page)
  await verifyGalleryWelcome(page, capture)
  const welcome = shell.getByRole('region', { name: '欢迎使用数图工作台', exact: true })
  await shell.getByRole('button', { name: '全部作品', exact: true }).click()
  const firstWork = shell.locator('article.vw-gallery-card[data-kind]').first()
  for (const mode of switchTheme ? ['light', 'dark'] : [await shell.getAttribute('data-preview-theme')]) {
    if (switchTheme) {
      await switchTheme(mode)
      await shell.and(page.locator(`[data-preview-theme=${mode}]`)).waitFor()
    }
    const outline = await firstWork.evaluate(card => {
      const style = getComputedStyle(card)
      return ['top', 'right', 'bottom', 'left'].map(side => ({
        style: style.getPropertyValue(`border-${side}-style`),
        width: parseFloat(style.getPropertyValue(`border-${side}-width`)),
      }))
    })
    assert.ok(outline.every(side => side.style === 'solid' && side.width > 0 && side.width <= 1.05),
      `The full work card has a thin outline in ${mode} appearance: ${JSON.stringify(outline)}`)
    if (capture) await capture(`work-card-${mode}`, firstWork)
  }
  if (switchTheme) await switchTheme('light')
  assert.equal(initial.workspace?.name, '数图工作区')
  assert.deepEqual(initial.sessions, [])
  assert.equal(initial.activeSessionId, undefined)
  const header = shell.locator('.vw-gallery-workspace')
  assert.equal(await header.locator('strong').textContent(), '数图工作台')
  assert.deepEqual(await header.locator('svg rect[fill]').evaluateAll(rects => rects.map(rect => rect.getAttribute('fill'))),
    ['#2879ef', '#00b6a5', '#00c653', '#ff9d00'])
  assert.equal(await page.getByRole('dialog').count(), 0, 'Opening the workbench automatically binds the workspace')
  assert.equal(await shell.getByRole('button', { name: '新建会话', exact: true }).count(), 0)
  const newChat = () => startGalleryCreation(page)
  await newChat()
  await shell.getByRole('complementary', { name: '会话', exact: true }).locator('[contenteditable=true][role=textbox]').waitFor()
  const created = await galleryState(page)
  assert.equal(created.workspace.id, initial.workspace.id)
  assert.deepEqual(created.sessions.map(session => session.name), [''])
  assert.equal(await page.getByRole('dialog').count(), 0, 'Creating a chat opens its native composer directly')
  const [firstSession] = created.sessions
  assert.ok(firstSession.id)
  const selectedHistoryRow = id => shell.locator(`[data-gallery-session-id=${JSON.stringify(id)}][aria-pressed="true"]`)
  await selectedHistoryRow(firstSession.id).waitFor()
  await newChat()
  await shell.locator('.vw-gallery-create:enabled').waitFor()
  await chatFor(shell, firstSession.id).composer.waitFor()
  assert.deepEqual((await galleryState(page)).sessions.map(session => session.id), [firstSession.id],
    'Repeated New Session reopens the native blank instead of creating more history')
  await reopen()
  await shell.waitFor({ timeout: 10000 })
  await welcome.waitFor({ timeout: 3500 })
  const restored = await waitForGalleryBinding(page)
  await shell.getByRole('button', { name: '历史会话', exact: true }).click()
  assert.equal(restored.workspace.id, created.workspace.id)
  assert.deepEqual(restored.sessions.map(({ id, name }) => ({ id, name })), [{ id: firstSession.id, name: firstSession.name }])
  await selectedHistoryRow(firstSession.id).waitFor()

  assert.equal((await header.innerText()).trim(), '数图工作台', 'The workbench title has no session subtitle')
  assert.ok(await header.locator('strong').evaluate(node => parseFloat(getComputedStyle(node).fontSize) >= 18))
  const sidebarNavigation = shell.getByRole('navigation', { name: '数图分类' })
  const sections = sidebarNavigation.locator(':scope > button, :scope > section > h2 > button')
  assert.equal(await sections.count(), 5)
  for (const [index, name] of ['全部作品', '模板库', '组件库', '组件库（EChart）', '我的数图'].entries()) {
    assert.equal(await sections.nth(index).and(sidebarNavigation.getByRole('button', { name, exact: true })).count(), 1)
  }
  const templates = shell.getByRole('region', { name: '模板库', exact: true })
  const components = shell.getByRole('region', { name: '组件库', exact: true })
  const own = sidebarNavigation.getByRole('button', { name: '我的数图', exact: true })
  const histories = shell.getByRole('region', { name: '历史会话', exact: true })
  assert.equal(await sidebarNavigation.getByRole('region', { name: '历史会话', exact: true }).count(), 0, 'Recent chats belong to a separate sidebar area')
  const works = shell.getByRole('region', { name: '作品', exact: true })
  const templatesToggle = templates.getByRole('button', { name: '模板库', exact: true })
  const componentsToggle = components.getByRole('button', { name: '组件库', exact: true })
  const expandedSections = () => sidebarNavigation.locator('button[aria-expanded=true]').allTextContents()
  assert.deepEqual(await expandedSections(), [], 'Navigation starts collapsed')
  await templatesToggle.click()
  assert.equal(await templatesToggle.getAttribute('aria-expanded'), 'true')
  await componentsToggle.click()
  assert.equal(await templatesToggle.getAttribute('aria-expanded'), 'false')
  assert.equal(await componentsToggle.getAttribute('aria-expanded'), 'true')
  assert.equal(await templates.getByRole('button', { name: '全部模板', exact: true }).count(), 0)
  await templatesToggle.click()
  assert.equal(await componentsToggle.getAttribute('aria-expanded'), 'false')
  assert.equal(await templatesToggle.getAttribute('aria-expanded'), 'true')
  await templatesToggle.click()
  assert.deepEqual(await expandedSections(), [], 'Clicking the open section collapses it')
  const echartsToggle = sidebarNavigation.getByRole('button', { name: '组件库（EChart）', exact: true })
  await echartsToggle.click()
  const echartsLibrary = shell.locator('.vw-gallery-main').and(shell.getByRole('region', { name: '组件库（EChart）', exact: true }))
  await echartsLibrary.getByRole('heading', { name: '组件库（EChart）', exact: true }).waitFor()
  assert.equal(await templates.count(), 0, 'History is tucked away while reviewing the ECharts library')
  assert.equal(await own.count(), 0)
  assert.equal(await histories.count(), 0)
  const echartsCards = echartsLibrary.locator('[data-component-id]')
  assert.deepEqual(await echartsCards.getByRole('heading').allTextContents(), ['折线图', '饼图'])
  await echartsCards.locator('[data-chart-range-zoom] canvas').waitFor()
  await echartsCards.getByRole('button', { name: '重置时间范围' }).click()
  const echartsSearch = echartsLibrary.getByRole('searchbox', { name: '搜索组件' })
  await echartsSearch.fill('柱状图')
  await echartsLibrary.getByRole('status').filter({ hasText: '没有符合条件的组件' }).waitFor()
  await echartsSearch.fill(' ECHARTS ')
  await echartsCards.locator('[data-chart-range-zoom] canvas').waitFor()
  await echartsSearch.fill('甜甜圈')
  assert.deepEqual(await echartsCards.getByRole('heading').allTextContents(), ['饼图'])
  await echartsSearch.clear()
  if (capture) await capture('echarts-library', shell)
  await sidebarNavigation.getByRole('button', { name: '折线图', exact: true }).click()
  assert.deepEqual(await echartsCards.getByRole('heading').allTextContents(), ['折线图'])
  await echartsCards.getByRole('button', { name: '查看详情', exact: true }).click()
  const echartsDetails = page.getByRole('dialog', { name: '折线图' })
  await echartsDetails.locator('[data-chart-range-zoom] canvas').waitFor()
  await echartsDetails.getByRole('region', { name: '原生 SVG', exact: true }).locator('svg[role="img"]').waitFor()
  await echartsDetails.getByRole('button', { name: '关闭详情', exact: true }).click()
  await sidebarNavigation.getByRole('button', { name: '饼图', exact: true }).click()
  assert.deepEqual(await echartsCards.getByRole('heading').allTextContents(), ['饼图'])
  await echartsCards.getByRole('button', { name: '查看详情', exact: true }).click()
  const pieDetails = page.getByRole('dialog', { name: '饼图' })
  await pieDetails.locator('[data-chart-echarts-pie] canvas').waitFor()
  for (const mode of ['普通饼图', '环形图', '南丁格尔玫瑰图', '半环形图', '圆角环形图', '多层环形']) {
    const button = pieDetails.getByRole('button', { name: mode, exact: true })
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
  }
  if (capture) await capture('echarts-pie-comparison', pieDetails)
  await pieDetails.getByRole('button', { name: '关闭详情', exact: true }).click()
  await sidebarNavigation.getByRole('button', { name: '联动预览', exact: true }).click()
  await echartsLibrary.getByRole('heading', { name: '联动预览', exact: true }).waitFor()
  const linkedPie = echartsLibrary.getByRole('region', { name: '饼图', exact: true })
  const linkedLine = echartsLibrary.getByRole('region', { name: '折线图', exact: true })
  const january = linkedPie.locator('[data-zx-key="1月"]')
  await january.hover()
  assert.equal(await linkedLine.getAttribute('data-linked-category'), '1月')
  await january.click()
  await echartsLibrary.getByRole('status').filter({ hasText: '已选 1月' }).waitFor()
  if (capture) await capture('echarts-linkage', shell)
  await echartsLibrary.getByRole('button', { name: '清除选中', exact: true }).click()
  assert.equal(await linkedLine.getAttribute('data-linked-category'), null)
  await componentsToggle.click()
  await own.waitFor()
  const catalog = shell.getByRole('region', { name: '组件目录', exact: true })
  assert.deepEqual((await components.locator('.vw-gallery-category').allTextContents()).map(label => label.replace(/\d+$/u, '')),
    ['全部组件', '图表', '表格', '指标卡', '关系与流程', '筛选器', '文字与标注'])
  const allComponents = components.getByRole('button', { name: '全部组件', exact: true })
  assert.equal(await allComponents.getAttribute('aria-pressed'), 'true')
  const charts = components.getByRole('button', { name: '图表', exact: true })
  const byShape = catalog.getByRole('button', { name: '按图形', exact: true })
  const byPurpose = catalog.getByRole('button', { name: '按用途', exact: true })
  const componentCards = catalog.locator('[data-component-id]')
  const catalogIds = () => componentCards.evaluateAll(items => items.map(item => item.dataset.componentId))
  const catalogKeys = () => componentCards.evaluateAll(items => items.map(item =>
    [item.dataset.componentId, item.dataset.componentVariant].filter(Boolean).join(':')))
  const allComponentIds = await catalogIds()
  assert.equal(await catalog.locator('[data-component-variant="echarts"]').count(), 0)
  await assertComponentCardLayout(componentCards)
  assert.equal(allComponentIds.length, new Set(await catalogKeys()).size)
  for (const id of ['chart.bar', 'ui.table', 'ui.metric-card', 'process.flow-chart', 'ui.select']) assert.ok(allComponentIds.includes(id))
  const componentSearch = catalog.getByRole('searchbox', { name: '搜索组件' })
  await componentSearch.fill('ui.table')
  assert.deepEqual(await catalogIds(), ['ui.table'])
  await componentSearch.fill('环形图')
  assert.deepEqual(await catalogIds(), ['chart.pie'])
  assert.equal(await byShape.count(), 0)
  await charts.click()
  assert.equal(await charts.getAttribute('aria-pressed'), 'true')
  assert.equal(await byShape.getAttribute('aria-pressed'), 'true')
  const chartIds = await catalogIds()
  for (const id of ['chart.combo', 'chart.waterfall', 'chart.histogram']) assert.ok(chartIds.includes(id))
  assert.deepEqual(chartIds.slice(0, 4), ['chart.bar', 'chart.line', 'chart.pie', 'chart.scatter'])
  assert.equal(chartIds.length, new Set(await catalogKeys()).size)
  assert.ok(chartIds.every(id => id.startsWith('chart.')))
  await assertComponentCardLayout(componentCards)
  if (capture) {
    const firstComponent = componentCards.first()
    await firstComponent.locator('.vw-gallery-component-thumbnail svg').first().waitFor()
    await capture('component-card', firstComponent)
    if (switchTheme) {
      await switchTheme('dark')
      await shell.and(page.locator('[data-preview-theme=dark]')).waitFor()
      await capture('component-card-dark', firstComponent)
      await switchTheme('light')
      await shell.and(page.locator('[data-preview-theme=light]')).waitFor()
    }
  }
  if (capture) await capture('chart-shapes', shell)
  for (const [category, firstId] of [
    ['表格', 'ui.table'], ['指标卡', 'ui.metric-card'], ['关系与流程', 'chart.tree'], ['筛选器', 'ui.select'],
  ]) {
    await components.getByRole('button', { name: category, exact: true }).click()
    assert.equal((await catalogIds())[0], firstId)
    if (category === '关系与流程') {
      assert.ok((await catalogIds()).includes('process.dependency-graph'))
      assert.ok(!(await catalogIds()).includes('process.data-lineage'))
    }
    if (category === '筛选器') assert.ok((await catalogIds()).includes('ui.radio-toggle'))
    assert.equal(await byShape.count(), 0)
    if (category === '指标卡' || category === '表格') await assertComponentCardLayout(componentCards)
  }
  await charts.click()
  const combinations = catalog.getByRole('region', { name: '组合图', exact: true })
  const comboCards = combinations.locator('[data-component-id]')
  const comboPresets = [
    ['bar-line', '柱线组合图', 'line'], ['stacked-line', '堆叠柱＋折线', 'bar'],
    ['area-line', '面积＋折线', 'area'], ['bar-scatter', '柱形＋散点', 'scatter'],
    ['pareto', '帕累托图', 'line'], ['custom', '自定义组合', 'scatter'],
  ]
  assert.deepEqual(await comboCards.getByRole('heading').allTextContents(), comboPresets.map(([, name]) => name))
  const comboColors = (scope) => scope.locator('[data-chart-mark]').evaluateAll(marks => [...new Set(marks.map(mark => {
    const style = getComputedStyle(mark)
    return mark.matches('[data-chart-mark=line], [data-chart-mark=area]') ? style.stroke : style.fill
  }))].sort())
  const palettes = []
  for (const [variant, title, mark] of comboPresets) {
    const card = comboCards.and(page.locator(`[data-component-variant=${variant}]`))
    await card.scrollIntoViewIfNeeded()
    await card.locator(`[data-chart-mark=${mark}]`).first().waitFor()
    await card.getByRole('button', { name: '查看详情' }).click()
    const detail = page.getByRole('dialog', { name: title, exact: true })
    await detail.locator(`[data-chart-mark=${mark}]`).first().waitFor()
    const palette = await comboColors(detail)
    assert.ok(palette.length >= 2)
    assert.deepEqual(await comboColors(card), palette)
    palettes.push(palette.join('|'))
    assert.equal(await detail.getByRole('group', { name: '组合类型' }).count(), 0)
    if (variant === 'stacked-line') {
      const positions = await detail.locator('[data-chart-mark=bar]').evaluateAll(bars => bars.map(bar => bar.getAttribute('x')))
      assert.ok(positions.length > new Set(positions).size)
    }
    await page.keyboard.press('Escape')
  }
  assert.equal(new Set(palettes).size, comboPresets.length)
  if (capture) await capture('combo-palettes', combinations)
  await comboCards.last().getByRole('button', { name: '查看详情' }).click()
  const customDetail = page.getByRole('dialog', { name: '自定义组合', exact: true })
  const sampleSeries = customDetail.getByRole('group', { name: '样例数据系列' })
  if (switchTheme) {
    await switchTheme('dark')
    await shell.and(page.locator('[data-preview-theme=dark]')).waitFor()
    const pickers = sampleSeries.getByRole('combobox')
    const previousScheme = await page.evaluate(() => {
      const previous = document.body.style.colorScheme
      document.body.style.colorScheme = 'light'
      return previous
    })
    try {
      const contrastChecks = await pickers.evaluateAll(selects => selects.map(select => {
        const luminance = (color) => color.match(/[\d.]+/gu).slice(0, 3).reduce((sum, part, index) => {
          const channel = Number(part) / 255
          return sum + [0.2126, 0.7152, 0.0722][index] * (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
        }, 0)
        const option = getComputedStyle(select.options[0])
        const text = luminance(option.color)
        const background = luminance(option.backgroundColor)
        return { scheme: getComputedStyle(select).colorScheme, darkMenu: background < 0.2, contrast: (text + 0.05) / (background + 0.05) }
      }))
      assert.equal(contrastChecks.length, 6)
      assert.ok(contrastChecks.every(({ scheme, darkMenu, contrast }) => scheme === 'dark' && darkMenu && contrast >= 4.5))
    } finally {
      await page.evaluate(previous => { document.body.style.colorScheme = previous }, previousScheme)
    }
    if (capture) await capture('combo-custom-dark', customDetail)
    await switchTheme('light')
    await shell.and(page.locator('[data-preview-theme=light]')).waitFor()
  }
  await sampleSeries.getByRole('combobox', { name: '实际的图形' }).selectOption('area')
  await sampleSeries.getByRole('combobox', { name: '目标的纵轴' }).selectOption('right')
  await sampleSeries.getByRole('combobox', { name: '同期的纵轴' }).selectOption('right')
  await customDetail.locator('[data-chart-mark=area]').waitFor()
  await customDetail.locator('[data-chart-mark=scatter]').first().waitFor()
  assert.equal(await customDetail.locator('[data-chart-mark=bar]').count(), 0)
  const scatter = customDetail.locator('[data-chart-mark=scatter]').first()
  const priorColor = await scatter.getAttribute('fill')
  const actualShape = sampleSeries.getByRole('combobox', { name: '实际的图形' })
  await actualShape.selectOption('off')
  await customDetail.locator('[data-chart-mark=area]').waitFor({ state: 'detached' })
  assert.equal(await scatter.getAttribute('fill'), priorColor)
  await actualShape.selectOption('area')
  if (capture) await capture('combo-custom', customDetail)
  await page.keyboard.press('Escape')
  await componentSearch.fill('组合图')
  assert.equal(await comboCards.count(), comboPresets.length)
  await componentSearch.fill('排列图')
  await componentCards.getByRole('button', { name: '查看详情' }).click()
  await page.getByRole('dialog', { name: '帕累托图', exact: true }).locator('svg').getByText('100%', { exact: true }).first().waitFor()
  await page.keyboard.press('Escape')
  await componentSearch.fill('单轴柱线图')
  await componentCards.getByRole('button', { name: '查看详情' }).click()
  assert.equal(await page.getByRole('dialog', { name: '柱线组合图' }).getByRole('button', { name: '共用纵轴' }).getAttribute('aria-pressed'), 'true')
  await page.keyboard.press('Escape')
  await componentSearch.fill('百分比堆叠')
  await componentCards.getByRole('button', { name: '查看详情' }).click()
  const percentDetail = page.getByRole('dialog', { name: '柱状图', exact: true })
  assert.equal(await percentDetail.getByRole('button', { name: '100% 堆叠' }).getAttribute('aria-pressed'), 'true')
  await percentDetail.locator('svg').getByText('100%', { exact: true }).first().waitFor()
  await page.keyboard.press('Escape')
  await componentSearch.fill('')
  await byPurpose.click()
  const compare = catalog.getByRole('region', { name: '做比较', exact: true })
  assert.ok(await compare.getByRole('heading', { name: '横向柱状图', exact: true }).isVisible())
  assert.ok(await compare.getByRole('heading', { name: '柱线组合图', exact: true }).isVisible())
  assert.ok(await catalog.getByRole('region', { name: '看转化', exact: true }).isVisible())
  if (capture) {
    await capture('chart-purposes', shell)
    if (switchTheme) {
      await switchTheme('dark')
      await shell.and(page.locator('[data-preview-theme=dark]')).waitFor()
      await capture('chart-purposes-dark', shell)
      await switchTheme('light')
      await shell.and(page.locator('[data-preview-theme=light]')).waitFor()
    }
  }
  await compare.locator('[data-component-variant="horizontal"]').getByRole('button', { name: '查看详情' }).click()
  const presetBar = page.getByRole('dialog', { name: '柱状图', exact: true })
  assert.equal(await presetBar.getByRole('button', { name: '横向', exact: true }).getAttribute('aria-pressed'), 'true')
  await page.keyboard.press('Escape')
  await componentSearch.fill('环形图')
  assert.deepEqual(await catalogIds(), ['chart.pie'])
  assert.ok(await catalog.getByRole('region', { name: '看占比', exact: true })
    .getByRole('heading', { name: '环形图', exact: true }).isVisible())
  await byShape.click()
  assert.equal(await componentSearch.inputValue(), '环形图')
  assert.deepEqual(await catalogIds(), ['chart.pie'])
  await componentCards.getByRole('button', { name: '查看详情' }).click()
  const presetPie = page.getByRole('dialog', { name: '饼图', exact: true })
  assert.equal(await presetPie.getByRole('button', { name: '环形图', exact: true }).getAttribute('aria-pressed'), 'true')
  await presetPie.getByText('总计', { exact: true }).waitFor({ state: 'visible' })
  await page.keyboard.press('Escape')
  await componentSearch.fill('chart.bar')
  await catalog.locator('[data-component-id="chart.bar"]').getByRole('button', { name: '查看详情' }).click()
  const barDetail = page.getByRole('dialog', { name: '柱状图', exact: true })
  const barMarks = barDetail.locator('.vw-gallery-component-preview svg rect.zx-item')
  await barMarks.first().waitFor()
  const barBoxes = () => barMarks.evaluateAll(marks => marks.map(mark => ({
    x: mark.x.baseVal.value, y: mark.y.baseVal.value,
    width: mark.width.baseVal.value, height: mark.height.baseVal.value,
  })))
  const vertical = barDetail.getByRole('button', { name: '纵向', exact: true })
  const horizontal = barDetail.getByRole('button', { name: '横向', exact: true })
  assert.equal(await vertical.getAttribute('aria-pressed', { timeout: 2500 }), 'true')
  const firstColumn = (await barBoxes())[0]
  assert.ok(firstColumn.height > firstColumn.width)
  await horizontal.click()
  assert.equal(await horizontal.getAttribute('aria-pressed'), 'true')
  const firstBar = (await barBoxes())[0]
  assert.ok(firstBar.width > firstBar.height)
  const grouped = barDetail.getByRole('button', { name: '分组', exact: true })
  await grouped.click()
  const groupedBars = await barBoxes()
  assert.equal(groupedBars[0].x, groupedBars[1].x, 'Grouped horizontal bars share a baseline')
  assert.notEqual(groupedBars[0].y, groupedBars[1].y, 'Grouped horizontal bars have distinct rows')
  const stacked = barDetail.getByRole('button', { name: '堆叠', exact: true })
  await stacked.click()
  const stackedBars = await barBoxes()
  assert.equal(stackedBars[0].y, stackedBars[1].y, 'Stacked horizontal bars share a row')
  assert.ok(Math.abs(stackedBars[0].x + stackedBars[0].width - stackedBars[1].x) < 0.01, 'Stacked bars join at their edge')
  if (capture) await capture('bar-variants', barDetail)
  await barDetail.getByRole('button', { name: '正负条形图', exact: true }).click()
  const signedBars = await barBoxes()
  assert.ok(signedBars[0].width > 0 && signedBars[1].width > 0, 'The signed example draws both values')
  assert.ok(Math.abs(signedBars[1].x + signedBars[1].width - signedBars[0].x) < 0.01, 'Signed bars meet at zero')
  await page.keyboard.press('Escape')
  await barDetail.waitFor({ state: 'hidden' })
  for (const [id, name, mark] of [
    ['chart.pie', '饼图', 'path[fill]'],
    ['chart.boxplot', '箱线图', 'rect[rx="2"]'],
    ['chart.candlestick', 'K 线图', 'rect[rx="1"]'],
    ['chart.scatter', '散点图', 'circle'],
    ['chart.gauge', '仪表盘', 'circle'],
    ['chart.funnel', '漏斗图', 'polygon'],
    ['chart.parallel', '平行坐标图', 'polyline'],
    ['chart.radar', '雷达图', 'polygon.zx-grid'],
    ['chart.heatmap', '热力图', '[data-cell]'],
    ['process.event-timeline', '事件时间轴', 'svg circle'],
    ['process.org-tree', '组织架构树', 'svg rect'],
    ['process.flow-chart', '业务流程图', 'svg path'],
    ['process.gantt', '甘特图', 'svg rect'],
  ]) {
    const category = id === 'chart.gauge' ? '指标卡' : id.startsWith('process.') ? '关系与流程' : '图表'
    await components.getByRole('button', { name: category, exact: true }).click()
    await componentSearch.fill(id)
    const card = catalog.locator(`[data-component-id="${id}"]`)
    const thumbnail = card.locator('.vw-gallery-component-thumbnail')
    await thumbnail.locator(mark).first().waitFor()
    const heading = card.getByRole('heading', { name, exact: true })
    assert.equal(await heading.evaluate(node => node.scrollWidth <= node.clientWidth), true)
    const labels = thumbnail.locator('span:visible, svg text:visible, svg foreignObject:visible, [data-legend-item]:visible')
    assert.deepEqual(await labels.allTextContents(), [], `${id} thumbnail shows the plot without crowded annotations`)
    assert.equal(await card.locator('p').count(), 0, `${id} keeps its description in the detail dialog`)
    if (id === 'chart.parallel') assert.equal(await thumbnail.locator(mark).count(), 4, 'The thumbnail uses four distinct profiles')
    if (id === 'chart.radar') {
      const gridBox = await thumbnail.locator(mark).last().boundingBox()
      const previewBox = await thumbnail.boundingBox()
      assert.ok(gridBox.height >= previewBox.height * 0.6, 'The radar fills most of its thumbnail height')
    }
    if (id === 'chart.heatmap') {
      const rows = await thumbnail.locator(mark).evaluateAll(cells => new Set(cells.map(cell => cell.getAttribute('y'))).size)
      assert.ok(rows >= 3, 'The heatmap displays a matrix of colored cells')
    }
    if (capture) await capture(id, card)
    await card.getByRole('button', { name: '查看详情' }).click()
    const dialog = page.getByRole('dialog', { name, exact: true })
    await dialog.locator('.vw-gallery-component-preview :is(svg text, span)').first().waitFor()
    assert.ok(await dialog.locator('p').first().isVisible())
    if (id === 'chart.gauge') {
      const gauge = dialog.locator('.vw-gallery-component-preview svg').first()
      const viewport = page.viewportSize() ?? await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))
      for (const [width, height] of [[1200, 860], [320, 470]]) {
        await page.setViewportSize({ width, height })
        await page.waitForFunction(narrow => {
          const svg = document.querySelector('.vw-gallery-component-preview svg')
          return svg && (Number(svg.getAttribute('width')) < 320) === narrow
        }, width === 320)
        for (const mode of ['环形', '半圆']) {
          await dialog.getByRole('button', { name: mode, exact: true }).click()
          const boxes = await gauge.evaluate(svg => {
            const box = node => {
              const { left, top, right, bottom } = node.getBoundingClientRect()
              return { left, top, right, bottom }
            }
            const texts = [...svg.querySelectorAll('text')]
            const find = value => box(texts.find(node => node.textContent === value))
            return { svg: box(svg), value: find('78.4'), label: find('平台资源占用率'), hub: box(svg.querySelector('circle')),
              legend: box(svg.querySelector('[data-legend]')), endpoints: texts.filter(node => ['0', '100'].includes(node.textContent)).map(box) }
          })
          assert.ok(boxes.value.top >= boxes.hub.bottom + 1, `${mode} ${width}px: the readout clears the pointer`)
          assert.ok(boxes.label.top >= boxes.value.bottom, `${mode} ${width}px: the label clears the value`)
          assert.ok(boxes.legend.top >= boxes.label.bottom, `${mode} ${width}px: the legend clears the readout`)
          assert.equal(boxes.endpoints.length, mode === '半圆' ? 2 : 0)
          for (const endpoint of boxes.endpoints) assert.ok(endpoint.bottom <= boxes.value.top)
          for (const box of [boxes.value, boxes.label, ...boxes.endpoints]) {
            assert.ok(box.left >= boxes.svg.left && box.right <= boxes.svg.right && box.top >= boxes.svg.top && box.bottom <= boxes.svg.bottom)
          }
        }
      }
      await page.setViewportSize(viewport)
    }
    if (id === 'chart.boxplot') {
      const marks = dialog.getByRole('group', { name: '图形标记' })
      assert.equal(await marks.count(), 1, 'Box plot details identify their statistical marks')
      const preview = dialog.locator('.vw-gallery-component-preview')
      const mean = preview.locator('[data-boxplot-mark=mean]')
      const outliers = preview.locator('[data-boxplot-mark=outlier]')
      assert.equal(await mean.count(), 5)
      assert.equal(await outliers.count(), 9)
      assert.equal(await preview.locator('[data-boxplot-mark=median]').count(), 5)
      assert.ok((await outliers.locator('title').allTextContents()).some(label => label.includes('12.9')))
      assert.ok(await marks.getByText('中位数', { exact: true }).isVisible())
      if (capture) await capture('boxplot-detail', dialog)
      if (capture && switchTheme) {
        await switchTheme('dark')
        await shell.and(page.locator('[data-preview-theme=dark]')).waitFor()
        await capture('boxplot-detail-dark', dialog)
        await switchTheme('light')
        await shell.and(page.locator('[data-preview-theme=light]')).waitFor()
      }
      const meanControl = dialog.getByRole('group', { name: '显示均值' })
      await meanControl.getByRole('button', { name: '关闭' }).click()
      assert.equal(await mean.count(), 0)
      assert.equal(await marks.getByText('均值', { exact: true }).count(), 0)
      await meanControl.getByRole('button', { name: '开启' }).click()
      const outlierControl = dialog.getByRole('group', { name: '显示离群点' })
      await outlierControl.getByRole('button', { name: '关闭' }).click()
      assert.equal(await outliers.count(), 0)
      assert.equal(await marks.getByText('离群点', { exact: true }).count(), 0)
      await outlierControl.getByRole('button', { name: '开启' }).click()
      await dialog.getByRole('button', { name: '横向', exact: true }).click()
      assert.equal(await mean.count(), 5)
      assert.equal(await outliers.count(), 9)
      if (capture) await capture('boxplot-detail-horizontal', dialog)
    }
    if (id === 'chart.candlestick') {
      const marks = dialog.getByRole('group', { name: '图形标记' })
      assert.ok(await marks.getByText('上涨或持平', { exact: true }).isVisible())
      assert.ok(await marks.getByText('下跌', { exact: true }).isVisible())
    }
    if (id === 'chart.scatter') {
      await dialog.getByRole('button', { name: '气泡图', exact: true }).click()
      const marks = dialog.getByRole('group', { name: '图形标记' })
      assert.ok(await marks.getByText('气泡大小表示数值', { exact: true }).isVisible())
      await dialog.getByRole('group', { name: '显示趋势线' }).getByRole('button', { name: '开启' }).click()
      assert.ok(await marks.getByText('趋势线', { exact: true }).isVisible())
    }
    if (id === 'chart.funnel') {
      const preview = dialog.locator('.vw-gallery-component-preview')
      const stages = preview.getByRole('list', { name: '阶段明细' })
      const stageRows = stages.getByRole('listitem')
      const pairedStages = () => stageRows.evaluateAll(rows => rows.length === 6 && rows.every(row => {
        const segment = row.querySelector('polygon')?.getBoundingClientRect()
        const leader = row.querySelector('svg line')?.getBoundingClientRect()
        const label = row.querySelector('button')?.getBoundingClientRect()
        return segment && leader && label && Math.abs((segment.top + segment.bottom) / 2 - leader.top) < 2
          && Math.abs((label.top + label.bottom) / 2 - leader.top) < 2 && leader.right <= label.left + 1
      }))
      assert.equal(await preview.locator('svg polygon').count(), 6)
      assert.equal(await preview.locator('svg text').count(), 0, 'Stage text stays outside the funnel segments')
      assert.ok(await pairedStages(), 'Each label and leader align with the middle of their funnel segment')
      assert.deepEqual(await stages.getByRole('button').allTextContents().then(labels => labels.map(label => label.match(/简历投递|初筛通过|技术面试|终面|发放 Offer|入职/u)?.[0])),
        ['简历投递', '初筛通过', '技术面试', '终面', '发放 Offer', '入职'])
      assert.ok((await stages.getByRole('button').last().textContent()).includes('72.1%'))
      if (capture) await capture('funnel-detail', dialog)
      await dialog.getByRole('button', { name: '金字塔', exact: true }).click()
      assert.equal(await preview.getByRole('group', { name: '金字塔图' }).locator('polygon').count(), 6)
      assert.equal(await stages.getByRole('button').count(), 6)
      assert.ok((await stages.getByRole('button').first().textContent()).includes('入职'), 'Pyramid labels follow the visible top-to-bottom order')
      assert.ok(await pairedStages())
      await dialog.getByRole('button', { name: '标准漏斗', exact: true }).click()
      const desktop = page.viewportSize() ?? await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))
      await page.setViewportSize({ width: 390, height: 560 })
      await page.waitForFunction(list => list.getBoundingClientRect().width < 400 && list.scrollHeight > list.clientHeight,
        await stages.elementHandle())
      assert.ok(await stages.evaluate(list => list.scrollWidth <= list.clientWidth + 1))
      assert.ok(await pairedStages(), 'Narrow previews scroll the segment and label together')
      if (capture) await capture('funnel-detail-narrow', dialog)
      await page.setViewportSize(desktop)
    }
    if (id === 'chart.pie') {
      await dialog.getByRole('button', { name: '普通饼图', exact: true }).click()
      assert.equal(await dialog.getByText('总计', { exact: true }).count(), 0)
      await dialog.getByRole('button', { name: '环形图', exact: true }).click()
      assert.ok(await dialog.getByText('总计', { exact: true }).isVisible())
      const rounded = dialog.getByRole('button', { name: '圆角环形图', exact: true })
      await rounded.click()
      assert.equal(await rounded.getAttribute('aria-pressed'), 'true')
      await dialog.locator('.vw-gallery-component-preview path[d*=" Q "]').first().waitFor()
    }
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
  }
  await charts.click()
  await componentSearch.fill('dsh-context.donut')
  assert.deepEqual(await catalogIds(), [])
  await componentSearch.fill('ui.grid-container')
  assert.deepEqual(await catalogIds(), [])
  await componentSearch.fill('')
  if (capture) await capture('component-library', shell)
  await componentsToggle.click()
  assert.equal(await componentsToggle.getAttribute('aria-expanded'), 'false')
  assert.ok(await histories.getByRole('button', { name: '历史会话', exact: true }).isVisible(), 'Collapsing categories leaves the history area available')
  if (capture) await capture('history-sidebar', shell.locator('.vw-gallery-sidebar'))
  await shell.getByRole('button', { name: '数图工作台', exact: true }).click()
  const collection = works.locator('.vw-gallery-collection')
  const cards = collection.locator('article.vw-gallery-card')
  const search = works.getByRole('searchbox', { name: '搜索作品' })
  const allWorks = sidebarNavigation.getByRole('button', { name: '全部作品', exact: true })
  await welcome.waitFor()
  await allWorks.click()
  await cards.first().waitFor()
  const originalCount = await cards.count()
  assert.ok(originalCount >= 7, 'The gallery renders its example works')
  assert.equal(await cards.locator('img').count(), originalCount)
  const images = await cards.locator('img').evaluateAll(nodes => nodes.map(image => [image.getAttribute('src'), image.alt]))
  assert.ok(images.every(([src, alt]) => src?.startsWith('data:image/png') && alt.endsWith('预览')), 'Every preview is a labelled local PNG')
  await cards.first().locator('img').evaluate(image => image.decode())

  await templatesToggle.click()
  const people = templates.getByRole('button', { name: '人才与组织', exact: true })
  await people.click()
  assert.equal(await people.getAttribute('aria-pressed'), 'true')
  await cards.getByRole('heading', { name: '组织画像', exact: true }).waitFor()
  assert.equal(await cards.getByRole('heading', { name: '组织画像', exact: true }).count(), 1)
  assert.equal(await cards.getByRole('heading', { name: '月度销售复盘', exact: true }).count(), 0)
  assert.ok((await cards.evaluateAll(items => items.map(item => item.dataset.kind))).every(kind => kind === 'template'))
  assert.ok(await cards.count() > 0 && await cards.count() < originalCount)
  await collection.waitFor()
  await assertMasonryOrder(collection, 2, { tallestFirst: false, balanced: true })
  assert.ok((await collection.boundingBox()).width <= 800, 'The template library stays compact in a wide window')
  const portraitPreviews = await cards.locator('.vw-gallery-image').evaluateAll(async nodes => Promise.all(nodes.map(async node => {
    const image = node.querySelector('img')
    await image.decode()
    const bounds = node.getBoundingClientRect()
    return { width: bounds.width, height: bounds.height, ratio: image.naturalWidth / image.naturalHeight }
  })))
  assert.ok(portraitPreviews[0].width < portraitPreviews[1].width, 'The portrait uses a narrower column than the landscape')
  assert.ok(portraitPreviews.every(({ width, height, ratio }) => Math.abs(height - width / ratio) < 2),
    'Both previews fill their cards using the original image proportions')
  if (capture) await capture('people-masonry', collection)
  const allTemplates = templates.getByRole('button', { name: '全部模板', exact: true })
  await allTemplates.click()
  await page.waitForFunction(() => {
    const tally = document.querySelector('.vw-gallery-side-content [aria-pressed=true] span')
    const cards = document.querySelectorAll('.vw-gallery-collection > article')
    return cards.length === 4 && Number(tally?.textContent) === cards.length
  })
  await assertMasonryOrder(collection, 3, { tallestFirst: false })
  const reports = templates.getByRole('button', { name: '会议汇报', exact: true })
  await reports.click()
  await cards.getByRole('heading', { name: /会议|template-meeting/u }).waitFor()
  for (const name of ['整齐网格', '瀑布流']) {
    await works.getByRole('button', { name, exact: true }).click()
    assert.ok((await cards.first().boundingBox()).width <= 300, 'A single template also has a compact width')
  }
  await own.click()
  assert.equal(await own.getAttribute('aria-pressed'), 'true')
  await shell.locator('.vw-gallery-collection, .vw-gallery-empty').first().waitFor()
  assert.equal(await cards.count(), 0, 'My work shows saved projects rather than gallery examples')
  await allWorks.click()
  assert.equal(await allWorks.getAttribute('aria-pressed'), 'true')
  assert.equal(await cards.count(), originalCount)

  for (const exampleName of ['人员结构分析', '经营周报', '项目跟踪']) {
    assert.equal(await histories.getByRole('button', { name: exampleName }).count(), 0, 'Mock work preview data never creates native history')
  }
  const title = await cards.first().getByRole('heading').textContent()
  await search.fill(title ?? '')
  assert.equal(await cards.count(), 1)
  await search.fill('没有此名称的作品 gallery-fixture')
  assert.equal(await cards.count(), 0)
  await search.fill('')
  assert.equal(await cards.count(), originalCount)

  const viewport = page.viewportSize() ?? await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))
  for (const [width, height, masonryColumns] of [[1200, 860, 3], [760, 820, 2], [520, 760, 1]]) {
    await page.setViewportSize({ width, height })
    if (width === 1200) {
      const left = await templates.boundingBox()
      const right = await works.boundingBox()
      assert.ok(left && right && left.x + left.width <= right.x + 1, 'Templates and histories sit alongside the works on desktop')
    }
    for (const [label, layout] of [['瀑布流', 'masonry'], ['整齐网格', 'grid']]) {
      const toggle = works.getByRole('button', { name: label, exact: true })
      await toggle.click()
      assert.equal(await toggle.getAttribute('aria-pressed'), 'true')
      assert.equal(await collection.getAttribute('data-layout'), layout)
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      const bounds = await collection.evaluate(node => {
        const rect = node.getBoundingClientRect()
        const cards = Array.from(node.querySelectorAll('article.vw-gallery-card'), card => {
          const { left, right, top, bottom } = card.getBoundingClientRect()
          const image = card.querySelector('.vw-gallery-image')
          const preview = image.getBoundingClientRect()
          const heading = card.querySelector('h2')
          const title = heading.getBoundingClientRect()
          const detail = card.querySelector('button').getBoundingClientRect()
          return { left, right, top, bottom, previewWidth: preview.width, previewHeight: preview.height,
            portrait: image.dataset.portrait === 'true', titleBottom: title.bottom, titleInset: title.left - left,
            titleSize: parseFloat(getComputedStyle(heading).fontSize), previewTop: preview.top, previewBottom: preview.bottom,
            detailTop: detail.top, detailRight: detail.right, detailBottom: detail.bottom }
        })
        return { left: rect.left, right: rect.right, top: rect.top, cards }
      })
      assert.ok(await shell.evaluate(node => node.scrollWidth <= node.clientWidth + 1), 'The gallery fits without horizontal scrolling')
      assert.ok(bounds.cards.every(card => card.left >= bounds.left - 1 && card.right <= bounds.right + 1), 'The previews stay inside the works region')
      assert.ok(bounds.cards.every(card => card.titleSize >= 16 && card.titleBottom <= card.previewTop), 'Every work starts with a larger title above the preview')
      assert.ok(bounds.cards.every(card => card.titleInset <= 12), 'Each work title aligns left')
      assert.ok(bounds.cards.every(card => card.detailBottom <= card.previewTop && card.right - card.detailRight <= 12), 'Every detail action sits at the upper right')
      if (width === 1200) assert.ok(new Set(bounds.cards.map(card => Math.round(card.left))).size > 1, 'Desktop works use more than one column')
      assert.equal(bounds.cards.some((card, index) => bounds.cards.slice(index + 1).some(other => card.left < other.right - 1
        && card.right > other.left + 1 && card.top < other.bottom - 1 && card.bottom > other.top + 1)), false, 'The previews do not overlap')
      const tall = bounds.cards.filter(card => card.portrait)
      assert.equal(tall.length, 3)
      if (layout === 'masonry') {
        await assertMasonryOrder(collection, masonryColumns)
        assert.ok(tall.every(card => card.previewHeight > card.previewWidth * 1.2), 'Masonry shows the full height of each long work')
        assert.ok(bounds.cards.some(card => card.previewHeight < card.previewWidth * 0.75), 'Short works sit alongside the portraits')
      } else {
        assert.ok(bounds.cards.every(card => Math.abs(card.previewHeight - card.previewWidth * 0.75) < 2), 'Grid thumbnails share a 4:3 frame')
      }
      if (capture) await capture(`${width}-${layout}`, shell)
    }
  }
  await page.setViewportSize(viewport)

  const detailCard = cards.filter({ has: page.getByRole('heading', { name: '人员画像', exact: true }) })
  assert.equal(await cards.getByRole('button', { name: '加入对话', exact: true }).count(), 0)
  const openDetails = detailCard.getByRole('button', { name: '查看详情', exact: true })
  await openDetails.click()
  const details = page.getByRole('dialog', { name: '人员画像', exact: true })
  await details.waitFor()
  const longImage = details.getByRole('img', { name: '人员画像预览' })
  await longImage.evaluate(img => img.decode())
  assert.ok(await longImage.evaluate(img => img.naturalHeight > img.naturalWidth
    && Math.abs(img.clientWidth / img.clientHeight - img.naturalWidth / img.naturalHeight) < 0.01), 'Details show the full uncropped long work')
  assert.ok(await details.locator('.vw-gallery-details-scroll').evaluate(region => region.scrollHeight > region.clientHeight), 'Long work details are scrollable')
  assert.equal(await shell.getByRole('complementary', { name: '会话', exact: true }).count(), 0)
  await selectedHistoryRow(firstSession.id).waitFor()
  if (capture) await capture('details', details)
  await page.keyboard.press('Escape')
  await details.waitFor({ state: 'hidden' })
  assert.equal(await openDetails.evaluate(button => button === document.activeElement), true)

  const historyChat = id => histories.locator(`[data-gallery-session-id=${JSON.stringify(id)}]`)
  await historyChat(firstSession.id).click()
  const firstChat = chatFor(shell, firstSession.id)
  await firstChat.composer.waitFor({ timeout: 15000 })
  assert.equal((await firstChat.composer.innerText()).trim(), '', 'Viewing work details leaves the chat draft empty')
  await firstChat.composer.click()
  await firstChat.composer.pressSequentially(galleryInstruction)
  await newChat()
  await shell.locator('.vw-gallery-create:enabled').waitFor()
  await firstChat.composer.waitFor({ timeout: 15000 })
  assert.deepEqual((await galleryState(page)).sessions.map(session => session.id), [firstSession.id])
  await selectedHistoryRow(firstSession.id).waitFor()
  assert.ok((await firstChat.composer.innerText()).includes(galleryInstruction))
  await firstChat.pane.getByRole('button', { name: '关闭会话', exact: true }).click()
  await newChat()
  await firstChat.composer.waitFor({ timeout: 15000 })
  assert.ok((await firstChat.composer.innerText()).includes(galleryInstruction), 'The native draft survives closing and reopening its panel')
  if (switchTheme) await assertGalleryThemes(page, shell, firstChat.pane, switchTheme, capture)
  return { firstSession }
}
