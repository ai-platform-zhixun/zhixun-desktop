import assert from 'node:assert/strict'

export const galleryInstruction = '请设计一张按部门统计人数的环形图。'

export async function waitForGalleryBinding(page) {
  await page.locator('.vw-welcome-action[data-creation=single]:enabled, .vw-gallery-create:enabled').waitFor({ timeout: 15000 })
  return galleryState(page)
}

export async function startGalleryCreation(page, name = 'AI 创建') {
  const single = page.getByRole('button', { name: '制作一张图', exact: true })
  const drafts = page.getByRole('button', { name: 'AI 草稿与资料', exact: true })
  if (!await single.isVisible() && !await drafts.isVisible()) {
    const create = page.getByRole('button', { name: '新建数图', exact: true })
    if (await create.isVisible()) await create.click({ timeout: 8000 })
    else if (await page.locator('.vw-gallery-home').isVisible()) await page.locator('.vw-gallery-home').click({ timeout: 8000 })
    else await page.getByRole('button',{name:'返回欢迎页',exact:true}).click()
  }
  // The stand-alone draft session has its own home entry. Single charts embed their conversation.
  const expand = page.getByRole('button', { name: '展开侧栏', exact: true })
  if (await expand.isVisible()) await expand.click()
  await drafts.click({timeout:15000})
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
    if (capture) await capture(mode, shell)
  }
  assert.notDeepEqual(samples[0], samples[1], 'Changing host appearance repaints the gallery and conversation')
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

export async function verifyGalleryEntry(page, capture) {
  const shell = page.locator('.vw-gallery-shell')
  const welcome = shell.locator('.vw-gallery-welcome')
  if (!await welcome.isVisible()) await shell.getByRole('button', { name: '新建数图', exact: true }).click()
  await shell.getByRole('heading', { name: '数图首页', exact: true }).waitFor({ timeout: 5000 })
  assert.equal(await welcome.locator('.vw-welcome-action').count(), 3)
  assert.equal(await welcome.locator('.vw-welcome-dashboard').count(), 0)
  await welcome.getByRole('searchbox', { name: '搜索作品名称' }).waitFor()
  assert.equal(await shell.getByRole('button', { name: '组件库', exact: true }).count(), 0)
  if (capture) await capture('welcome', shell)
  await welcome.getByRole('button', { name: '制作一个看板', exact: true }).click()
  await shell.getByRole('heading', {name:'制作看板', level:1}).waitFor()
  await shell.getByRole('button', { name: '直接进入布局编辑器', exact: true }).waitFor()
  await shell.getByRole('button', { name: '用图组模板快速搭建', exact: true }).waitFor()
  await startGalleryCreation(page, '从模板创建')
  await shell.getByRole('heading', { name: '全部模板', exact: true }).waitFor()
  await shell.getByRole('button', { name: '新建数图', exact: true }).click()
  await welcome.getByRole('button', { name: '制作一组图', exact: true }).click()
  await shell.getByRole('heading', { name: '制作图组', level: 1, exact: true }).waitFor()
  await shell.getByRole('button', { name: '左右双图', exact: true }).click()
  await shell.getByRole('region', {name:'组件预览工具条',exact:true}).waitFor()
  await startGalleryCreation(page)
  const chat = shell.getByRole('complementary', { name: '会话', exact: true })
  const input = chat.locator('[data-composer-input][contenteditable=true]')
  await input.waitFor({ timeout: 15000 })
  const id = await chat.locator('[data-gallery-conversation]').getAttribute('data-gallery-conversation')
  assert.ok(id)
  assert.equal(await shell.locator('.vw-gallery-welcome, .vw-gallery-collection').count(), 0)
  const sidebar = shell.locator('.vw-gallery-sidebar')
  const main = shell.locator('.vw-gallery-main')
  const before = await main.boundingBox()
  assert.ok((await chat.boundingBox()).width >= before.width - 1, 'Conversation fills the workbench')
  assert.equal(await sidebar.getByRole('button', { name: '历史会话', exact: true }).getAttribute('aria-expanded'), 'true')
  await sidebar.locator('[data-gallery-session-id="' + id + '"][aria-pressed=true]').waitFor()
  for (const name of ['从模板创建', '自选组件', '空白画布']) {
    await chat.getByRole('button', { name, exact: true }).waitFor()
  }
  assert.equal(await chat.getByRole('button', { name: '分步设计', exact: true }).count(), 0)
  if (capture) await capture('entry', shell)
  await shell.getByRole('button', { name: '收起侧栏', exact: true }).click()
  await sidebar.waitFor({ state: 'hidden' })
  const expanded = await main.boundingBox()
  assert.ok(expanded.width > before.width)
  assert.ok(Math.abs(expanded.x - (await shell.boundingBox()).x) <= 1)
  await chat.getByRole('button', { name: '从模板创建', exact: true }).click()
  await shell.getByRole('heading', { name: '全部模板', exact: true }).waitFor()
  await shell.getByRole('button', { name: '返回欢迎页', exact: true }).click()
  await startGalleryCreation(page)
  await input.waitFor({ timeout: 15000 })
  assert.equal(await chat.locator('[data-gallery-conversation]').getAttribute('data-gallery-conversation'), id)
  await sidebar.waitFor({ state: 'visible' })
}

