import { basename, resolve } from 'node:path'
import { chromium } from 'playwright'
import { expect, it, onTestFinished } from 'vitest'
import { serveWebDocument } from '../../desktop/src/web-document.ts'
import { employeeDesktopVersion, employeeWelcomeBrand } from '../../desktop/src/locale.ts'
import { launchWebScaffold, watchConsole } from './scaffold.ts'

// Keep the acceptance cases independent of the browser-only implementation.
const examples = new Map([
  ['创作文档', '把这份草稿改成全员系统维护通知，写清时间、影响和联系人。'],
  ['研读资料', '这份 PDF 里的差旅报销要经过哪些审批？请标出页码。'],
  ['分析数据', '按部门汇总上月费用，找出超预算最多的部门。'],
  ['制作 PPT', '把这份月报做成 5 页汇报 PPT，突出进展和下一步。'],
  ['整理会议', '整理会议纪要，列出已定事项、负责人和截止日期。'],
])

// The parent verifies and unpacks the selected archives before starting this opt-in test.
const fixture = process.env.ZHIXUN_PILOT_BUNDLES
it.runIf(fixture)('activates the Desktop pilot bundles and renders the workbench drawer', async () => {
  const dirs = JSON.parse(fixture!) as string[]
  const names = dirs.map(dir => basename(dir))
  const alone = process.env.ZHIXUN_PILOT_ALONE
  if (alone) {
    expect([...names].sort()).toEqual([alone, 'dsh-worktable', 'zhixun_sidebar'].sort())
  } else expect(names).toEqual(expect.arrayContaining(['dsh-mnemon', 'dsh-worktable', 'zx-office', 'dsh-skills-manager']))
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
  }, { expected: origin, tags: meta! })
  const officeErrors: string[] = []
  const officeCalls = new Set<string>()
  page.on('response', response => {
    if (new URL(response.url()).pathname !== '/api/zx-office' || response.request().method() !== 'POST') return
    const op = response.request().postDataJSON().op ?? 'launch'
    if (response.ok()) officeCalls.add(op)
    else officeErrors.push(op + ' ' + response.status())
  })
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin === officeOrigin) return route.continue()
    if (url.origin !== origin) return route.abort()
    if (url.pathname === '/mark.gif' || url.pathname === '/icon.png') {
      const asset = await serveWebDocument(new Request(url), resolve(import.meta.dirname, '../../desktop/resources/dce-harness'))
      return route.fulfill({ status: asset.status, contentType: asset.headers.get('content-type')!, body: Buffer.from(await asset.arrayBuffer()) })
    }
    if (engine && url.pathname === '/api/zx-office' && route.request().method() === 'POST' && !route.request().postDataJSON().op) {
      const response = await route.fetch({ maxRedirects: 0, timeout: 35_000 })
      if (response.ok()) {
        const service = new URL((await response.json()).url)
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
  const { result } = await created.json()
  expect(result.ok, result.error?.code).toBe(true)
  expect(scaffold.ctx.agentPresets.isFixed).toBe(true)
  expect(scaffold.ctx.get('pluginManager')).toBeUndefined()
  const drawer = page.locator('.dsh-wt_publishedDrawer')
  await drawer.waitFor({ state: 'visible', timeout: 20_000 })
  expect(warnings).toEqual([])
  expect(pageErrors).toEqual([])
  const group = page.getByRole('group', { name: '办公场景' })
  await group.waitFor({ timeout: 12_000 })
  expect(await group.getByRole('button').allInnerTexts()).toEqual([...examples.keys()])
  await expect.poll(() => group.getByRole('button').first().isEnabled()).toBe(true)
  const checkWindow = async (surface: 'scenes' | 'office') => {
    for (const [width, height, colorScheme] of [[1200, 760, 'dark'], [1440, 900, 'light']] as const) {
      await page.setViewportSize({ width, height })
      await page.emulateMedia({ colorScheme })
      await expect.poll(() => page.evaluate(() => document.documentElement.style.colorScheme)).toBe(colorScheme)
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      if (surface === 'scenes') {
        for (const name of examples.keys()) await group.getByRole('button', { name, exact: true }).click({ trial: true })
      } else {
        await page.locator('.zx-office').waitFor({ state: 'visible' })
      }
      const output = process.env.ZHIXUN_PILOT_SCREENSHOTS
      if (output) {
        await page.screenshot({
          path: resolve(output, surface + '-' + colorScheme + '.png'), animations: 'disabled',
        })
      }
    }
  }
  const marks = page.locator('img[data-dce-brand-mark], img[data-dce-hero-mark]')
  await expect.poll(() => marks.evaluateAll(nodes => nodes.filter(node => (node as HTMLImageElement).naturalWidth > 0).length)).toBeGreaterThanOrEqual(2)
  await checkWindow('scenes')
  const input = page.locator('[data-composer-input][contenteditable=true]:visible').first()
  const fill = page.getByRole('button', { name: '填入示例', exact: true })
  for (const [name, example] of examples) {
    const button = group.getByRole('button', { name, exact: true })
    await button.click()
    await fill.waitFor()
    expect(await group.locator('[aria-pressed=true]').count()).toBe(1)
    const upload = page.getByRole('button', { name: '上传材料', exact: true })
    await upload.waitFor()
    if (name === '创作文档') {
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), upload.click()])
      await chooser.setFiles([])
    }
    await fill.click()
    await expect.poll(() => input.textContent()).toContain(example)
    await input.press('ControlOrMeta+a')
    await input.press('Backspace')
    await fill.waitFor()
    await button.click()
    await expect.poll(() => group.locator('[aria-pressed=true]').count()).toBe(0)
  }
  if (!alone) {
    // Memory is scoped to the disposable profile, with no model or external identity.
    const memoryName = /^(智询记忆管理|Zhixun Memory)$/u
    const memory = page.getByRole('button', { name: memoryName }).filter({ visible: true }).first()
    if (await memory.isVisible()) await memory.click()
    else {
      await page.getByRole('button', { name: /^(更多|More)$/i }).first().click()
      await page.getByRole('menuitem', { name: memoryName }).click()
    }
    const canvas = page.getByTestId('mnemon-canvas')
    await page.getByTestId('zx-memory-status').locator('[data-state="done"]').first().waitFor()
    await page.getByRole('tab', { name: /Personal memory|Runtime memory|个人记忆|运行时记忆/iu }).first().click()
    await canvas.getByRole('button', { name: /^(Add memory|添加记忆)$/iu }).click()
    const preference = '测试偏好是先给结论，再给两条依据。'
    await page.getByRole('textbox', { name: /Runtime memory content|运行时记忆内容/iu }).last().fill(preference)
    await page.getByRole('button', { name: /(?:Save to|保存到)/iu }).last().click()
    await page.getByRole('menuitem', { name: /^(User profile|用户画像)$/iu }).last().click()
    await page.getByRole('button', { name: /^(Add|添加)$/iu }).last().click()
    await canvas.getByText(preference, { exact: true }).waitFor()
    await page.getByRole('button', { name: /^(Back to chat|Back to session|返回对话|返回会话)$/iu }).first().click()
  }
  const office = drawer.getByRole('button', { name: /文档工作台|Document workbench/ })
  const personal = drawer.getByRole('button', { name: /个人工作台|Personal worktable/ })
  if (!await personal.isVisible()) await drawer.getByRole('button', { name: /^(工作台|Worktable)$/ }).click()
  const hasOffice = names.includes('zx-office')
  expect(await office.count()).toBe(hasOffice ? 1 : 0)
  await personal.click()
  await page.locator('.dsh-wt_publishedPage').waitFor()
  await page.locator('.dsh-wt_publishedBack').click()
  await personal.waitFor()
  if (names.includes('zx-visual-workbench')) {
    await drawer.getByRole('button', { name: /数图工作台|Visual Workbench/ }).click()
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
    await page.getByRole('button', { name: /^(打开侧边栏|展开侧边栏|展开侧栏|Open sidebar|Expand sidebar)$/i }).first().click()
    await personal.click()
    await page.locator('.dsh-wt_publishedBack').click()
  }
  if (names.includes('zx-code-workbench')) {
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
  if (names.includes('zx-governance')) {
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
        await desk.getByText('已复核 ' + i + ' / 10').first().waitFor()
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
  if (names.includes('zx-data-workbench')) {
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
