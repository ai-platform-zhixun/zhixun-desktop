import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { galleryState, startGalleryCreation, verifyGallery } from './gallery-acceptance.mjs'

const plugin = resolve(import.meta.dirname, '..')
const modules = resolve(plugin, '../../node_modules/.pnpm')
const require = createRequire(import.meta.url)
const executablePath = process.env.ZX_EDITOR_CHROMIUM
const screenshotDir = process.env.ZX_EDITOR_CAPTURE_DIR

test('the default workbench gallery manages native chats, drafts and responsive works', {
  skip: executablePath ? false : 'Set ZX_EDITOR_CHROMIUM to an installed Chromium executable',
}, async () => {
  const { buildSync } = require(join(modules, 'esbuild@0.28.2/node_modules/esbuild'))
  const { chromium } = require(join(modules, 'playwright@1.61.1/node_modules/playwright'))
  const script = buildSync({
    stdin: {
      contents: `
        import { createContext, createElement, useContext, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
        import { createRoot } from 'react-dom/client'
        import { apply } from './src/client'
        import { publishWorkbenchOpen } from './src/client/sessionNavigation'
        const media = matchMedia('(prefers-color-scheme: dark)')
        const applyTheme = event => document.body.toggleAttribute('data-ds-dark-theme', event.matches)
        media.addEventListener('change', applyTheme)
        applyTheme(media)
        const nativeDrafts = new Map()
        const nativeSession = createContext(undefined)
        function draftFor(sessionId) {
          let state = nativeDrafts.get(sessionId)
          if (state) return state
          let snapshot = ''
          const listeners = new Set()
          state = {
            get: () => snapshot,
            subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener) },
            change: next => { snapshot = next; for (const listener of listeners) listener() },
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
          const editor = useRef(null)
          useLayoutEffect(() => {
            if (editor.current && editor.current.textContent !== snapshot) editor.current.textContent = snapshot
          }, [snapshot])
          return <section data-conversation-session={sessionId}>
            <div ref={editor} data-composer-input role="textbox" contentEditable aria-label="消息内容"
              style={{ minHeight: '35px', border: '1px solid currentColor', whiteSpace: 'pre-wrap' }}
              onInput={event => draft.change(event.currentTarget.textContent ?? '')} />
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
              return () => {}
            },
          },
          sessions: {
            retain: sessionId => ({ sessionId, ready: Promise.resolve(), release() {} }),
          },
          layout: { selectPanel() {} }, effect: setup => setup(),
          get: key => key === 'uiWorkspace' ? navigation : undefined,
        })
        window.publishWorkbenchOpen = publishWorkbenchOpen
        createRoot(document.getElementById('app')).render(createElement(Panel, { SessionProvider, useWorkspaceHistory, renderSlot: () => <NativeComposer /> }))
      `,
      loader: 'tsx', resolveDir: plugin,
    },
    bundle: true, jsx: 'automatic', write: false,
    nodePaths: [join(modules, 'react@18.3.1/node_modules'), join(modules, 'react-dom@18.3.1_react@18.3.1/node_modules')],
    define: { 'process.env.NODE_ENV': '"production"' },
  }).outputFiles[0].text
  const browser = await chromium.launch({ executablePath, ignoreDefaultArgs: ['--hide-scrollbars'] })
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 860 } })
    const errors = []
    const requests = []
    const sessions = []
    const customTemplate = JSON.parse(await readFile(new URL('../src/assets/templates/template-composition-analysis.json', import.meta.url), 'utf8'))
    customTemplate.id = 'custom-11111111-2222-4333-8444-555555555555'
    customTemplate.name = '销售渠道自定义模板'
    let projectCards = []
    let customVisible = false
    const templateIds = ['template-organization-personnel-structure', 'template-rd-project', 'template-composition-analysis', 'template-employee-personal-profile']
    const hostActions = []
    const nativeConnections = []
    let workspace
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
      if (url.hostname === '127.0.0.1' && url.pathname === '/api/zx-visual-workbench/projects-list') return route.fulfill({ json: { ok: true, projects: projectCards } })
      if (url.hostname === '127.0.0.1' && url.pathname === '/api/zx-visual-workbench/templates-list') return route.fulfill({ json: { ok: true, templates: [
        ...templateIds.map(id => ({ id, name: id })),
        ...(customVisible ? [{ id: customTemplate.id, name: customTemplate.name, kind: 'group' }] : []),
      ] } })
      if (url.hostname === '127.0.0.1' && url.pathname === '/api/zx-visual-workbench/template-preview') {
        assert.equal(route.request().postDataJSON().id, customTemplate.id)
        return route.fulfill({ json: { ok: true, doc: customTemplate } })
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
        if (action === 'gallery-canvas-context') return route.fulfill({ json: { ok: true } })
        if (action === 'gallery-workbenches-list') return route.fulfill({ json: { ok: true, artifacts: [] } })
        if (action === 'gallery-creation-context') {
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
    const reopen = async () => { await page.reload(); await mount() }
    const { firstSession } = await verifyGallery(page, {
      reopen,
      switchTheme: colorScheme => page.emulateMedia({ colorScheme }),
      ...(screenshotDir ? { capture: (name, element) => element.screenshot({ path: join(screenshotDir, `gallery-${name}.png`), scale: 'css' }) } : {}),
    })
    assert.deepEqual(requests.filter(url => !url.endsWith('/favicon.ico')), [], 'The gallery uses only its local native host routes')
    assert.deepEqual(hostActions.filter(entry => entry.action === 'gallery-workspace-open'), [
      { action: 'gallery-workspace-open', body: {} },
    ])
    assert.deepEqual(nativeConnections, Array(4).fill(workspace.id))
    assert.equal(activeSessionId, firstSession.id)
    await page.getByRole('button', { name: '关闭会话', exact: true }).click()
    await page.getByRole('button', { name: '组件库', exact: true }).click()
    await page.getByRole('button', { name: '指标卡', exact: true }).click()
    const metricCards = page.locator('.vw-gallery-component-grid .vw-gallery-card')
    await metricCards.filter({ has: page.getByRole('heading', { name: '仪表盘', exact: true }) }).waitFor()
    const heights = await metricCards.evaluateAll(cards => cards.map(card => card.getBoundingClientRect().height))
    assert.ok(heights.length >= 4 && Math.max(...heights) - Math.min(...heights) < 1, 'Gauge and metric cards have equal heights')
    projectCards = [{ id: 'saved-project', name: '已保存样例', description: '画布验证' }]
    await page.getByRole('button', { name: '我的数图', exact: true }).click()
    const project = page.locator('[data-project-id="saved-project"]')
    await project.locator('[data-preview-state="ready"]').waitFor()
    await project.locator('.vw-gallery-preview-stage .zx-donut-row').first().waitFor()
    assert.match(await project.locator('.vw-gallery-preview-stage').textContent(), /实测渠道甲/u)
    await project.locator('header').getByRole('button', { name: '查看详情', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: '继续编辑', exact: true }).waitFor()
    await page.getByRole('button', { name: '关闭详情', exact: true }).click()
    customVisible = true
    await startGalleryCreation(page, '从模板创建')
    await page.getByRole('button', { name: '自定义模板', exact: true }).click()
    const template = page.locator('.vw-gallery-card').filter({ has: page.getByRole('heading', { name: customTemplate.name, exact: true }) })
    await template.locator('[data-preview-state="ready"]').waitFor()
    await template.locator('svg.vw-gallery-layout-preview').waitFor()
    await template.locator('header').getByRole('button', { name: '查看详情', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: '使用模板', exact: true }).waitFor()
    await page.getByRole('button', { name: '关闭详情', exact: true }).click()
    customVisible = false
    await startGalleryCreation(page, '空白画布')
    await page.locator('.vw-canvas-shell').waitFor()
    await reopen()
    await page.locator('.vw-gallery-shell').waitFor()
    const recorded = {
      sessionId: firstSession.id, artifactId: 'recorded-artifact', revisionId: 'first-revision', title: '历史数图成果', gallerySession: true,
      doc: {
        id: 'recorded-artifact', name: '历史数图成果', description: '', version: '1.0.0', updatedAt: '',
        theme: { mode: 'light', accent: '#4c8dff', density: 'compact' },
        pages: [{ id: 'page-1', name: '页面 1', layout: 'grid', filters: [], blocks: [{
          id: 'chart-1', componentId: 'chart.bar', title: '部门分析', x: 0, y: 0, w: 5, h: 5, props: {}, style: {},
          binding: { sourceId: 'pending-1', mapping: {}, transforms: [] },
        }] }],
        dataSources: [{ id: 'pending-1', name: '待绑定数据', rows: [], kind: 'inline', classification: 'pending' }],
        interactions: [], dependencies: {},
      },
    }
    await page.evaluate(recorded => window.publishWorkbenchOpen(recorded), recorded)
    await page.getByText('会话成果版本 first-revision', { exact: true }).waitFor()
    await page.locator('.vw-gallery-shell').waitFor({ state: 'hidden' })
    const editor = page.locator('.vw-chat-overlay').getByRole('textbox', { name: '消息内容' })
    await editor.fill('调整第一张图')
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
    const history = page.getByRole('region', { name: '历史会话', exact: true })
    await history.getByRole('button', { name: '历史会话', exact: true }).waitFor()
    await page.waitForFunction(key => localStorage.getItem(key) === null, oldKey)
    const upgraded = await galleryState(page)
    assert.deepEqual(upgraded.sessions.map(session => session.name), [migratedName])
    assert.notEqual(upgraded.sessions[0].id, mockId, 'The legacy preview name attaches to a real host-issued session ID')
    await reopen()
    await page.waitForSelector('.vw-gallery-create:enabled')
    assert.equal(countOpens(), opensBeforeUpgrade + 1, 'Reload does not migrate the preview binding again')

    sessions.push(...Array.from({ length: 24 }, (_, index) => ({ id: `older-${index}`, name: `历史会话 ${index + 1}` })))
    await sync()
    await history.getByRole('button', { name: '历史会话', exact: true }).click()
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
      await page.waitForFunction(element => element.scrollTop > 0, await navigation.elementHandle())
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
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