export async function verifyGallery(page, { reopen, switchTheme, capture } = {}) {
  const shell = page.locator('.vw-gallery-shell')
  await shell.waitFor({ timeout: 10000 })
  const initial = await waitForGalleryBinding(page)
  await verifyGalleryEntry(page, capture)
  const entry = shell.locator('.vw-gallery-chat [data-composer-input]')
  await shell.getByRole('button', { name: '全部作品', exact: true }).click()
  const previews = []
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
    previews.push(await firstWork.locator('img').getAttribute('src'))
    if (capture) await capture(`work-card-${mode}`, firstWork)
  }
  if (switchTheme) {
    assert.notEqual(previews[0], previews[1], 'Work previews are rendered in the current host appearance')
    await switchTheme('light')
  }
  assert.equal(initial.workspace?.name, '数图工作区')
  assert.ok(initial.sessions.length <= 1, 'Opening the welcome screen never provisions a second blank')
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
  if (initial.sessions[0]) assert.equal(firstSession.id, initial.sessions[0].id)
  const selectedHistoryRow = id => shell.locator(`[data-gallery-session-id=${JSON.stringify(id)}][aria-pressed="true"]`)
  await selectedHistoryRow(firstSession.id).waitFor()
  await newChat()
  await shell.locator('.vw-gallery-create:enabled').waitFor()
  await chatFor(shell, firstSession.id).composer.waitFor()
  assert.deepEqual((await galleryState(page)).sessions.map(session => session.id), [firstSession.id],
    'Repeated New Session reopens the native blank instead of creating more history')
  await reopen()
  await shell.waitFor({ timeout: 10000 })
  await startGalleryCreation(page)
  await entry.waitFor({ timeout: 15000 })
  const restored = await waitForGalleryBinding(page)
  assert.equal(await shell.getByRole('button', { name: '历史会话', exact: true }).getAttribute('aria-expanded'), 'true')
  assert.equal(restored.workspace.id, created.workspace.id)
  assert.deepEqual(restored.sessions.map(({ id, name }) => ({ id, name })), [{ id: firstSession.id, name: firstSession.name }])
  await selectedHistoryRow(firstSession.id).waitFor()

  assert.equal((await header.innerText()).trim(), '数图工作台', 'The workbench title has no session subtitle')
  assert.ok(await header.locator('strong').evaluate(node => parseFloat(getComputedStyle(node).fontSize) >= 18))
  const sidebarNavigation = shell.getByRole('navigation', { name: '数图分类' })
  const sections = sidebarNavigation.locator(':scope > button, :scope > section > h2 > button')
  assert.equal(await sections.count(), 4)
  for (const [index, name] of ['全部作品', '模板库', '组件库', '我的数图'].entries()) {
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
  await componentsToggle.click()
  const chartLibrary = shell.getByRole('region', { name: '组件目录', exact: true })
  const facet = id => chartLibrary.locator(`[data-chart-facet="${id}"]`)
  const catalog = chartLibrary
  const componentCards = catalog.locator('[data-component-id]')
  const catalogIds = () => componentCards.evaluateAll(items => items.map(item => item.dataset.componentId))
  const componentSearch = catalog.getByRole('searchbox', { name: '搜索组件' })
  const allCategories = components.getByRole('button', { name: '全部组件', exact: true })
  const chartTypeRows = () => components.locator('[data-chart-group]:visible')
  const visibleChartTypes = () => chartTypeRows().evaluateAll(rows => rows.map(row => row.firstChild.textContent.trim()))
  assert.deepEqual(await visibleChartTypes(), ['折线图', '柱状图', '饼图', '散点图', '关系图', '地图', '组合图'])
  await components.getByRole('button', { name: '更多图型', exact: true }).click()
  for (const name of ['热力图', '日历图', '桑基图', '曲面图', '矩阵图']) assert.ok((await visibleChartTypes()).includes(name))
  const counts = await chartTypeRows().locator('span').allTextContents()
  assert.equal(counts.length, await chartTypeRows().count())
  assert.ok(counts.every(value => /^[1-9]\d*$/u.test(value)))
  await components.getByRole('button', { name: '收起图型', exact: true }).click()
  assert.equal(await allCategories.getAttribute('aria-pressed'), 'true')
  assert.ok((await catalogIds()).every(id => id.startsWith('chart.')
    || ['process.gantt', 'ui.section-heading', 'ui.status-marker'].includes(id)))
  const sampleCards = catalog.locator('[data-official-example]')
  assert.equal(await sampleCards.count(), 329)
  assert.equal(Number(await allCategories.locator('span').textContent()), await componentCards.count() + await sampleCards.count())
  const lineType = components.getByRole('button', { name: '折线图', exact: true })
  await lineType.click()
  const lineTotal = await componentCards.count() + await sampleCards.count()
  assert.equal(Number(await lineType.locator('span').textContent()), lineTotal)
  await allCategories.click()
  const contentFilter = catalog.getByRole('group', { name: '显示内容', exact: true })
  await contentFilter.getByRole('button', { name: '可绑定数据', exact: true }).click()
  assert.equal(await sampleCards.count(), 0)
  const category = async (id, group) => {
    if (group) await components.locator(`[data-chart-group="${group}"]`).click()
    else await allCategories.click()
    if (await facet(id).count()) await facet(id).click()
  }
  await componentSearch.fill('ui.table')
  assert.deepEqual(await catalogIds(), [])
  await componentSearch.fill('环形图')
  assert.deepEqual(await catalogIds(), ['chart.pie'])
  await componentSearch.fill('折线图')
  assert.ok((await catalogIds()).includes('chart.line-3d'))
  assert.ok(!(await catalogIds()).includes('chart.bar'))
  await category('line', 'line')
  assert.equal(await facet('line').getAttribute('aria-pressed'), 'true')
  await contentFilter.getByRole('button', { name: '内置样例', exact: true }).click()
  assert.equal(await sampleCards.count(), 40)
  assert.equal(Number(await lineType.locator('span').textContent()), lineTotal)
  assert.equal(await componentCards.count(), 0)
  await contentFilter.getByRole('button', { name: '全部', exact: true }).click()
  assert.ok(await componentCards.count())
  assert.equal(await sampleCards.count(), 40)
  assert.equal(await allCategories.getAttribute('aria-pressed'), 'false')
  assert.equal(await componentCards.getByRole('heading', { name: '区间带折线', exact: true }).count(), 1)
  assert.equal(await componentCards.getByRole('heading', { name: '阶梯折线图', exact: true }).count(), 1)
  assert.equal(await componentCards.getByRole('heading', { name: '堆叠面积图', exact: true }).count(), 1)
  await componentCards.filter({ has: page.getByRole('heading', { name: '可缩放折线图', exact: true }) })
    .getByRole('button', { name: '查看详情', exact: true }).click()
  const lineDetails = page.getByRole('dialog', { name: '折线图' })
  await lineDetails.locator('[data-chart-range-zoom] canvas').waitFor()
  assert.equal(await lineDetails.getByText('数据绑定', { exact: true }).isVisible(), false)
  const addLine = lineDetails.getByRole('button', { name: '添加到画布', exact: true })
  const previewViewport = page.viewportSize() ?? await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))
  try {
    await page.setViewportSize({ width: 720, height: 470 })
    const scrollArea = lineDetails.getByRole('region', { name: '折线图' })
    const scrollBounds = await scrollArea.boundingBox()
    const bounds = await addLine.boundingBox()
    assert.ok(await scrollArea.evaluate(element => element.scrollHeight > element.clientHeight), 'The short window requires scrolling')
    assert.ok(bounds && bounds.y + bounds.height <= 470, 'The canvas action stays in view on a short window')
    assert.ok(bounds && scrollBounds && bounds.y >= scrollBounds.y + scrollBounds.height, 'The canvas action sits below the scroll area')
    if (capture) await capture('short-component-preview', lineDetails)
  } finally {
    await page.setViewportSize(previewViewport)
  }
  if (capture) await capture('compact-component-preview', lineDetails)
  await lineDetails.getByText('使用说明', { exact: true }).click()
  await lineDetails.getByText(/必填.*分类\/时间字段、数值字段/u).waitFor()
  await lineDetails.getByText(/拖动图下方的滑块/u).waitFor()
  await lineDetails.getByRole('group', { name: '启用时间范围缩放' }).getByRole('button', { name: '关闭', exact: true }).click()
  await lineDetails.getByText(/悬停数据点查看/u).waitFor()
  await lineDetails.getByRole('group', { name: '启用时间范围缩放' }).getByRole('button', { name: '开启', exact: true }).click()
  await lineDetails.getByRole('button', { name: '重置时间范围' }).click()
  await lineDetails.getByRole('button', { name: '关闭详情', exact: true }).click()
  await category('pie', 'pie')
  await componentCards.first().getByRole('button', { name: '查看详情', exact: true }).click()
  const pieDetails = page.getByRole('dialog', { name: '饼图' })
  await pieDetails.locator('[data-chart-echarts-pie] canvas').waitFor()
  for (const mode of ['普通饼图', '环形图', '南丁格尔玫瑰图', '半环形图', '圆角环形图', '多层环形']) {
    const button = pieDetails.getByRole('button', { name: mode, exact: true })
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
  }
  await pieDetails.getByText('使用说明', { exact: true }).click()
  await pieDetails.getByText(/分类值用.*云平台\/计算/u).waitFor()
  await pieDetails.getByText('备选组件', { exact: true }).waitFor()
  if (capture) await capture('echarts-pie', pieDetails)
  await pieDetails.getByRole('button', { name: '关闭详情', exact: true }).click()
  await category('scatter', 'scatter')
  await catalog.locator('[data-component-variant="brush"]').getByRole('button', { name: '查看详情' }).click()
  const brush = page.getByRole('dialog', { name: '散点图', exact: true })
  const plot = brush.getByRole('region', { name: '框选散点图' }).locator('[data-chart-engine]')
  const linked = brush.getByRole('region', { name: '联动柱状图' })
  await linked.locator('[data-chart-engine] svg').waitFor()
  await plot.locator('svg path').first().waitFor({ state: 'attached' })
  assert.ok(await plot.locator('xpath=ancestor::div[contains(@class,"vw-gallery-component-preview")]').evaluate(preview =>
    preview.scrollWidth <= preview.clientWidth + 1))
  const [point] = await plot.locator('svg path').evaluateAll(nodes => nodes.map(node => {
    const { x, y, width, height } = node.getBoundingClientRect()
    return { x, y, width, height }
  }).filter(mark => Math.abs(mark.width - 8) < 0.5 && Math.abs(mark.height - 8) < 0.5))
  assert.ok(point)
  await page.mouse.move(point.x - 4, point.y - 4)
  await page.mouse.down()
  await page.mouse.move(point.x + point.width + 4, point.y + point.height + 4, { steps: 8 })
  await page.mouse.up()
  await linked.and(brush.locator('[data-linked-count]:not([data-linked-count="8"]):not([data-linked-count="0"])')).waitFor()
  if (capture) await capture('scatter-brush', brush)
  await brush.getByRole('button', { name: '清除框选' }).click()
  await linked.and(brush.locator('[data-linked-count="8"]')).waitFor()
  await brush.getByRole('button', { name: '关闭详情', exact: true }).click()
  await category('dataZoom')
  assert.equal(await componentCards.getByRole('heading', { name: '可缩放折线图', exact: true }).count(), 1)
  await catalog.getByRole('button', { name: '联动预览', exact: true }).click()
  const linkage = shell.getByRole('region', { name: '联动预览', exact: true })
  await linkage.getByRole('heading', { name: '联动预览', exact: true }).waitFor()
  const linkedPie = linkage.getByRole('region', { name: '饼图', exact: true })
  const linkedLine = linkage.getByRole('region', { name: '折线图', exact: true })
  const january = linkedPie.locator('[data-zx-key="1月"]')
  await january.hover()
  assert.equal(await linkedLine.getAttribute('data-linked-category'), '1月')
  await january.click()
  await linkage.getByRole('status').filter({ hasText: '已选 1月' }).waitFor()
  if (capture) await capture('echarts-linkage', shell)
  await linkage.getByRole('button', { name: '清除选中', exact: true }).click()
  assert.equal(await linkedLine.getAttribute('data-linked-category'), null)
  await linkage.getByRole('button', { name: '联动预览', exact: true }).click()
  await allCategories.click()
  assert.equal(await allCategories.getAttribute('aria-pressed'), 'true')
  await assertComponentCardLayout(componentCards)
  if (capture) await capture('component-library', shell)
  const comboCards = componentCards.and(catalog.locator('[data-component-id="chart.combo"]'))
  const comboPresets = [
    ['bar-line', '柱线组合图', 'line'], ['stacked-line', '堆叠柱＋折线', 'bar'],
    ['area-line', '面积＋折线', 'area'], ['bar-scatter', '柱形＋散点', 'scatter'],
    ['pareto', '帕累托图', 'line'], ['custom', '自定义组合', 'scatter'],
  ]
  assert.equal(await comboCards.count(), 8)
  for (const [variant, title] of comboPresets) {
    const card = comboCards.and(page.locator('[data-component-variant="' + variant + '"]'))
    await card.scrollIntoViewIfNeeded()
    await card.locator('[data-chart-engine] svg path').first().waitFor({ state: 'attached' })
    await card.getByRole('button', { name: '查看详情' }).click()
    const detail = page.getByRole('dialog', { name: title, exact: true })
    await detail.locator('[data-chart-engine] svg path').first().waitFor({ state: 'attached' })
    assert.equal(await detail.getByRole('group', { name: '组合类型' }).count(), 0)
    await page.keyboard.press('Escape')
  }
  await comboCards.and(catalog.locator('[data-component-variant="custom"]')).getByRole('button', { name: '查看详情' }).click()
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
  const customChart = customDetail.locator('[data-chart-engine] svg')
  await customChart.locator('path').first().waitFor({ state: 'attached' })
  const actualShape = sampleSeries.getByRole('combobox', { name: '实际的图形' })
  await actualShape.selectOption('off')
  assert.equal(await actualShape.inputValue(), 'off')
  await actualShape.selectOption('area')
  assert.equal(await actualShape.inputValue(), 'area')
  if (capture) await capture('combo-custom', customDetail)
  await page.keyboard.press('Escape')
  await componentSearch.fill('组合图')
  assert.equal(await comboCards.count(), 8)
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
  await percentDetail.getByText('使用说明', { exact: true }).click()
  await percentDetail.getByText(/悬停某段柱形查看它占该组总量的比例/u).waitFor()
  await percentDetail.getByText('配置、尺寸与联动', { exact: true }).click()
  const modeReference = percentDetail.getByRole('row').filter({ has: page.getByRole('rowheader', { name: '展示形式', exact: true }) })
  await modeReference.getByRole('cell', { name: '100% 堆叠', exact: true }).waitFor()
  await percentDetail.locator('svg').getByText('100%', { exact: true }).first().waitFor()
  await page.keyboard.press('Escape')
  await componentSearch.fill('')
  await category('bar', 'bar')
  await componentCards.and(catalog.locator('[data-component-variant="horizontal"]')).getByRole('button', { name: '查看详情' }).click()
  const presetBar = page.getByRole('dialog', { name: '柱状图', exact: true })
  assert.equal(await presetBar.getByRole('button', { name: '横向', exact: true }).getAttribute('aria-pressed'), 'true')
  await page.keyboard.press('Escape')
  await allCategories.click()
  await componentSearch.fill('环形图')
  assert.deepEqual(await catalogIds(), ['chart.pie'])
  await componentCards.getByRole('button', { name: '查看详情' }).click()
  const presetPie = page.getByRole('dialog', { name: '饼图', exact: true })
  assert.equal(await presetPie.getByRole('button', { name: '环形图', exact: true }).getAttribute('aria-pressed'), 'true')
  await presetPie.getByText('总计', { exact: true }).waitFor({ state: 'visible' })
  const pieLegend = presetPie.getByRole('group', { name: '图例', exact: true })
  const legendLabel = pieLegend.getByRole('button').first()
  assert.equal(await legendLabel.evaluate(element => getComputedStyle(element).fontSize), '13px')
  if (switchTheme) {
    const lightInk = await legendLabel.evaluate(element => getComputedStyle(element).color)
    await switchTheme('dark')
    await shell.and(page.locator('[data-preview-theme=dark]')).waitFor()
    assert.notEqual(await legendLabel.evaluate(element => getComputedStyle(element).color), lightInk)
    if (capture) await capture('pie-legend-dark', presetPie)
    await switchTheme('light')
    await shell.and(page.locator('[data-preview-theme=light]')).waitFor()
  }
  await page.keyboard.press('Escape')
  await componentSearch.fill('chart.bar')
  await catalog.locator('[data-component-id="chart.bar"]').getByRole('button', { name: '查看详情' }).click()
  const barDetail = page.getByRole('dialog', { name: '柱状图', exact: true })
  const barPreview = barDetail.locator('[data-chart-engine] svg')
  await barPreview.locator('path').first().waitFor({ state: 'attached' })
  const vertical = barDetail.getByRole('button', { name: '纵向', exact: true })
  const horizontal = barDetail.getByRole('button', { name: '横向', exact: true })
  assert.equal(await vertical.getAttribute('aria-pressed'), 'true')
  const initialPaths = await barPreview.locator('path').evaluateAll(paths => paths.map(path => path.getAttribute('d')))
  await horizontal.click()
  assert.equal(await horizontal.getAttribute('aria-pressed'), 'true')
  assert.notDeepEqual(await barPreview.locator('path').evaluateAll(paths => paths.map(path => path.getAttribute('d'))), initialPaths)
  for (const name of ['分组', '堆叠']) {
    const mode = barDetail.getByRole('button', { name, exact: true })
    await mode.click()
    assert.equal(await mode.getAttribute('aria-pressed'), 'true')
  }
  for (const name of ['正式', '实习']) {
    const legend = barPreview.getByText(name, { exact: true })
    assert.equal(await legend.evaluate(element => getComputedStyle(element).fontSize), '16px')
  }
  if (capture) await capture('bar-variants', barDetail)
  if (switchTheme) {
    const lightInk = await barPreview.getByText('正式', { exact: true }).evaluate(element => getComputedStyle(element).fill)
    await switchTheme('dark')
    await shell.and(page.locator('[data-preview-theme=dark]')).waitFor()
    await page.waitForFunction(previous => [...document.querySelectorAll('dialog[open] [data-chart-engine] svg text')]
      .some(element => element.textContent === '正式' && getComputedStyle(element).fill !== previous), lightInk)
    if (capture) await capture('bar-legend-dark', barDetail)
    await switchTheme('light')
    await shell.and(page.locator('[data-preview-theme=light]')).waitFor()
  }
  await barDetail.getByRole('button', { name: '正负条形图', exact: true }).click()
  await barPreview.getByText('流入', { exact: true }).first().waitFor()
  await page.keyboard.press('Escape')
  await barDetail.waitFor({ state: 'hidden' })
  await allCategories.click()
  for (const [id, name, binding, operation] of [
    ['chart.linked-ranking-trend', '排行＋趋势', /必填.*排行对象、时间字段、数值字段/u, /点击左侧排行的柱形/u],
    ['chart.linked-status-details', '状态分布＋明细', /每行对应一条记录/u, /点击环图里的「异常」/u],
  ]) {
    await componentSearch.fill(name)
    await catalog.locator(`[data-component-id="${id}"]`).getByRole('button', { name: '查看详情' }).click()
    const dialog = page.getByRole('dialog', { name, exact: true })
    await dialog.getByText('使用说明', { exact: true }).click()
    await dialog.getByText(binding).waitFor()
    await dialog.getByText(operation).waitFor()
    if (capture && id === 'chart.linked-status-details') await capture('component-usage', dialog)
    await page.keyboard.press('Escape')
  }
  for (const [id, name] of [
    ['chart.boxplot', '箱线图'], ['chart.candlestick', 'K 线图'],
    ['chart.scatter', '散点图'], ['chart.gauge', '仪表盘'], ['chart.funnel', '漏斗图'],
    ['chart.parallel', '平行坐标图'], ['chart.radar', '雷达图'], ['chart.heatmap', '热力图'],
    ['chart.matrix', '行列矩阵'], ['chart.chord', '和弦图'], ['chart.dataset', '数据集柱状图'],
    ['chart.scatter-matrix', '散点矩阵'], ['process.gantt', '甘特图'],
  ]) {
    await componentSearch.fill(id)
    const card = catalog.locator('[data-component-id]').filter({ has: page.getByRole('heading', { name, exact: true }) })
    const thumbnail = card.locator('.vw-gallery-component-thumbnail')
    await thumbnail.locator('[data-chart-engine] :is(svg, canvas)').first().waitFor()
    const heading = card.getByRole('heading', { name, exact: true })
    assert.equal(await heading.evaluate(node => node.scrollWidth <= node.clientWidth), true)
    assert.equal(await card.locator('p').count(), 0)
    if (capture) await capture(id, card)
    await card.getByRole('button', { name: '查看详情' }).click()
    const dialog = page.getByRole('dialog', { name, exact: true })
    const chart = dialog.locator('.vw-gallery-component-preview [data-chart-engine] :is(svg, canvas)').first()
    await chart.waitFor()
    assert.ok(await dialog.locator('p').first().isVisible())
    await dialog.getByText('使用说明', { exact: true }).click()
    await dialog.getByText('数据绑定', { exact: true }).waitFor()
    if (id === 'chart.candlestick') {
      await dialog.getByText(/保留名为 open、high、low 的列/u).waitFor()
      await dialog.getByText('配置、尺寸与联动', { exact: true }).click()
      const periods = dialog.getByRole('row').filter({ has: page.getByRole('rowheader', { name: '均线周期', exact: true }) })
      await periods.getByRole('cell', { name: '5、10', exact: true }).waitFor()
      if (capture) await capture('component-reference', dialog.locator('.vw-gallery-component-reference'))
    }
    if (id === 'chart.gauge') {
      const viewport = page.viewportSize() ?? await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))
      for (const [width, height] of [[1200, 860], [320, 470]]) {
        await page.setViewportSize({ width, height })
        for (const mode of ['环形', '半圆']) {
          const option = dialog.getByRole('button', { name: mode, exact: true })
          await option.click()
          assert.equal(await option.getAttribute('aria-pressed'), 'true')
          await chart.getByText('78.4', { exact: true }).waitFor()
          await chart.getByText('平台资源占用率', { exact: true }).waitFor()
        }
      }
      await page.setViewportSize(viewport)
    }
    if (id === 'chart.boxplot') {
      const marks = dialog.getByRole('group', { name: '图形标记' })
      assert.ok(await marks.getByText('中位数', { exact: true }).isVisible())
      for (const [name, label] of [['显示均值', '均值'], ['显示离群点', '离群点']]) {
        const control = dialog.getByRole('group', { name })
        await control.getByRole('button', { name: '关闭' }).click()
        assert.equal(await marks.getByText(label, { exact: true }).count(), 0)
        await control.getByRole('button', { name: '开启' }).click()
      }
      await dialog.getByRole('button', { name: '横向', exact: true }).click()
      await chart.locator('path').first().waitFor({ state: 'attached' })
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
      await chart.getByText(/简历投递/u).first().waitFor()
      await chart.getByText(/入职/u).first().waitFor()
      const pyramid = dialog.getByRole('button', { name: '金字塔', exact: true })
      await pyramid.click()
      assert.equal(await pyramid.getAttribute('aria-pressed'), 'true')
      await chart.getByText(/简历投递/u).first().waitFor()
    }
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
  }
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
  await startGalleryCreation(page)
  await entry.waitFor()
  await allWorks.click()
  await cards.first().waitFor()
  const originalCount = await cards.count()
  assert.ok(originalCount >= 7, 'The gallery renders its example works')
  assert.equal(await cards.locator('img').count(), originalCount)
  const images = await cards.locator('img').evaluateAll(nodes => nodes.map(image => [image.getAttribute('src'), image.alt]))
  assert.ok(images.every(([src, alt]) => src?.startsWith('data:image/png') && alt.endsWith('预览')), 'Every preview is a labelled local PNG')
  await cards.first().locator('img').evaluate(image => image.decode())

  await templatesToggle.click()
  const people = templates.getByRole('button', { name: '趋势对比', exact: true })
  await people.click()
  assert.equal(await people.getAttribute('aria-pressed'), 'true')
  await cards.getByRole('heading', { name: '同期趋势分析', exact: true }).waitFor()
  assert.equal(await cards.getByRole('heading', { name: '同期趋势分析', exact: true }).count(), 1)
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
  assert.ok(portraitPreviews[0].width < portraitPreviews[1].width, 'The taller preview uses a narrower column')
  assert.ok(portraitPreviews.every(({ width, height, ratio }) => Math.abs(height - width / ratio) < 2),
    'Both previews fill their cards using the original image proportions')
  if (capture) await capture('people-masonry', collection)
  const allTemplates = templates.getByRole('button', { name: '全部模板', exact: true })
  await allTemplates.click()
  // Desktop adds generated business templates to the eight portable samples.
  const available = await page.evaluate(async () => {
    const response = await fetch('api/zx-visual-workbench/templates-list', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ gallery: true }),
    })
    const result = await response.json()
    if (!response.ok || !result.ok) throw new Error('Could not read the gallery template catalog')
    return result.templates.filter(item => item.kind !== 'group').map(item => item.id)
  })
  for (const id of ['monthly', 'weekly', 'trend', 'targets', 'budget', 'conversion', 'schedule', 'workflow']) {
    assert.ok(available.includes('template-' + id), 'Missing bundled template ' + id)
  }
  assert.equal(available.length, new Set(available).size)
  await page.waitForFunction(expected => {
    const tally = document.querySelector('.vw-gallery-side-content [aria-pressed=true] span')
    const cards = document.querySelectorAll('.vw-gallery-collection > article[data-kind=template]')
    return cards.length === expected && Number(tally?.textContent) === expected
  }, available.length)
  await assertMasonryOrder(collection, 3, { tallestFirst: false })
  if (capture) await capture('new-templates', shell)
  const reports = templates.getByRole('button', { name: '概览汇报', exact: true })
  await reports.click()
  await cards.getByRole('heading', { name: '月度经营概览' }).waitFor()
  for (const name of ['整齐网格', '瀑布流']) {
    await works.getByRole('button', { name, exact: true }).click()
    assert.ok((await cards.first().boundingBox()).width <= 430, 'A template in a pair remains compact')
  }
  await own.click()
  assert.equal(await own.getAttribute('aria-pressed'), 'true')
  await shell.locator('.vw-gallery-collection, .vw-gallery-empty').first().waitFor()
  assert.equal(await cards.count(), 0, 'My work shows saved projects rather than gallery examples')
  for (const name of ['图','图组','看板']) await sidebarNavigation.getByRole('button',{name,exact:true}).waitFor()
  await startGalleryCreation(page)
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
      assert.equal(tall.length, 1)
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

  const detailCard = cards.filter({ has: page.getByRole('heading', { name: '月度销售复盘', exact: true }) })
  assert.equal(await cards.getByRole('button', { name: '加入对话', exact: true }).count(), 0)
  const openDetails = detailCard.getByRole('button', { name: '查看详情', exact: true })
  await openDetails.click()
  const details = page.getByRole('dialog', { name: '月度销售复盘', exact: true })
  await details.waitFor()
  const longImage = details.getByRole('img', { name: '月度销售复盘预览' })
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

