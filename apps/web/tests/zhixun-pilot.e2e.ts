import { basename, resolve } from 'node:path'
import { chromium } from 'playwright'
import { expect, it, onTestFinished } from 'vitest'
import { serveWebDocument } from '../../desktop/src/web-document.ts'
import { employeeDesktopVersion, employeeWelcomeBrand } from '../../desktop/src/locale.ts'
import { launchWebScaffold, watchConsole } from './scaffold.ts'

const desktopLabels = new Map([
  ['dsh-skills-manager', '技能'],
  ['zx-office', '文档工作台'],
  ['zx-hr-profile', '人力工作台'],
  ['zx-visual-workbench', '数图工作台'],
])

// The parent verifies and unpacks the selected archives before starting this opt-in test.
const fixture = process.env.ZHIXUN_PILOT_BUNDLES
it.runIf(fixture)('activates installed panels and verifies the selected desktop navigation', async () => {
  const dirs = JSON.parse(fixture!) as string[]
  const names = dirs.map(dir => basename(dir))
  expect(names.filter(name => /^dsh-mnemon(?:-|$)/iu.test(name))).toEqual([])
  const alone = process.env.ZHIXUN_PILOT_ALONE
  // Other workbenches remain independently testable in the generic Harness fixture.
  const legacyProbe = !!alone && !desktopLabels.has(alone)
  if (alone) {
    const dependencies = legacyProbe ? ['dsh-worktable', 'zhixun_sidebar'] : ['zhixun_sidebar']
    expect([...names].sort()).toEqual([alone, ...dependencies].sort())
  } else expect(names).toEqual(expect.arrayContaining(['dsh-worktable', 'zx-office', 'dsh-skills-manager']))
  const scaffold = await launchWebScaffold({
    firstUse: true,
    requireAllEntries: true,
    extraOverlayPath: resolve(import.meta.dirname, '../../desktop/resources/desktop-pilot.patch.yml'),
    profile: { hmr: false, packages: dirs.map(dir => ({ dir, enabled: true })) },
  })
  onTestFinished(() => scaffold.close())
  const executablePath = process.env.DSH_PLAYWRIGHT_EXECUTABLE_PATH
  const browser = await chromium.launch(executablePath === undefined ? {} : { executablePath })
  onTestFinished(() => browser.close())
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(15_000)
  const { warnings, pageErrors } = watchConsole(page)
  const origin = new URL(scaffold.authenticatedUrl).origin
  // Reuse Desktop's actual metadata while retaining the scaffold's own HTTP boot sequence.
  const branded = await serveWebDocument(new Request(origin), resolve(import.meta.dirname, '../dist'), {
    name: employeeWelcomeBrand.en, localName: employeeWelcomeBrand.zh, localUserName: '测试员工',
    version: employeeDesktopVersion, locale: 'zh-CN',
  })
  expect(branded.ok).toBe(true)
  const meta = (await branded.text()).match(/<meta name="dsh-desktop-[^>]+>/gu)?.join('')
  expect(meta).toContain('dsh-desktop-product-local-name')
  // The preview engine runs on a separate loopback port allocated by the Host.
  const engine = !!process.env.DSH_OFFICE_ELECTRON
  if (engine && process.env.ZHIXUN_PILOT_FROZEN !== '1') {
    throw new Error('Office 0.21.8 requires embedded Desktop. Use --integrated --frozen for external engine tests.')
  }
  let officeOrigin: string | undefined
  // Keep the original loopback document response. Fulfilling it from Playwright
  // changes Chromium's network address space and blocks the local editor frame.
  await page.addInitScript(({ expected, tags }) => {
    if (location.origin !== expected || window !== window.top) return
    const observer = new MutationObserver(() => {
      if (!document.head) return
      observer.disconnect()
      document.head.insertAdjacentHTML('afterbegin', tags)
    })
    observer.observe(document, { childList: true, subtree: true })
  }, { expected: origin, tags: legacyProbe ? '' : meta! })
  const officeErrors: string[] = []
  const officeCalls = new Set<string>()
  const officeOperation = (body: unknown) =>
    body && typeof body === 'object' && 'op' in body && typeof body.op === 'string' ? body.op : undefined
  page.on('response', (response) => {
    if (new URL(response.url()).pathname !== '/api/zx-office' || response.request().method() !== 'POST') return
    const op = officeOperation(response.request().postDataJSON()) ?? 'launch'
    if (response.ok()) officeCalls.add(op)
    else officeErrors.push(`${op} ${response.status()}`)
  })
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.origin === officeOrigin) return route.continue()
    if (url.origin !== origin) return route.abort()
    if (url.pathname === '/mark.gif' || url.pathname === '/icon.png') {
      const asset = await serveWebDocument(new Request(url), resolve(import.meta.dirname, '../../desktop/resources/dce-harness'))
      return route.fulfill({ status: asset.status, contentType: asset.headers.get('content-type')!, body: Buffer.from(await asset.arrayBuffer()) })
    }
    if (engine && url.pathname === '/api/zx-office' && route.request().method() === 'POST' && !officeOperation(route.request().postDataJSON())) {
      const response = await route.fetch({ maxRedirects: 0, timeout: 35_000 })
      if (response.ok()) {
        const body: unknown = await response.json()
        if (!body || typeof body !== 'object' || !('url' in body) || typeof body.url !== 'string') {
          throw new Error('Office launch response is missing the editor URL')
        }
        const service = new URL(body.url)
        if (service.protocol === 'http:' && service.hostname === '127.0.0.1' && service.port && service.pathname === '/docs/') {
          officeOrigin = service.origin
        }
      }
      return route.fulfill({ response })
    }
    return route.continue()
  })
  expect((await page.request.get(scaffold.authenticatedUrl)).ok()).toBe(true)
  // The first navigation also loads and activates every offline bundle.
  const [created] = await Promise.all([
    page.waitForResponse('**/api/session/create', { timeout: 45_000 }),
    page.goto(origin + '/', { timeout: 45_000 }),
  ])
  const createdSession: unknown = await created.json()
  expect(createdSession).toMatchObject({ result: { ok: true } })
  expect(scaffold.ctx.agentPresets.isFixed).toBe(true)
  expect(scaffold.ctx.get('pluginManager')).toBeUndefined()
  const input = page.locator('[data-composer-input][contenteditable=true]:visible').first()
  await input.waitFor({ timeout: 20_000 })
  const drawer = page.locator('.dsh-wt_publishedDrawer')
  const navigation = page.getByRole('navigation', { name: '全局面板' })
  const expected = [...desktopLabels].flatMap(([name, label]) => names.includes(name) ? [label] : [])
  const rows = navigation.getByRole('button')
  const hasOffice = names.includes('zx-office')
  const office = navigation.getByRole('button', { name: '文档工作台', exact: true })
  const checkGreeting = async (stacked: boolean) => {
    const greeting = page.getByText('让我们一起拥抱智能时代', { exact: true })
    const card = page.locator('[data-conversation-variant="main"] [data-composer-card]:visible')
    const logo = page.locator('img[data-dce-hero-mark]')
    await expect.poll(async () => {
      const [text, composer, mark] = await Promise.all([greeting.boundingBox(), card.boundingBox(), logo.boundingBox()])
      if (!text || !composer || !mark) return Infinity
      const axis = composer.x + composer.width / 2
      const offset = Math.abs(text.x + text.width / 2 - axis)
      if (stacked) return mark.y + mark.height <= text.y
        ? Math.max(offset, Math.abs(mark.x + mark.width / 2 - axis)) : Infinity
      return mark.x + mark.width <= text.x ? offset : Infinity
    }).toBeLessThanOrEqual(1)
  }
  const checkWindow = async (surface: 'home' | 'office') => {
    for (const [width, height, colorScheme] of [[1000, 720, 'dark'], [1440, 900, 'light']] as const) {
      await page.setViewportSize({ width, height })
      await page.emulateMedia({ colorScheme })
      await expect.poll(() => page.evaluate(() => document.documentElement.style.colorScheme)).toBe(colorScheme)
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      if (surface === 'home') {
        await expect.poll(() => rows.evaluateAll(nodes => nodes.map(el => el.getAttribute('aria-label')))).toEqual(expected)
        for (const label of expected) await navigation.getByRole('button', { name: label, exact: true }).click({ trial: true })
        const greeting = page.getByText('让我们一起拥抱智能时代', { exact: true })
        const logo = page.locator('img[data-dce-hero-mark]')
        await greeting.waitFor()
        await expect.poll(() => logo.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
        expect(await logo.evaluate(node => node.getBoundingClientRect().width)).toBe(44)
        expect(await greeting.evaluate(node => getComputedStyle(node).fontSize)).toBe('26px')
        await checkGreeting(false)
        expect(await drawer.count()).toBe(0)
        expect(await page.getByRole('button', {
          name: /^(选择工作区|添加工作区|插件 · 技能|自动化任务|创作文档|研读资料|分析数据|制作 PPT|整理会议|个人工作台|智询记忆管理)$/,
        }).count()).toBe(0)
        expect(await page.getByRole('group', { name: '办公场景' }).count()).toBe(0)
        expect(await page.getByTestId('mnemon-canvas').count()).toBe(0)
        await page.getByRole('button', { name: '搜索会话', exact: true }).waitFor()
        await input.click({ trial: true })
      } else {
        await page.locator('.zx-office').waitFor({ state: 'visible' })
      }
      const output = process.env.ZHIXUN_PILOT_SCREENSHOTS
      if (output) await page.screenshot({ path: resolve(output, surface + '-' + colorScheme + '.png'), animations: 'disabled' })
    }
  }
  const openSidebar = page.getByRole('button', { name: /^(打开侧边栏|展开侧边栏|展开侧栏|Open sidebar|Expand sidebar)$/i }).first()
  const newChat = page.getByRole('button', { name: '新建会话', exact: true }).last()
  if (!legacyProbe) {
    await expect.poll(() => page.locator('img[data-dce-brand-mark]').evaluateAll(nodes =>
      nodes.some(node => (node as HTMLImageElement).naturalWidth > 0))).toBe(true)
    await page.setViewportSize({ width: 760, height: 680 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const still = page.locator('img[data-dce-hero-mark]')
    await expect.poll(() => still.evaluate((node) => {
      const image = node as HTMLImageElement
      return image.currentSrc.endsWith('/icon.png') && image.naturalWidth > 0
    })).toBe(true)
    expect(await still.evaluate(node => node.getBoundingClientRect().width)).toBe(34)
    await checkGreeting(false)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(760)
    await page.setViewportSize({ width: 390, height: 720 })
    await checkGreeting(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    const output = process.env.ZHIXUN_PILOT_SCREENSHOTS
    if (output) await page.screenshot({ path: resolve(output, 'home-narrow.png'), animations: 'disabled' })
    await page.setViewportSize({ width: 760, height: 680 })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect.poll(() => still.evaluate(node => (node as HTMLImageElement).currentSrc)).toMatch(/\/mark\.gif$/u)
    await checkWindow('home')
    await input.fill('仅核对输入，保留草稿')
    await expect.poll(() => input.textContent()).toContain('仅核对输入')
    if (names.includes('dsh-skills-manager')) {
      await navigation.getByRole('button', { name: '技能', exact: true }).click()
      await page.locator('.dssm-main-panel').waitFor()
      expect(await page.locator('.dsh_market_resourceMain').count()).toBe(0)
      await newChat.click()
      await input.waitFor()
    }
    if (names.includes('zx-hr-profile')) {
      await navigation.getByRole('button', { name: '人力工作台', exact: true }).click()
      await page.locator('.zx-hr').waitFor()
      await openSidebar.waitFor()
      await page.getByRole('button', { name: '返回主会话', exact: true }).click()
      await input.waitFor()
      await expect.poll(() => openSidebar.isVisible()).toBe(false)
    }
  }

  if (names.includes('zx-visual-workbench')) {
    await navigation.getByRole('button', { name: '数图工作台', exact: true }).click()
    const gallery = page.locator('.vw-gallery-sidebar')
    await gallery.waitFor()
    if (alone) {
      const action = (name: string) => page.getByRole('button', { name, exact: true }).click()
      await action('制作一个看板')
      const layouts = page.locator('.zx-studio-template-grid .zx-studio-template')
      await layouts.first().waitFor()
      await action('纵版')
      await layouts.first().click()
      await action('另存为我的模板')
      await page.getByLabel('模板名称').fill('隔离验收看板')
      await action('保存模板')
      await page.getByText('已保存为我的模板。', { exact: true }).waitFor()
    }
    await openSidebar.click()
    await newChat.click()
    await input.waitFor()
  }
  if (legacyProbe && names.includes('zx-code-workbench')) {
    await drawer.getByRole('button', { name: /代码知识工作台|Code knowledge workbench/ }).click()
    const code = page.locator('.ck-app')
    await code.waitFor()
    if (alone) {
      const repo = code.locator('.cx-repos button').filter({ hasText: 'sample-repo' })
      await repo.click()
      await code.getByRole('button', { name: '开始建设' }).click()
      await code.getByRole('button', { name: '启用此版本' }).click({ timeout: 30_000 })
      await code.locator('.cx-mode:enabled').waitFor()
      await code.getByRole('button', { name: '返回智询会话' }).first().click()
      await code.waitFor({ state: 'hidden' })
      await drawer.getByRole('button', { name: /代码知识工作台|Code knowledge workbench/ }).click()
      await repo.getByText('2 个文件').waitFor()
    }
    await page.getByRole('button', { name: '返回智询会话' }).first().click()
    await page.locator('.ck-app').waitFor({ state: 'hidden' })
  }
  if (legacyProbe && names.includes('zx-governance')) {
    await drawer.getByRole('button', { name: /数据治理工作台|Data governance workbench/ }).click()
    const desk = page.locator('.gov')
    await desk.getByText('数据治理工作台', { exact: true }).waitFor()
    if (alone) {
      const choose = (name: string) => desk.getByRole('button', { name, exact: true }).first().click()
      await choose('公开制度演练')
      await choose('确认来源')
      await desk.getByText('确认条款', { exact: true }).waitFor()
      expect(await desk.locator('.gv-parsed article').count()).toBe(8)
      for (const step of ['确认条款', '确认评测集', '建立演练索引', '开始评测']) await choose(step)
      // This local rehearsal exercises the ten review transitions, not the answer quality.
      for (let i = 1; i <= 10; i++) {
        await choose('判对')
        await desk.getByText(`已复核 ${i} / 10`).first().waitFor()
      }
      await choose('确认验收')
      await choose('开通演练查询')
      const query = desk.getByPlaceholder('输入制度问题')
      await query.fill('交易密码泄露的后果谁承担？')
      await choose('查询制度')
      await desk.getByText(/第二十六条/).first().waitFor()
      await query.fill('今天天气如何')
      await choose('查询制度')
      await desk.getByText('本版资料没有足够依据，请转人工核实。').first().waitFor()
    }
    await desk.getByRole('button', { name: '返回智询' }).click()
    await desk.waitFor({ state: 'hidden' })
  }
  if (legacyProbe && names.includes('zx-data-workbench')) {
    await drawer.getByRole('button', { name: /业务本体工作台|Ontology workbench/i }).click()
    const desk = page.locator('.zx-onto')
    await desk.getByRole('button', { name: '载入六表样本' }).click()
    await desk.locator('.zo-next').getByText(/6 张表/).waitFor({ timeout: 45_000 })
    await desk.getByRole('button', { name: '返回会话' }).click()
    await desk.waitFor({ state: 'hidden' })
  }
  if (!hasOffice) {
    expect(officeCalls.size).toBe(0)
    expect(officeErrors).toEqual([])
    expect(warnings).toEqual([])
    expect(pageErrors).toEqual([])
    return
  }
  await office.click()
  await openSidebar.waitFor()
  await page.locator('.zx-office').waitFor({ state: 'visible', timeout: 15_000 })
  if (engine) {
    await expect.poll(() => !!officeOrigin, { timeout: 40_000 }).toBe(true)
    await page.locator('.zx-create:enabled').waitFor({ timeout: 30_000 })
    expect(await page.getByText(/未能启动|编辑器暂不可用/).count()).toBe(0)
  } else {
    // These pilot builds require the embedded Desktop engine. The CLI-only harness
    // must show recovery and disable creation instead of presenting a working editor.
    await page.locator('.zx-office').getByText(/本机预览运行环境完整/).waitFor()
    expect(await page.locator('.zx-create').first().isDisabled()).toBe(true)
    expect(officeErrors).toContain('launch 503')
    const refresh = page.locator('.zx-office').getByRole('button', { name: '刷新', exact: true })
    await refresh.click()
    await expect.poll(() => officeErrors.filter(value => value === 'launch 503').length).toBeGreaterThan(1)
    expect(await page.locator('.zx-create').first().isDisabled()).toBe(true)
  }
  await checkWindow('office')
  if (engine) {
    const frame = page.frameLocator('iframe.zx-office-frame:visible')
    for (const [name, selector] of [
      ['Word 文档', '.ProseMirror'],
      ['Excel 工作簿', '#univer-container canvas'],
      ['PPT 演示文稿', '.notes-pane textarea'],
    ] as const) {
      await page.locator('.zx-create:enabled').click()
      await page.getByRole('menuitem', { name, exact: true }).click()
      await frame.locator(selector).first().waitFor({ timeout: 30_000 })
      if (name === 'Word 文档') {
        const draft = frame.locator('.ProseMirror').first()
        await draft.click()
        await page.keyboard.insertText('内部测试空白草稿')
        await draft.getByText('内部测试空白草稿').first().waitFor()
      }
      await frame.getByRole('button', { name: '返回文档首页', exact: true }).click()
      await page.locator('.zx-create:enabled').waitFor()
    }
    expect(officeErrors).toEqual([])
    expect([...officeCalls]).toEqual(expect.arrayContaining(['historyIds', 'officeModels']))
  }
  expect(warnings).toEqual([])
  expect(pageErrors).toEqual([])
})
