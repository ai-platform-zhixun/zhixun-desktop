import assert from 'node:assert/strict'
import { echartsGLResolver } from '../scripts/echarts-gl-resolver.mjs'
import { createRequire } from 'node:module'
import { readdir, readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { galleryState, startGalleryCreation, verifyGallery, verifyHomeTransitions } from './gallery-acceptance.mjs'
import { draftCases, draftEvidence } from './draft-acceptance.mjs'

const plugin = resolve(import.meta.dirname, '..')
const modules = resolve(plugin, '../../node_modules/.pnpm')
const require = createRequire(import.meta.url)
const executablePath = process.env.ZX_EDITOR_CHROMIUM
const screenshotDir = process.env.ZX_EDITOR_CAPTURE_DIR

test('the default workbench gallery manages native chats, drafts and responsive works', {
  skip: executablePath ? false : 'Set ZX_EDITOR_CHROMIUM to an installed Chromium executable',
}, async () => {
  const { build } = require(join(modules, 'esbuild@0.28.2/node_modules/esbuild'))
  const { chromium } = require(join(modules, 'playwright@1.61.1/node_modules/playwright'))
  const script = (await build({
    plugins: [echartsGLResolver],
    stdin: {
      contents: `
        import { createContext, createElement, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
        import { createRoot } from 'react-dom/client'
        import { apply } from './src/client'
        import { publishWorkbenchOpen } from './src/client/sessionNavigation'
        const media = matchMedia('(prefers-color-scheme: dark)')
        const applyTheme = event => document.body.toggleAttribute('data-ds-dark-theme', event.matches)
        media.addEventListener('change', applyTheme)
        applyTheme(media)
        const nativeDrafts = new Map()
        const nativeSession = createContext(undefined)
        window.quickSubmissions = []
        let WorkbenchTool
        function draftFor(sessionId) {
          let state = nativeDrafts.get(sessionId)
          if (state) return state
          let snapshot = ''
          let draftRev = 0
          const listeners = new Set()
          state = {
            get: () => snapshot,
            getInput: () => ({ draft: snapshot, draftRev }),
            subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener) },
            change: next => { snapshot = next; draftRev++; for (const listener of listeners) listener() },
          }
          nativeDrafts.set(sessionId, state)
          return state
        }
        function SessionProvider({ session, children }) {
          return <nativeSession.Provider value={session}>{children}</nativeSession.Provider>
        }
        function NativeComposer() {
          const { sessionId } = useContext(nativeSession)
          const draft = draftFor(sessionId)
          const snapshot = useSyncExternalStore(draft.subscribe, draft.get, draft.get)
          const [results, setResults] = useState([])
          useEffect(() => {
            const receive = ({ detail }) => setResults(previous => [...previous, detail])
            window.addEventListener('native-workbench-result', receive)
            return () => window.removeEventListener('native-workbench-result', receive)
          }, [])
          const editor = useRef(null)
          useLayoutEffect(() => {
            if (editor.current && editor.current.textContent !== snapshot) editor.current.textContent = snapshot
          }, [snapshot])
          const send = () => { window.quickSubmissions.push(draft.get()); draft.change('') }
          return <section data-conversation-session={sessionId}>
            {results.map(block => <WorkbenchTool key={block.seq} phase="result" block={block} ownerSessionId={sessionId} />)}
            <div ref={editor} data-composer-input role="textbox" contentEditable aria-label="消息内容"
              style={{ minHeight: '35px', border: '1px solid currentColor', whiteSpace: 'pre-wrap' }}
              onInput={event => draft.change(event.currentTarget.textContent ?? '')}
              onKeyDown={event => { if (event.key === 'Enter') send() }} />
            <button type="button" onClick={send}>发送</button>
          </section>
        }
        let nativeState = { sessions: [] }
        const nativeListeners = new Set()
        window.updateNativeGallery = state => {
          nativeState = state
          for (const listener of nativeListeners) listener()
        }
        function useWorkspaceHistory(workspaceId) {
          const state = useSyncExternalStore(listener => {
            nativeListeners.add(listener)
            return () => nativeListeners.delete(listener)
          }, () => nativeState)
          if (!workspaceId || state.workspace?.id !== workspaceId) return undefined
          const active = state.sessions.find(session => session.id === state.activeSessionId && !session.archived)
          const rows = state.sessions.filter(session => !session.archived && (!session.blank || session.id === state.activeSessionId))
          return { ready: true, rows, active }
        }
        const navigation = {
          connectWorkspace: id => window.connectNativeWorkspace(id),
          openSession(id, options) {
            if (options.preservePanel !== true) throw new Error('Native navigation must preserve the workbench panel')
            window.updateNativeGallery({ ...nativeState, activeSessionId: id })
            void window.selectNativeSession(id)
          },
        }
        let Panel
        apply({
          locale: { getSnapshot: () => ({ active: 'zh' }) },
          slots: {
            inject: (key, setup) => setup(),
            register: (options, component) => {
              if (options.name === 'main' && options.key === 'zx-visual-workbench') Panel = component
              if (options.name === 'tool.call.toolview' && options.key === 'visual_workbench') WorkbenchTool = component
              return () => {}
            },
          },
          sessions: {
            binding: sessionId => ({ sessionId, ctx: { sessionId }, session: { sessionId } }),
            retain: sessionId => ({ sessionId, ready: Promise.resolve(), release() {} }),
          },
          layout: { selectPanel() {} }, effect: setup => setup(),
          get: key => key === 'uiWorkspace' ? navigation : key === 'conversation' ? {
            async sendSession(session, text, attachments, mode) {
              if (!session.sessionId || attachments.length || mode !== 'queue') throw new Error('Wrong native shortcut route')
              window.quickSubmissions.push(text)
              return { kind: 'success' }
            },
            input: { for(scope) { return { state: { getSnapshot: () => draftFor(scope.sessionId).getInput() }, submit() {
              const draft = draftFor(scope.sessionId)
              window.quickSubmissions.push(draft.get())
              draft.change('')
            } } }, requestDraftInitialization(binding, { prompt, whenDraftExists }) {
              const draft = draftFor(binding.sessionId)
              if (whenDraftExists === 'keep' && draft.get().trim()) return 'preserved'
              draft.change(whenDraftExists === 'replace' ? prompt : [draft.get(), prompt].filter(Boolean).join(String.fromCharCode(10, 10)))
              return 'applied'
            } },
          } : undefined,
        })
        window.publishWorkbenchOpen = publishWorkbenchOpen
        createRoot(document.getElementById('app')).render(createElement(Panel, { SessionProvider, useWorkspaceHistory, renderSlot: () => <NativeComposer /> }))
      `,
      loader: 'tsx', resolveDir: plugin,
    },
    bundle: true, jsx: 'automatic', write: false,
    nodePaths: [join(modules, 'node_modules')],
    define: { 'process.env.NODE_ENV': '"production"' },
  })).outputFiles[0].text
  const browser = await chromium.launch({ executablePath, ignoreDefaultArgs: ['--hide-scrollbars'] })
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 860 } })
    page.setDefaultTimeout(9000)
    const errors = []
    const requests = []
    let refinementAttempts = 0
    const pendingRefinement = Promise.withResolvers()
    const sessions = []
    const customTemplate = JSON.parse(await readFile(new URL('../src/host/business-layouts/composition-analysis.json', import.meta.url), 'utf8'))
    customTemplate.id = 'custom-11111111-2222-4333-8444-555555555555'
    customTemplate.name = '销售渠道自定义模板'
    let projectCards = [
      { id: 'old', name: '交付趋势', studioKind: 'chart', updatedAt: '2026-01-01T00:00:00Z' },
      { id: 'template', name: '内部模板', studioKind: 'board', studioTemplate: true },
      { id: 'new', name: '月度经营概览', studioKind: 'board', updatedAt: '2026-07-09T00:00:00Z' },
    ]
    let receipts = [{ artifactId: 'snapshot', sessionId: 'draft', revisionId: 'rev', title: '会话中的支出分析' }]
    let failProjects = true
    let customVisible = false
    const templateIds = (await readdir(new URL('../src/assets/templates/', import.meta.url)))
      .filter(file => file.endsWith('.json')).map(file => file.slice(0, -5))
    const hostActions = []
    const recordedRevisions = new Map()
    const failedPreviewLoads = new Set()
    const nativeConnections = []
    const contexts = new Map()
    let failSummary = true
    let pauseSummary
    let finishDraftTarget
    let delayHistoryPage = true
    let delayGalleryStage = false
    let finishGalleryStage
    let restoreDraftState
    let workspace
    let offline = true
    let activeSessionId
    const snapshot = () => ({ workspace, activeSessionId, sessions: sessions.map(session => ({ ...session, title: session.name })) })
    const sync = () => page.evaluate(state => window.updateNativeGallery(state), snapshot())
    await page.exposeFunction('connectNativeWorkspace', async id => {
      assert.equal(workspace?.id, id)
      nativeConnections.push(id)
      let blank = sessions.find(session => session.blank && !session.archived)
      if (!blank) {
        blank = { id: 'native-qa-' + String(sessions.length + 1), name: '', blank: true }
        sessions.unshift(blank)
      }
      await sync()
      return blank.id
    })
    await page.exposeFunction('selectNativeSession', id => {
      assert.ok(sessions.some(session => session.id === id && !session.archived))
      activeSessionId = id
    })
    page.on('pageerror', error => errors.push(error.message))
    await page.route('**/*', async route => {
      const url = new URL(route.request().url())
      if (url.hostname === '127.0.0.1' && url.pathname === '/gallery') return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>body{color-scheme:light;margin:0;overflow:hidden;--dsw-alias-bg-base:#fbfbfd;--dsw-alias-label-primary:#191a20}body[data-ds-dark-theme]{color-scheme:dark;--dsw-alias-bg-base:#14161b;--dsw-alias-label-primary:#f5f5f8}</style><body><div id="app" style="height:100vh"></div></body></html>',
      })
      if (url.hostname === '127.0.0.1' && url.pathname === '/api/zx-visual-workbench/echarts-example-file') {
        const file = url.searchParams.get('file')
        assert.match(file, /^thumbnails\/(dark|light)\/[a-z0-9_-]+\.webp$/i)
        const bytes = await readFile(join(plugin, 'dist/assets/echarts-examples', file)).catch(error => {
          if (error.code !== 'ENOENT') throw error
          return undefined
        })
        return bytes ? route.fulfill({ body: bytes, contentType: 'image/webp' })
          : route.fulfill({ body: '<svg xmlns="http://www.w3.org/2000/svg" width="384" height="216"/>', contentType: 'image/svg+xml' })
      }
      if (url.hostname === '127.0.0.1' && url.pathname === '/api/zx-visual-workbench/projects-list') {
        if (failProjects) return route.fulfill({ json: { ok: false, error: { code: 'network', message: '作品读取失败' } } })
        return route.fulfill({ json: { ok: true, projects: projectCards } })
      }
      if (url.hostname === '127.0.0.1' && url.pathname === '/api/zx-visual-workbench/session-artifact-get') {
        const body = route.request().postDataJSON()
        const receipt = recordedRevisions.get(body.revisionId)
        assert.equal(body.artifactId, receipt.artifactId)
        assert.equal(body.sessionId, receipt.sessionId)
        if (failedPreviewLoads.delete(body.revisionId)) {
          return route.fulfill({ status: 503, json: { ok: false, error: { message: '预览暂时不可用' } } })
        }
        return route.fulfill({ json: { ok: true, receipt, doc: receipt.doc, gallerySession: true } })
      }
      if (url.hostname === '127.0.0.1' && url.pathname === '/api/zx-visual-workbench/templates-list') return route.fulfill({ json: { ok: true, templates: [
        ...templateIds.map(id => ({ id, name: id })),
        ...(customVisible ? [
          { id: customTemplate.id, name: customTemplate.name, kind: 'workbench', description: '测试用途' },
          { id: 'custom-22222222-2222-4333-8444-555555555555', name: '测试组件组', kind: 'group' },
        ] : []),
      ] } })
      if (url.hostname === '127.0.0.1' && url.pathname === '/api/zx-visual-workbench/template-preview') {
        const id = route.request().postDataJSON().id
        assert.ok(id === customTemplate.id || templateIds.includes(id))
        const doc = id === customTemplate.id ? customTemplate
          : JSON.parse(await readFile(new URL(`../src/assets/templates/${id}.json`, import.meta.url), 'utf8'))
        return route.fulfill({ json: { ok: true, doc } })
      }
      if (url.hostname === '127.0.0.1' && url.pathname === '/api/zx-visual-workbench/project-get') {
        const project = projectCards.find(item => item.id === route.request().postDataJSON().id)
        return route.fulfill({ json: { ok: true, doc: { ...customTemplate, ...project, dataSources: customTemplate.dataSources.map(source => ({
          ...source, rows: [
            { category: '实测渠道甲', value: 18, label: '渠道甲', detail: '18' },
            { category: '实测渠道乙', value: 7, label: '渠道乙', detail: '7' },
          ],
        })) } } })
      }
      if (url.hostname === '127.0.0.1' && url.pathname.startsWith('/api/zx-visual-workbench/gallery-')) {
        const action = url.pathname.split('/').at(-1)
        const body = route.request().postDataJSON()
        assert.equal(route.request().method(), 'POST')
        hostActions.push({ action, body })
        if (action === 'gallery-draft-refine') {
          assert.equal(body.text, '招聘会看岗位积压')
          assert.equal(body.lang, 'zh')
          refinementAttempts++
          if (refinementAttempts === 2) return route.fulfill({ json: { ok: false, error: { message: 'model busy' } } })
          if (refinementAttempts === 3) await pendingRefinement.promise
          return route.fulfill({ json: { ok: true, suggestion: '建议用岗位积压排名作主图，并列出待处理岗位。' } })
        }
        if (action === 'gallery-draft-target' && body.revisionId === 'first-revision' && body.pageId === 'page-2' && delayHistoryPage) {
          delayHistoryPage = false
          await new Promise(resolve => { finishDraftTarget = resolve })
          return route.fulfill({ status: 409, json: { ok: false, error: { message: 'Pending target unavailable' } } })
        }
        if (action === 'gallery-canvas-context' && !body.artifactId && delayGalleryStage) {
          delayGalleryStage = false
          await new Promise(resolve => { finishGalleryStage = resolve })
          return route.fulfill({ json: { ok: true } })
        }
        if (action === 'gallery-draft-state' && restoreDraftState) {
          const pendingRestore = restoreDraftState
          restoreDraftState = undefined
          pendingRestore.started()
          return route.fulfill({ json: { ok: true, latest: await pendingRestore.receipt } })
        }
        if (action === 'gallery-canvas-context' || action === 'gallery-draft-state' || action === 'gallery-draft-target') {
          return route.fulfill({ json: { ok: true } })
        }
        if (action === 'gallery-workbenches-list') return route.fulfill({ json: { ok: true, artifacts: receipts } })
        if (action === 'gallery-creation-summary') {
          if (failSummary) {
            failSummary = false
            return route.fulfill({ json: { ok: false, error: { code: 'network', message: '暂时无法恢复会话' } } })
          }
          if (pauseSummary) await pauseSummary

          const saved = contexts.get(body.sessionId)
          return route.fulfill({ json: { ok: true, componentCount: saved?.components.length ?? 0,
            templateName: saved?.templateId ? monthly.name : undefined } })
        }
        if (action === 'gallery-creation-context') {
          contexts.set(body.sessionId, body)
          assert.ok(sessions.some(session => session.id === body.sessionId))
          return route.fulfill({ json: { ok: true } })
        }
        if (action === 'gallery-workspace-open') {
          workspace ??= { id: 'workspace-qa', name: '数图工作区' }
          if (body.name && sessions.length === 0) {
            const id = 'native-qa-' + String(sessions.length + 1)
            sessions.unshift({ id, name: body.name, blank: true })
          }
        } else {
          assert.equal(action, 'gallery-workspace-state')
          if (offline) return route.fulfill({ status: 503, json: { ok: false, error: { message: '工作区暂时不可用' } } })
        }
        await route.fulfill({ json: { ok: true, workspace, sessions, activeSessionId: sessions[0]?.id } })
        if (action === 'gallery-workspace-open') await sync()
        return
      }
      requests.push(`${url.origin}${url.pathname}`)
      return route.abort()
    })
    const mount = async () => {
      await page.addScriptTag({ content: script })
      await sync()
    }
    await page.goto('http://127.0.0.1/gallery')
    await mount()
    const offlineWarning = page.getByRole('alert').filter({ hasText: '工作区暂时不可用' })
    await offlineWarning.waitFor({ timeout: 5000 })
    assert.ok(await page.getByRole('button', { name: '制作一张图', exact: true }).isDisabled())
    offline = false
    await offlineWarning.getByRole('button', { name: '重试', exact: true }).click()
    await offlineWarning.waitFor({ state: 'hidden' })
    assert.deepEqual(nativeConnections, [], 'The welcome screen waits for a creation choice')
    const viewport = page.viewportSize()
    const welcome = page.locator('.vw-gallery-welcome')
    await welcome.getByRole('alert').waitFor({ timeout: 4000 })
    failProjects = false
    await welcome.getByRole('button', { name: '重试' }).click()
    await welcome.locator('[data-project-id="new"]').waitFor()
    assert.deepEqual(await welcome.locator('[data-project-id]').evaluateAll(nodes => nodes.map(n => n.dataset.projectId)), ['new', 'old'])
    const filter = welcome.getByRole('searchbox', { name: '搜索作品名称' })
    await filter.fill('趋势')
    assert.equal(await welcome.locator('[data-project-id]').count(), 1)
    await filter.fill('无匹配')
    await welcome.getByText('没有匹配的作品').waitFor()
    await filter.fill('')
    await welcome.getByRole('button', { name: '会话作品' }).click()
    await welcome.getByText('会话中的支出分析').waitFor()
    await welcome.getByRole('button', { name: '最近编辑' }).click()
    assert.deepEqual(nativeConnections, [], 'Browsing never starts a conversation')
    for (const [width, colorScheme] of [[360, 'light'], [520, 'dark'], [800, 'light'], [1200, 'dark'], [1200, 'light']]) {
      await page.setViewportSize({ width, height: viewport.height })
      await page.emulateMedia({ colorScheme })
      await page.locator(`.vw-gallery-shell[data-preview-theme="${colorScheme}"]`).waitFor()
      assert.ok(await welcome.evaluate(node => node.scrollWidth <= node.clientWidth + 1))
      const bar = page.locator('.vw-welcome-bar')
      assert.ok(await bar.evaluate(node => node.scrollWidth <= node.clientWidth + 1))
      assert.equal(await page.locator('aside.vw-gallery-sidebar:visible').count(), 0)
      const cards = await welcome.locator('.vw-welcome-action').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()))
      assert.equal(cards.length, 3)
      assert.deepEqual(await welcome.locator('svg.vw-welcome-art').evaluateAll(icons => icons.map(icon => icon.dataset.plot)),
        ['trend', 'linked', 'dashboard'])
      assert.equal(await welcome.locator('.vw-welcome-action img, .vw-welcome-action svg text').count(), 0)
      assert.ok(cards.every(card => Math.abs(card.width - cards[0].width) < 1 && Math.abs(card.height - cards[0].height) < 1))
      if (width >= 520) assert.ok(cards.every(card => Math.abs(card.top - cards[0].top) < 1))
      const toolbar = await welcome.locator('.vw-welcome-tools').boundingBox()
      assert.ok(toolbar.y >= cards[2].bottom)
      assert.ok(Math.abs(toolbar.x - cards[0].x) <= 1)
      assert.ok(Math.abs(toolbar.x + toolbar.width - cards[2].right) <= 1)
      if (screenshotDir) await page.screenshot({ path: join(screenshotDir, 'welcome-' + width + '-' + colorScheme + '.png') })
    }
    receipts = []
    projectCards = []
    await page.getByRole('button', { name: 'AI 草稿与资料', exact: true }).click()
    await page.getByRole('alert').filter({ hasText: '暂时无法恢复会话' }).waitFor()
    assert.deepEqual(nativeConnections, [workspace.id])
    await page.getByRole('button', { name: '重试', exact: true }).click()
    const entry = page.locator('.vw-gallery-chat')
    await entry.locator('[data-composer-input]').waitFor()
    assert.deepEqual(nativeConnections, [workspace.id, workspace.id])
    assert.equal(sessions.length, 1)
    assert.equal(contexts.size, 0, 'Entering never resets the existing creation context')
    for (const [width, colorScheme] of [[520, 'dark'], [760, 'light'], [1200, 'dark']]) {
      await page.setViewportSize({ width, height: viewport.height })
      await page.emulateMedia({ colorScheme })
      await page.locator(`.vw-gallery-shell[data-preview-theme="${colorScheme}"]`).waitFor()
      assert.equal(await entry.getByRole('button', { name: '分步设计', exact: true }).count(), 0)
      assert.ok(await entry.evaluate(el => el.scrollWidth <= el.clientWidth + 1))
      if (screenshotDir) await page.screenshot({ path: join(screenshotDir, 'entry-' + width + '-' + colorScheme + '.png') })
    }
    await page.setViewportSize(viewport)
    await page.emulateMedia({ colorScheme: 'light' })
    const reopen = async () => { await page.reload(); await mount() }
    const paused = Promise.withResolvers()
    pauseSummary = paused.promise
    const pending = page.waitForRequest(request => request.url().endsWith('/gallery-creation-summary'))
    await reopen()
    await page.getByRole('button', { name: 'AI 草稿与资料', exact: true }).click()
    await pending
    await page.getByRole('button', { name: '我的数图', exact: true }).click()
    paused.resolve()
    pauseSummary = undefined
    await page.getByRole('heading', { name: '我的数图', exact: true }).waitFor()
    assert.equal(await entry.count(), 0, 'A late workspace connection must not take over the library')
    await reopen()
    const { firstSession } = await verifyGallery(page, {
      reopen,
      switchTheme: colorScheme => page.emulateMedia({ colorScheme }),
      ...(screenshotDir ? { capture: (name, element) => element.screenshot({ path: join(screenshotDir, `gallery-${name}.png`), scale: 'css' }) } : {}),
    })
    await startGalleryCreation(page)
    const starter = page.getByRole('complementary', { name: '会话', exact: true })
    const input = starter.getByRole('textbox', { name: '消息内容' })
    const demand = '会议投屏，比较各车间返修费用和月度变化，下面放明细'
    await input.fill(demand)
    assert.equal(await starter.getByRole('button', { name: '分步设计', exact: true }).count(), 0)
    assert.equal(await input.textContent(), demand, 'The native composer retains the design brief')
    await input.fill('这些是稍后要发送的独立要求')
    await starter.getByRole('button', { name: '招聘漏斗', exact: true }).click()
    const presetPrompt = await page.evaluate(() => window.quickSubmissions.at(-1))
    assert.match(presetPrompt, /hiring.*直接生成/u)
    assert.equal(await input.textContent(), '这些是稍后要发送的独立要求')
    await input.fill('招聘会看岗位积压')
    const refine = starter.getByRole('button', { name: '优化提示词', exact: true })
    await refine.click()
    const refinement = page.getByRole('dialog', { name: '优化提示词' })
    await refinement.getByText('招聘会看岗位积压', { exact: true }).waitFor()
    await refinement.getByRole('status').getByText('AI 构图建议', { exact: true }).waitFor()
    assert.equal(await refinement.getByRole('textbox', { name: /推荐方案/u }).inputValue(), '建议用岗位积压排名作主图，并列出待处理岗位。')
    await refinement.getByRole('button', { name: '取消', exact: true }).click()
    assert.equal(await input.textContent(), '招聘会看岗位积压')
    await refine.click()
    await refinement.getByRole('status').getByText('AI 建议暂不可用，已载入构图建议。', { exact: true }).waitFor()
    await refinement.getByRole('button', { name: '重试 AI 建议', exact: true }).click()
    await refinement.getByRole('status').getByText('AI 正在完善需求', { exact: true }).waitFor()
    await refinement.getByRole('textbox', { name: /推荐方案/u }).fill('让岗位排名居左，并使用浅色主题。')
    pendingRefinement.resolve()
    await refinement.getByRole('status').getByText('已保留你编辑的建议', { exact: true }).waitFor()
    await refinement.getByRole('button', { name: '采用并发送', exact: true }).click()
    assert.match(await page.evaluate(() => window.quickSubmissions.at(-1)), /招聘会看岗位积压[\s\S]*岗位排名居左/u)
    await input.fill('展示会议行动项')
    await starter.getByRole('button', { name: '按推荐生成', exact: true }).click()
    assert.match(await page.evaluate(() => window.quickSubmissions.at(-1)), /推荐方案直接生成数图草稿[\s\S]*展示会议行动项/u)
    draftEvidence('browser', draftCases.quick, { presetPrompt, sameComposer: true, cancelledRefinementPreservedOriginal: true,
      lateModelSuggestionPreservedEdits: true, recommendationIncludedOriginal: true })
    assert.deepEqual(await page.locator('.vw-gallery-create').evaluate(node => {
      const style = getComputedStyle(node)
      return { weight: style.fontWeight, background: style.backgroundImage, color: style.color }
    }), { weight: '800', background: 'none', color: 'rgb(16, 24, 39)' })
    assert.equal(await page.getByRole('searchbox').count(), 0, 'Work search is hidden during a conversation')
    await input.fill('请设计一张按部门统计人数的环形图。')
    assert.deepEqual(requests.filter(url => !url.endsWith('/favicon.ico')), [], 'The gallery uses only its local native host routes')
    assert.deepEqual(hostActions.filter(entry => entry.action === 'gallery-workspace-open'), [
      { action: 'gallery-workspace-open', body: {} },
    ])
    assert.ok(nativeConnections.length >= 5 && nativeConnections.every(id => id === workspace.id))
    assert.equal(sessions.length, 1)
    assert.equal(activeSessionId, firstSession.id)
    await page.getByRole('button', { name: '关闭会话', exact: true }).click()

    await verifyHomeTransitions(page, firstSession.id, screenshotDir
      ? (name, locator) => locator.screenshot({ path: join(screenshotDir, name + '.png') })
      : undefined)
    const submission = hostActions.filter(entry => entry.action === 'gallery-creation-context').at(-1).body
    assert.deepEqual(submission.components.map(item => item.id), ['chart.line', 'chart.bar'])
    assert.equal(submission.components[0].props.mode, 'multi')
    assert.equal(submission.components[1].props.orientation, 'horizontal')
    assert.equal(submission.sessionId, firstSession.id)
    await page.getByRole('navigation', { name: '数图分类' }).getByRole('button', { name: '组件库', exact: true }).click()
    const library = page.locator('.vw-gallery-shell')
    const togglePicks = library.getByRole('button', { name: '选组件', exact: true })
    await togglePicks.click()
    const items = library.getByRole('checkbox')
    const arrange = library.getByRole('button', { name: '让 AI 构图', exact: true })
    assert.ok(await arrange.isDisabled())
    for (let index = 0; index < 12; index++) await items.nth(index).check()
    await page.setViewportSize({ width: 520, height: 860 })
    assert.ok(await library.locator('.vw-gallery-selection').evaluate(el => el.scrollWidth <= el.clientWidth + 1))
    assert.ok(await arrange.isEnabled())
    if (screenshotDir) await page.screenshot({ path: join(screenshotDir, 'selection-520.png') })
    await page.setViewportSize(viewport)
    await items.nth(12).click()
    await library.getByRole('alert').filter({ hasText: '最多选择 12 个组件' }).waitFor()
    assert.equal(await items.nth(12).isChecked(), false)
    await items.first().uncheck()
    await items.nth(12).check()
    assert.equal(await library.getByRole('checkbox', { checked: true }).count(), 12)
    await togglePicks.click()
    await togglePicks.click()
    assert.ok(await arrange.isDisabled())
    assert.equal(await library.getByRole('checkbox', { checked: true }).count(), 0)
    await togglePicks.click()
    const lineCard = page.locator('.vw-gallery-card[data-component-id="chart.line"]:not([data-component-variant])')
    await lineCard.getByRole('button', { name: '查看详情', exact: true }).click()
    const lineDetails = page.getByRole('dialog', { name: '折线图' })
    const controls = lineDetails.getByRole('group', { name: '启用时间范围缩放' })
    const linePreview = lineDetails.locator('[data-chart-engine] canvas')
    await linePreview.waitFor()
    await controls.getByRole('button', { name: '开启' }).click()
    await lineDetails.locator('[data-chart-range-zoom] canvas').waitFor()
    const seriesMode = lineDetails.getByRole('button', { name: '多系列', exact: true })
    await seriesMode.click()
    assert.equal(await seriesMode.getAttribute('aria-pressed'), 'true')
    await controls.getByRole('button', { name: '关闭' }).click()
    assert.equal(await lineDetails.locator('[data-chart-range-zoom]').count(), 0)
    await linePreview.waitFor()
    await lineDetails.getByRole('button', { name: '关闭详情', exact: true }).click()
    await page.locator('[data-chart-group="graph"]').click()
    await page.locator('[data-chart-facet="chord"]').click()
    const chordCard = page.locator('.vw-gallery-card[data-component-id="chart.chord"]')
    await chordCard.getByRole('heading', { name: '和弦图', exact: true }).waitFor()
    await chordCard.locator('[data-chart-engine] svg').waitFor()
    projectCards = [{ id: 'saved-project', name: '已保存样例', description: '画布验证' }]
    await page.getByRole('button', { name: '我的数图', exact: true }).click()
    const project = page.locator('[data-project-id="saved-project"]')
    await project.locator('[data-preview-state="ready"]').waitFor()
    await project.locator('.vw-gallery-preview-stage .zx-donut-row').first().waitFor()
    assert.match(await project.locator('.vw-gallery-preview-stage').textContent(), /实测渠道甲/u)
    const collection = page.locator('.vw-gallery-collection')
    await page.getByRole('button', { name: '瀑布流', exact: true }).click()
    await collection.and(page.locator('[data-layout="masonry"]')).waitFor()
    const grid = page.getByRole('button', { name: '整齐网格', exact: true })
    await grid.click()
    await collection.and(page.locator('[data-layout="grid"]')).waitFor()
    const resume = await project.getByRole('button', { name: '继续编辑', exact: true }).boundingBox()
    const thumbnail = await project.locator('.vw-gallery-live-preview').boundingBox()
    assert.ok(resume.y >= thumbnail.y + thumbnail.height - 1 && resume.width >= 150)
    assert.ok(Math.abs(resume.x + resume.width / 2 - thumbnail.x - thumbnail.width / 2) <= 1)
    await page.getByRole('button', { name: '瀑布流', exact: true }).click()
    await project.locator('header').getByRole('button', { name: '查看详情', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: '继续编辑', exact: true }).waitFor()
    await page.getByRole('button', { name: '关闭详情', exact: true }).click()
    // A session with an active template intentionally hides blank-canvas shortcuts.
    await startGalleryCreation(page, '空白画布')
    await page.locator('.vw-canvas-shell').waitFor()
    await reopen()
    customVisible = true
    await startGalleryCreation(page, '从模板创建')
    for (const category of ['经营分析', '智能人力', '自定义模板']) {
      assert.equal(await page.getByRole('button', { name: category, exact: true }).count(), 0)
    }
    await page.getByRole('button', { name: '我的模板', exact: true }).click()
    await page.getByRole('heading', { name: customTemplate.name, exact: true }).waitFor()
    assert.equal(await page.locator('.vw-gallery-card').count(), 1)
    const monthly = await readFile(new URL('../src/assets/templates/template-monthly.json', import.meta.url), 'utf8').then(JSON.parse)
    await page.getByRole('button', { name: '概览汇报', exact: true }).click()
    const template = page.locator('.vw-gallery-card').filter({ has: page.getByRole('heading', { name: monthly.name, exact: true }) })
    await template.locator('img').evaluate(img => img.decode())
    await template.locator('header').getByRole('button', { name: '查看详情', exact: true }).click()
    const templateDialog = page.getByRole('dialog')
    await templateDialog.getByRole('button', { name: '使用模板', exact: true }).waitFor()
    if (screenshotDir) await templateDialog.screenshot({ path: join(screenshotDir, 'template-detail.png') })
    await templateDialog.getByRole('button', { name: '区域明细' }).click()
    await templateDialog.getByText('收入与目标（万元）', { exact: true }).first().waitFor()
    await page.getByRole('button', { name: '关闭详情', exact: true }).click()
    const templateStart = template.getByRole('button', { name: '使用模板', exact: true })
    const templatePreview = await template.locator('.vw-gallery-image').boundingBox()
    const ctaBounds = await templateStart.boundingBox()
    assert.ok(ctaBounds.y >= templatePreview.y + templatePreview.height - 1)
    assert.ok(ctaBounds.width >= 150)
    assert.ok(Math.abs(ctaBounds.x + ctaBounds.width / 2 - templatePreview.x - templatePreview.width / 2) <= 1)
    await templateStart.click()
    const fromTemplateChat = page.getByRole('complementary', { name: '会话', exact: true })
    await fromTemplateChat.getByText(`模板 · ${monthly.name}`, { exact: true }).waitFor()
    await page.waitForFunction(name => document.querySelector('.vw-gallery-chat [data-composer-input]')?.textContent.includes(name), monthly.name)
    const templatePrompt = await fromTemplateChat.locator('[data-composer-input]').textContent()
    assert.match(templatePrompt, /样式草稿.*布局和组件.*进入画布后再绑定数据/u)
    assert.doesNotMatch(templatePrompt, /可用字段|确认.*数据范围|上传/u)
    assert.ok(hostActions.some(entry => entry.action === 'gallery-creation-context' && entry.body.templateId === monthly.id))
    draftEvidence('browser', draftCases.components, { templateId: monthly.id, templatePrompt, templatePages: monthly.pages.map(item => item.id) })
    await reopen()
    await startGalleryCreation(page)
    await fromTemplateChat.getByText(`模板 · ${monthly.name}`, { exact: true }).waitFor()
    assert.equal(contexts.get(firstSession.id).templateId, monthly.id)
    await fromTemplateChat.getByRole('button', { name: '关闭会话', exact: true }).click()
    customVisible = false
    await reopen()
    await page.locator('.vw-gallery-shell').waitFor()
    await page.getByRole('button', { name: '制作一个看板', exact: true }).click()
    await page.getByRole('button', { name: '直接进入布局编辑器', exact: true }).click()
    await page.locator('.zx-studio-layout').waitFor()
    await reopen()
    await startGalleryCreation(page)
    await entry.locator('[data-composer-input]').waitFor()
    const recorded = {
      sessionId: firstSession.id, artifactId: 'recorded-artifact', revisionId: 'first-revision', title: '未命名数图', gallerySession: true,
      doc: {
        id: 'recorded-artifact', name: '未命名数图', description: '', version: '1.0.0', updatedAt: '',
        theme: { mode: 'light', accent: '#4c8dff', density: 'compact' },
        pages: [{ id: 'page-1', name: '页面 1', layout: 'grid', filters: [], blocks: [{
          id: 'chart-1', componentId: 'chart.bar', title: '部门分析', x: 0, y: 0, w: 5, h: 5, props: {}, style: {},
          binding: { sourceId: 'pending-1', mapping: {}, transforms: [] },
        }] }, {
          id: 'page-2', name: '招聘漏斗', layout: 'grid', positioning: 'freeform', filters: [], blocks: [{
            id: 'funnel-1', componentId: 'chart.funnel', title: '招聘转化', x: 0, y: 0, w: 6, h: 7, props: {}, style: {},
            binding: { sourceId: 'pending-1', mapping: {}, transforms: [], pending: true },
          }, {
            id: 'metric-2', componentId: 'ui.metric-card', title: '从已投递到最终入职各阶段转化率与目标达成情况', x: 0, y: 0, w: 3, h: 3,
            props: {}, style: {}, binding: { sourceId: 'pending-1', mapping: {}, transforms: [], pending: true },
          }],
        }, {
          id: 'page-3', name: '密集说明', layout: 'grid', filters: [], blocks: [{
            id: 'note-1', componentId: 'ui.text-block', title: '保留长标题和说明内容', x: 0, y: 0, w: 3, h: 3,
            props: { text: '需完整呈现的已确认设计说明。\n'.repeat(220) + '说明结束' }, style: { fontSize: 32 },
            binding: { sourceId: 'pending-1', mapping: {}, transforms: [], pending: true },
          }, {
            id: 'unavailable-1', componentId: 'legacy.unavailable', title: '保留原组件和设计意图', x: 3, y: 0, w: 3, h: 3,
            props: {}, style: {}, binding: { sourceId: 'pending-1', mapping: {}, transforms: [], pending: true },
          }, {
            id: 'grouped-compare', componentId: 'chart.bar', title: draftCases.dense.input[0].split('「')[1].split('」')[0],
            x: 6, y: 0, w: 5, h: 5, props: { mode: 'grouped', orientation: 'vertical' }, style: {},
            binding: { sourceId: 'pending-1', mapping: {}, transforms: [], pending: true },
          }],
        }],
        dataSources: [{ id: 'pending-1', name: '待绑定数据', rows: [], kind: 'inline', classification: 'pending' }],
        interactions: [], dependencies: {},
      },
    }
    const latestDraft = {
      ...recorded, revisionId: 'second-revision', title: '各业务部门关键岗位招聘进度与候选人阶段流转情况',
      doc: { ...recorded.doc, pages: recorded.doc.pages.map(sheet => ({
        ...sheet, blocks: sheet.blocks.map(block => ({ ...block, title: '调整后的部门分析' })),
      })) },
    }
    recordedRevisions.set(recorded.revisionId, recorded)
    recordedRevisions.set(latestDraft.revisionId, latestDraft)
    failedPreviewLoads.add(latestDraft.revisionId)
    await startGalleryCreation(page)
    const creation = page.getByRole('complementary', { name: '会话', exact: true })
    const composer = creation.locator('[data-composer-input]')
    await composer.waitFor()
    const chatPane = creation.locator('.vw-gallery-draft-chat')
    const preview = creation.getByRole('complementary', { name: '草稿预览', exact: true })
    const expectDraftLayout = async (draftOpen) => {
      const measured = await page.waitForFunction(() => {
        const main = document.querySelector('.vw-gallery-main').getBoundingClientRect()
        const drawer = document.querySelector('.vw-gallery-chat').getBoundingClientRect()
        const chat = document.querySelector('.vw-gallery-draft-chat').getBoundingClientRect()
        const draft = document.querySelector('.vw-gallery-draft-preview')?.getBoundingClientRect()
        return Math.abs(main.right - drawer.right) <= 2 && { main: main.toJSON(), chat: chat.toJSON(), draft: draft?.toJSON() }
      }, undefined, { timeout: 5000 })
      const { main, chat, draft } = await measured.jsonValue()
      await measured.dispose()
      assert.equal(Boolean(draft), draftOpen)
      if (draftOpen) assert.ok(Math.abs(main.left - chat.left) <= 2, 'Review aligns the conversation to the left')
      else assert.ok(Math.abs(main.left + main.right - chat.left - chat.right) <= 2, 'Standalone conversation is centered')
      if (draftOpen) {
        assert.ok(draft.width > 0 && draft.left >= chat.right - 1, 'The draft is right of the native conversation')
        assert.ok(Math.abs(draft.right - main.right) <= 1 && Math.abs(draft.left - chat.right) <= 1,
          'The draft meets the right edge of the available workspace and the chat without gutters')
        assert.ok(Math.abs(draft.top - chat.top) <= 1 && Math.abs(draft.bottom - chat.bottom) <= 1,
          'Draft and native conversation remain on the same row')
      }
    }
    await expectDraftLayout(false)
    await composer.evaluate(node => { node.dataset.preservedComposer = 'true' })
    const deliver = (receipt, seq, historical = false) => page.evaluate(({ receipt, seq, historical }) => {
      window.dispatchEvent(new CustomEvent('native-workbench-result', {
        detail: { seq, time: historical ? 1 : Date.now(), meta: receipt },
      }))
    }, { receipt, seq, historical })
    await deliver(recorded, 1, true)
    await creation.getByRole('button', { name: '查看草稿', exact: true }).waitFor()
    assert.equal(await preview.count(), 0, 'Historical results wait for the user to open their preview')
    const draftTitle = page.getByRole('heading', { name: '数图草稿', exact: true })
    async function checkPageFits(selector) {
      await draftTitle.waitFor()
      await page.waitForFunction(selector => {
        const title = document.querySelector('.vw-gallery-draft-title')
        const frame = document.querySelector('.vw-gallery-draft-scroll')
        const paper = frame?.querySelector(selector)
        if (!title || !frame || !paper) return false
        const t = title.getBoundingClientRect()
        const p = paper.getBoundingClientRect()
        const f = frame.getBoundingClientRect()
        return t.top >= 0 && t.bottom <= f.top && t.width > 40 && p.width > 0 && p.height > 0
          && p.top >= f.top - 1 && p.left >= f.left - 1 && p.bottom <= f.bottom + 1 && p.right <= f.right + 1
      }, selector, { timeout: 5000 })
    }
    const long = { ...recorded, title: '项目安排与执行情况', revisionId: 'long-design',
      doc: { ...recorded.doc, pages: [{ ...recorded.doc.pages[0], blocks: [], draftContext: {
        design: { version: 1, width: 1080, height: 1920, scroll: true, goal: '项目安排', focus: '', checked: false, samples: [],
          areas: Array.from({ length: 4 }, (_, i) => ({ id: 'part-' + i, title: '工作区 ' + (i + 1), intent: '查看工作安排',
            suggestion: '', question: '', options: [], answer: '', deferred: false, columns: 12, weight: 14, blockIds: [] })) },
      } }] } }
    recordedRevisions.set(long.revisionId, long)
    await deliver(long, 2)
    const flow = preview.locator('[data-design-flow]')
    await flow.waitFor()
    const chooseZoom = async (surface, name) => {
      await surface.locator('summary[aria-label="草稿视图"]').click()
      await surface.getByRole('button', { name, exact: true }).click()
    }
    await page.waitForFunction(() => {
      const stage = document.querySelector('.vw-flow-window')
      return stage?.clientHeight && stage.scrollHeight > stage.clientHeight
    })
    await flow.getByRole('button', { name: '设计大纲', exact: true }).click()
    const track = flow.getByRole('list', { name: '设计进度', exact: true })
    assert.equal(await track.getByRole('listitem').count(), 7)
    assert.equal(await track.getByRole('button').count(), 0)
    assert.equal(await flow.locator('.vw-flow-areas > li').count(), 4)
    if (screenshotDir) await page.screenshot({ path: join(screenshotDir, 'draft-outline.png') })
    await flow.getByRole('button', { name: '预览', exact: true }).click()
    for (const [width, height, colorScheme] of [[1366, 720, 'light'], [1024, 620, 'dark'], [720, 560, 'light']]) {
      await page.setViewportSize({ width, height })
      await page.emulateMedia({ colorScheme })
      await chooseZoom(flow, '适应整页')
      await page.waitForTimeout(320)
      if (screenshotDir) await page.screenshot({ path: join(screenshotDir, 'tall-' + width + '.png') })
      await checkPageFits('.vw-flow-paper')
      assert.ok(await flow.evaluate(node => {
        const box = node.querySelector('.vw-flow-window')
        return [...node.querySelectorAll('.vw-flow-box > button')].every(button =>
          button.scrollHeight <= button.clientHeight + 1 && button.scrollWidth <= button.clientWidth + 1)
          && box.scrollWidth <= box.clientWidth + 1 && box.scrollHeight <= box.clientHeight + 1
          && node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1
      }))
    }
    await chooseZoom(flow, '适应宽度')
    await flow.locator('.vw-flow-window').evaluate(el => { el.scrollTop = el.scrollHeight })
    await chooseZoom(flow, '适应整页')
    await checkPageFits('.vw-flow-paper')
    await page.setViewportSize({ width: 1200, height: 860 })
    await deliver(latestDraft, 3)
    await preview.getByText('预览暂时不可用', { exact: true }).waitFor()
    assert.equal(await preview.getByRole('button', { name: '进入画布编辑', exact: true }).isEnabled(), false)
    await preview.getByRole('button', { name: '重试', exact: true }).click()
    await preview.locator('[data-preview-state=ready]').waitFor()
    assert.equal(await preview.getAttribute('data-draft-revision'), latestDraft.revisionId)
    assert.ok(await preview.locator('.vw-gallery-preview-stage').evaluate(node => node.inert))
    await preview.getByText('效果示意', { exact: true }).waitFor()
    await preview.locator('[data-chart-engine] svg path[fill]:not([fill="none"])').first().waitFor({ state: 'attached' })
    const view = preview.getByRole('toolbar', { name: '草稿视图' })
    const zoom = view.locator('summary[aria-label="草稿视图"] span').first()
    await chooseZoom(view, '适应整页')
    await checkPageFits('.vw-gallery-preview-viewport')
    const initialZoom = Number.parseInt(await zoom.textContent(), 10)
    await chooseZoom(view, '放大草稿')
    assert.ok(Number.parseInt(await zoom.textContent(), 10) > initialZoom)
    await chooseZoom(view, '适应整页')
    const fit = await preview.locator('.vw-gallery-preview-viewport').evaluate(node => {
      const bounds = node.getBoundingClientRect()
      const pane = node.closest('.vw-gallery-draft-scroll').getBoundingClientRect()
      return { right: bounds.right - pane.right, bottom: bounds.bottom - pane.bottom }
    })
    assert.ok(fit.right <= 1 && fit.bottom <= 1, JSON.stringify(fit))
    await chooseZoom(view, '恢复原始大小')
    assert.equal(await zoom.textContent(), '100%')
    await chooseZoom(view, '适应宽度')
    assert.equal(await preview.getAttribute('data-draft-revision'), latestDraft.revisionId)
    const renderedDraft = preview.locator('.vw-gallery-preview-stage > .zx-compact')
    const palette = async theme => {
      await page.emulateMedia({ colorScheme: theme })
      await page.locator(`.vw-gallery-shell[data-preview-theme="${theme}"]`).waitFor()
      return renderedDraft.evaluate(node => {
        const style = getComputedStyle(node)
        return { mode: style.colorScheme, background: style.backgroundColor, ink: style.color }
      })
    }
    const lightDraft = await palette('light')
    const darkDraft = await palette('dark')
    assert.equal(lightDraft.mode, 'light')
    assert.equal(darkDraft.mode, 'dark')
    assert.notEqual(lightDraft.background, darkDraft.background)
    assert.notEqual(lightDraft.ink, darkDraft.ink)
    assert.equal(await preview.getAttribute('data-draft-revision'), latestDraft.revisionId)
    assert.deepEqual(await palette('light'), lightDraft)
    assert.equal(await preview.getByText('待绑定数据', { exact: true }).count(), 0)
    await preview.getByRole('button', { name: '进入画布编辑', exact: true }).waitFor()
    await expectDraftLayout(true)
    if (screenshotDir) await page.screenshot({ path: join(screenshotDir, 'review.png') })
    await composer.fill('')
    const pickCard = async () => {
      const rect = await preview.locator('.zx-infinite-card').first().boundingBox()
      await page.mouse.click(rect.x + 24, rect.y + 16)
    }
    await pickCard()
    assert.match(await composer.textContent(), /只修改第1张/u)
    await composer.fill('保留我输入的内容')
    await pickCard()
    assert.equal(await composer.textContent(), '保留我输入的内容')
    await composer.fill('')
    await page.setViewportSize({ width: 1560, height: 860 })
    await expectDraftLayout(true)
    await page.getByRole('button', { name: '展开侧栏', exact: true }).click()
    await expectDraftLayout(true)
    assert.equal(await preview.getAttribute('data-draft-revision'), latestDraft.revisionId)
    await page.getByRole('button', { name: '收起侧栏', exact: true }).click()
    await page.setViewportSize({ width: 1200, height: 860 })
    assert.equal(await composer.getAttribute('data-preserved-composer'), 'true', 'Opening a preview keeps the native composer mounted')
    const businessTitle = preview.getByRole('heading', { name: latestDraft.title, exact: true })
    const fontSize = element => element.evaluate(node => parseFloat(getComputedStyle(node).fontSize))
    assert.ok(await fontSize(businessTitle) > await fontSize(draftTitle),
      'The business title has higher visual priority than the preview label')
    await page.setViewportSize({ width: 620, height: 860 })
    await expectDraftLayout(true)
    assert.ok(await businessTitle.evaluate(node => node.scrollWidth <= node.clientWidth + 1
      && node.offsetHeight > parseFloat(getComputedStyle(node).lineHeight)), 'A long business title wraps in narrow windows')
    await page.setViewportSize({ width: 1200, height: 860 })
    await preview.getByRole('button', { name: '收起草稿预览', exact: true }).click()
    await preview.waitFor({ state: 'hidden' })
    await expectDraftLayout(false)
    await creation.locator('.vw-result-card').first().getByRole('button', { name: '查看草稿', exact: true }).click()
    assert.equal(await preview.getAttribute('data-draft-revision'), recorded.revisionId)
    await page.waitForFunction(() => !document.querySelector('.vw-gallery-draft-chat [data-gallery-conversation] [inert]'))
    await composer.fill('微调已打开的历史页面')
    const sendsBefore = await page.evaluate(() => window.quickSubmissions.length)
    await preview.getByRole('combobox', { name: '预览页面', exact: true }).selectOption({ label: '招聘漏斗' })
    await page.evaluate(() => {
      const draft = document.querySelector('.vw-gallery-draft-chat [data-composer-input]')
      draft.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    })
    assert.equal(await page.evaluate(() => window.quickSubmissions.length), sendsBefore,
      'Enter cannot submit until the exact inspected historical page is acknowledged')
    assert.equal(await composer.textContent(), '微调已打开的历史页面')
    await page.waitForFunction(() => document.querySelector('.vw-gallery-draft-chat [data-gallery-conversation] [inert]'))
    const reviewed = preview.locator('[data-preview-review]:not([data-preview-review=checking])')
    await reviewed.waitFor()
    assert.match(await reviewed.getAttribute('data-preview-review'), /^(reflowed|fallback)$/u)
    assert.ok(await reviewed.locator('.zx-infinite-card').evaluateAll(cards => {
      const [chart, metric] = cards.map(card => card.getBoundingClientRect())
      return chart.bottom <= metric.top || chart.right <= metric.left
    }), 'The preview reflows its overlapping cards')
    const funnel = reviewed.locator('[data-chart-engine][aria-label="漏斗图"]')
    await funnel.getByText(/^投递(?:\s|$)/u).first().waitFor()
    assert.ok(await funnel.evaluate(chart => chart.scrollHeight <= chart.clientHeight + 2),
      'The read-only funnel displays its example without inner scrolling')
    assert.ok(hostActions.some(entry => entry.action === 'gallery-draft-target' && entry.body.artifactId === recorded.artifactId
      && entry.body.revisionId === recorded.revisionId && entry.body.pageId === 'page-2'))
    finishDraftTarget()
    await creation.getByRole('alert').getByRole('button', { name: '重试', exact: true }).click()
    await creation.getByRole('button', { name: '发送', exact: true }).click()
    assert.equal(await page.evaluate(() => window.quickSubmissions.at(-1)), '微调已打开的历史页面')
    await preview.getByRole('combobox', { name: '预览页面', exact: true }).selectOption({ label: '密集说明' })
    const outline = preview.getByRole('list', { name: '页面排版建议', exact: true })
    await outline.waitFor({ timeout: 8_000 })
    await outline.getByRole('heading', { name: '保留长标题和说明内容', exact: true }).waitFor()
    await outline.getByText('legacy.unavailable', { exact: true }).waitFor()
    await outline.getByText('分组柱状图', { exact: true }).waitFor()
    await preview.locator('[data-preview-review="outline"][data-preview-repair="2"]').waitFor({ timeout: 8000 })
    assert.equal(await preview.locator('[data-preview-review="outline"]').getAttribute('data-preview-repair'), '2',
      'When the compact chart and text render still overflows, the outline preserves the content and selected variants')
    assert.match(await outline.textContent(), /说明结束/u, 'The full original explanation remains readable')
    const outlineThemes = {}
    await page.setViewportSize({ width: 748, height: 860 })
    await expectDraftLayout(true)
    await preview.getByRole('heading', { name: '招聘漏斗', exact: true }).waitFor()
    assert.ok(await chatPane.locator('[data-composer-input]').isVisible())
    const draftScroll = preview.locator('.vw-gallery-draft-scroll')
    await page.waitForFunction(() => {
      const scroll = document.querySelector('.vw-gallery-draft-scroll')
      return scroll?.querySelector('.vw-gallery-draft-outline') && scroll.scrollHeight > scroll.clientHeight
    }, undefined, { timeout: 8000 })
    for (const theme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: theme })
      await page.waitForFunction(theme => document.querySelector('.vw-gallery-shell')?.dataset.previewTheme === theme, theme)
      const measured = await page.waitForFunction(() => {
        const node = document.querySelector('.vw-gallery-draft-outline')
        if (!node) return false
        const card = node.querySelector('li')
        if (!card?.querySelector('h4')) return false
        const canvas = document.createElement('canvas')
        canvas.style.colorScheme = getComputedStyle(card).colorScheme
        const pixels = canvas.getContext('2d', { willReadFrequently: true })
        const luminance = color => {
          pixels.clearRect(0, 0, 1, 1)
          pixels.fillStyle = color
          pixels.fillRect(0, 0, 1, 1)
          return [...pixels.getImageData(0, 0, 1, 1).data].slice(0, 3).reduce((total, channel, index) => {
            const value = channel / 255
            return total + [0.2126, 0.7152, 0.0722][index] * (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
          }, 0)
        }
        const ink = luminance(getComputedStyle(card.querySelector('h4')).color)
        const paper = luminance(getComputedStyle(card).backgroundColor)
        const horizontalOverflow = node.scrollWidth > node.clientWidth + 1
        const textContrast = (Math.max(ink, paper) + 0.05) / (Math.min(ink, paper) + 0.05)
        return !horizontalOverflow && textContrast >= 4.5 && { horizontalOverflow, textContrast }
      }, undefined, { timeout: 6000 })
      const outcome = await measured.jsonValue()
      await measured.dispose()
      assert.equal(outcome.horizontalOverflow, false)
      assert.ok(outcome.textContrast >= 4.5, `The outline is readable in ${theme} mode`)
      outlineThemes[theme] = outcome
    }
    draftEvidence('browser', draftCases.dense, { viewport: [748, 860], attemptedRepairs: 2, fallback: 'semantic outline',
      selectedVariant: '分组柱状图', fullExplanation: true, themes: outlineThemes })
    await page.emulateMedia({ colorScheme: 'light' })
    await preview.getByRole('combobox', { name: '预览页面', exact: true }).selectOption({ label: '招聘漏斗' })
    await page.setViewportSize({ width: 748, height: 860 })
    await preview.getByRole('button', { name: '进入画布编辑', exact: true }).waitFor()
    assert.ok(await draftScroll.evaluate(node => node.scrollWidth <= node.clientWidth + 1), 'The funnel preview fits the narrower draft pane without horizontal scrolling')
    if (screenshotDir) await preview.screenshot({ path: join(screenshotDir, 'gallery-draft-review.png'), scale: 'css' })
    await page.setViewportSize({ width: 1200, height: 860 })
    await palette('dark')
    await preview.getByRole('button', { name: '进入画布编辑', exact: true }).click()
    await page.getByTitle('first-revision', { exact: true }).filter({ hasText: '会话成果版本' }).waitFor()
    await page.locator('.vw-gallery-shell').waitFor({ state: 'hidden' })
    await page.locator('.vw-workspace-canvas').getByRole('region', { name: '招聘转化', exact: true })
      .getByText('效果示意', { exact: true }).waitFor()
    assert.equal(await page.locator('.vw-workspace-canvas > .zx-compact').evaluate(node => getComputedStyle(node).colorScheme), 'light',
      'Entering the canvas carries the saved work theme')
    await page.emulateMedia({ colorScheme: 'light' })
    draftEvidence('browser', draftCases.illustration, { preview: 'sample stage 投递', canvas: '效果示意' })
    draftEvidence('browser', draftCases.recover, { previewLoadFailure: true, previewRetrySucceeded: true,
      targetWriteFailure: true, unsentMessageRetained: true, targetRetrySucceeded: true, unknownComponentId: 'legacy.unavailable' })
    await page.waitForFunction(() => document.querySelector('.vw-chat-overlay')?.textContent.includes('作用范围 · 当前页'))
    assert.ok(hostActions.some(entry => entry.action === 'gallery-canvas-context' && entry.body.artifactId === recorded.artifactId
      && entry.body.revisionId === recorded.revisionId && entry.body.pageId === 'page-2'))
    draftEvidence('browser', draftCases.history, { historicalRevision: recorded.revisionId, pageId: 'page-2',
      sessionId: recorded.sessionId, pendingEnterBlocked: true, failedTargetRetried: true })
    await page.getByRole('button', { name: '页面 1', exact: true }).click()
    const editor = page.locator('.vw-chat-overlay').getByRole('textbox', { name: '消息内容' })
    await editor.fill('调整第一张图')
    await page.locator('.vw-all-components').click()
    await page.getByRole('region', {name:'组件库', exact:true}).waitFor()
    assert.equal(await editor.isVisible(), true)
    await page.getByRole('button',{name:'收起组件库',exact:true}).click()
    await editor.waitFor()
    assert.equal(await editor.textContent(), '调整第一张图')
    const card = page.locator('.vw-workspace-canvas').getByRole('region', { name: '部门分析', exact: true })
    await card.getByText('待绑定数据', { exact: true }).waitFor()
    await card.getByText('部门分析', { exact: true }).click()
    await page.waitForFunction(() => document.querySelector('.vw-chat-overlay')?.textContent.includes('已选 1 张卡片'))
    await editor.waitFor()
    assert.equal(await editor.textContent(), '调整第一张图', 'Selecting a card preserves the native unsent canvas message')
    assert.ok(hostActions.some(entry => entry.action === 'gallery-canvas-context' && entry.body.artifactId === recorded.artifactId
      && entry.body.revisionId === recorded.revisionId && entry.body.selectedBlockIds?.includes('chart-1')))
    const revisedDoc = { ...recorded.doc, pages: recorded.doc.pages.map(sheet => ({ ...sheet, positioning: 'freeform',
      blocks: sheet.blocks.map(block => ({ ...block, width: 730, title: '组织结构' })) })) }
    await page.evaluate(revised => window.publishWorkbenchOpen(revised), {
      ...recorded, baseRevisionId: recorded.revisionId, revisionId: 'proposed-revision', pageId: 'page-1', doc: revisedDoc,
    })
    await page.getByRole('button', { name: '应用到画布', exact: true }).click()
    await page.locator('.vw-workspace-canvas').getByRole('region', { name: '组织结构', exact: true }).waitFor()
    await page.getByRole('button', { name: '撤销上次生成', exact: true }).click()
    await card.waitFor()
    delayGalleryStage = true
    let finishRestore
    const restoreReceipt = new Promise(resolve => { finishRestore = resolve })
    let restoreStarted
    const startedRestore = new Promise(resolve => { restoreStarted = resolve })
    restoreDraftState = { started: restoreStarted, receipt: restoreReceipt }
    await page.getByRole('button', { name: '返回作品', exact: true }).click()
    await startGalleryCreation(page)
    await composer.waitFor()
    const sendsBeforeStageClear = await page.evaluate(() => window.quickSubmissions.length)
    await composer.evaluate(draft => draft.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })))
    assert.equal(await page.evaluate(() => window.quickSubmissions.length), sendsBeforeStageClear,
      'The gallery composer waits until the old canvas scope clears')
    const stageCleared = page.waitForResponse(response => response.url().endsWith('/gallery-canvas-context'))
    finishGalleryStage()
    await startedRestore
    await stageCleared
    await composer.evaluate(draft => draft.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })))
    assert.equal(await page.evaluate(() => window.quickSubmissions.length), sendsBeforeStageClear,
      'A restored session waits for the host to identify its latest draft')
    finishRestore({ ...recorded, pageId: 'page-2' })
    await preview.locator('[data-preview-state="ready"]').waitFor()
    await creation.getByRole('button', { name: '发送', exact: true }).click()
    assert.equal(await page.evaluate(() => window.quickSubmissions.at(-1)), '调整第一张图')

    const oldKey = 'zx-visual-workbench:gallery-binding'
    const migratedName = '旧版预览数图验收'
    const mockId = 'obsolete-browser-only-id'
    const countOpens = () => hostActions.filter(entry => entry.action === 'gallery-workspace-open').length
    const opensBeforeUpgrade = countOpens()
    workspace = undefined
    activeSessionId = undefined
    sessions.length = 0
    await page.evaluate(({ key, name, id }) => localStorage.setItem(key, JSON.stringify({
      workspaceName: '数图工作区', sessionName: name, sessionId: id,
    })), { key: oldKey, name: migratedName, id: mockId })
    await reopen()
    await startGalleryCreation(page)
    const history = page.getByRole('region', { name: '历史会话', exact: true })
    await history.getByRole('button', { name: '历史会话', exact: true }).waitFor()
    await page.waitForFunction(key => localStorage.getItem(key) === null, oldKey)
    const upgraded = await galleryState(page)
    assert.deepEqual(upgraded.sessions.map(session => session.name), [migratedName])
    assert.notEqual(upgraded.sessions[0].id, mockId, 'The legacy preview name attaches to a real host-issued session ID')
    await reopen()
    await startGalleryCreation(page)
    assert.equal(countOpens(), opensBeforeUpgrade + 1, 'Reload does not migrate the preview binding again')

    sessions.push(...Array.from({ length: 24 }, (_, index) => ({ id: `older-${index}`, name: `历史会话 ${index + 1}` })))
    await sync()
    assert.equal(await history.getByRole('button', { name: '历史会话', exact: true }).getAttribute('aria-expanded'), 'true')
    await history.getByRole('button', { name: '历史会话 24', exact: true }).waitFor()
    sessions[1].name = '在外部工作区重命名'
    sessions[2].archived = true
    sessions.splice(3, 1)
    await sync()
    await history.getByRole('button', { name: '在外部工作区重命名', exact: true }).waitFor()
    assert.equal(await history.getByRole('button', { name: '历史会话 2', exact: true }).count(), 0)
    assert.equal(await history.getByRole('button', { name: '历史会话 3', exact: true }).count(), 0)
    const sidebar = page.locator('.vw-gallery-sidebar')
    const navigation = sidebar.getByRole('navigation', { name: '数图分类', exact: true })
    const list = history.locator('.vw-gallery-history-list')
    const newChat = history.getByRole('button', { name: '历史会话', exact: true })
    await navigation.getByRole('button', { name: '组件库', exact: true }).click()
    for (const [width, height, colorScheme] of [[1200, 590, 'light'], [800, 460, 'dark']]) {
      await page.setViewportSize({ width, height })
      await page.emulateMedia({ colorScheme })
      const before = await newChat.boundingBox()
      assert.ok(before.y + before.height <= height, 'New chat starts within the window')
      for (const scrollport of [navigation, list]) {
        assert.ok(await scrollport.evaluate(element => element.scrollHeight > element.clientHeight), 'Each area scrolls when it overflows')
        await scrollport.evaluate(element => { element.scrollTop = 0 })
      }
      if (screenshotDir) await sidebar.screenshot({ path: join(screenshotDir, `gallery-sidebar-${colorScheme}.png`), scale: 'css' })
      await navigation.hover()
      await page.mouse.wheel(0, 1500)
      if (await navigation.evaluate(element => element.scrollHeight > element.clientHeight)) {
        await page.waitForFunction(element => element.scrollTop > 0, await navigation.elementHandle())
      }
      assert.equal(await list.evaluate(element => element.scrollTop), 0, 'Browsing categories leaves recent chats in place')
      const navigationOffset = await navigation.evaluate(element => element.scrollTop)
      await list.hover()
      await page.mouse.wheel(0, 1500)
      await page.waitForFunction(element => element.scrollTop + element.clientHeight >= element.scrollHeight - 1, await list.elementHandle())
      assert.equal(await navigation.evaluate(element => element.scrollTop), navigationOffset, 'Browsing recent chats leaves categories in place')
      assert.deepEqual(await newChat.boundingBox(), before, 'New chat stays fixed while either area scrolls')
    }
    await history.getByRole('button', { name: '历史会话 24', exact: true }).click()
    await history.locator('[data-gallery-session-id="older-23"][aria-pressed="true"]').waitFor()
    assert.equal(activeSessionId, 'older-23')
    const longTitle = '员工各部门季度出差统计及现场审批情况复核明细汇总'
    sessions.push(
      { id: 'same-name-a', name: longTitle },
      { id: 'same-name-b', name: longTitle },
      { id: 'same-name-c', name: longTitle },
    )
    await sync()
    const sameName = history.locator('[data-gallery-session-id^="same-name-"]')
    await sameName.first().waitFor({ timeout: 5000 })
    const names = await sameName.evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label')))
    assert.equal(names.length, 3)
    assert.ok(names.includes(longTitle))
    assert.ok(names.some(name => name.endsWith(' (2)')))
    assert.ok(names.some(name => name.endsWith(' (3)')))
    await sameName.locator('.vw-gallery-chat-suffix').getByText('(2)', { exact: true }).waitFor()
    await history.locator('[data-gallery-session-id="same-name-b"]').click()
    await history.locator('[data-gallery-session-id="same-name-b"][aria-pressed="true"]').waitFor()
    assert.equal(activeSessionId, 'same-name-b')
    await page.getByRole('button', { name: '更多图型', exact: true }).click()
    await page.locator('[data-chart-group="matrix"]').click()
    await page.locator('[data-component-id="chart.matrix"]').getByRole('button', { name: '查看详情' }).click()
    const matrixDetail = page.getByRole('dialog', { name: '行列矩阵' })
    await matrixDetail.getByRole('button', { name: '添加到画布' }).click()
    await page.locator('.vw-workspace-canvas .zx-compact [data-chart-engine="echarts"] svg').first().waitFor()
    assert.equal(await page.locator('.vw-gallery-shell').count(), 0)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