export async function verifyHomeTransitions(page, sessionId, capture) {
  // Exercise navigation like a returning user without resetting the mounted gallery.
  const home = page.locator('.vw-gallery-shell')
  const nav = home.getByRole('navigation', { name: '数图分类' })
  const go = name => nav.getByRole('button', { name, exact: true }).click()
  const lookup = home.getByRole('searchbox')
  const closeChat = () => home.getByRole('button', { name: '关闭会话', exact: true }).click()
  const transitions = {}
  if (await home.locator('.vw-gallery-welcome').isVisible()) await startGalleryCreation(page)
  await go('全部作品')
  await lookup.fill('未命中测试关键词')
  await go('我的数图')
  transitions.personalQuery = await lookup.inputValue()
  await startGalleryCreation(page)
  if (!await nav.getByRole('button', { name: '概览汇报' }).isVisible()) await go('模板库')
  await go('概览汇报')
  await lookup.fill('月度经营')
  await go('项目流程')
  transitions.categoryQuery = await lookup.inputValue()
  await lookup.fill('')
  await startGalleryCreation(page, '自选组件')
  const chooser = home.locator('.vw-gallery-selection')
  const checkboxes = home.getByRole('checkbox')
  const categoryCount = nav.getByRole('button', { name: '全部组件', exact: true }).locator('span')
  transitions.selectionCount = Number(await categoryCount.textContent()) === await checkboxes.count()
  await home.locator('[data-chart-group="line"]').click()
  const line = home.locator('[data-component-id="chart.line"]:not([data-component-variant])')
  await line.getByRole('button', { name: '查看详情' }).click()
  const pickDialog = page.getByRole('dialog', { name: '折线图' })
  await pickDialog.getByRole('button', { name: '多系列', exact: true }).click()
  await pickDialog.getByRole('button', { name: '选择此组件' }).click()
  assert.ok(await line.getByRole('checkbox').isChecked())
  await home.locator('[data-chart-group="bar"]').click()
  await home.locator('[data-component-id="chart.bar"][data-component-variant="horizontal"]').getByRole('checkbox').check()
  assert.match(await chooser.innerText(), /已选\s*2/u)
  await chooser.getByRole('button', { name: '移除横向柱状图' }).click()
  assert.match(await chooser.innerText(), /已选\s*1/u)
  await home.locator('[data-component-id="chart.bar"][data-component-variant="horizontal"]').getByRole('checkbox').check()
  if (capture) await capture('home-pick', home)
  await chooser.getByRole('button', { name: '让 AI 构图' }).click()
  const { composer: input } = chatFor(home, sessionId)
  await input.waitFor()
  assert.equal((await input.innerText()).trim(), galleryInstruction)
  await closeChat()
  transitions.closedAfterUse = !await chooser.isVisible()
  await home.locator('.vw-gallery-home').click()
  await startGalleryCreation(page)
  await go('组件库')
  transitions.cleanBrowse = !await chooser.isVisible()
  assert.deepEqual(transitions, { personalQuery: '', categoryQuery: '', selectionCount: true, closedAfterUse: true, cleanBrowse: true })
  await home.locator('.vw-gallery-home').click()
  await startGalleryCreation(page)
}
