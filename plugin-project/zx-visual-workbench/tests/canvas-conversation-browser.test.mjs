import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { echartsGLResolver } from '../scripts/echarts-gl-resolver.mjs'

const root = resolve(import.meta.dirname, '..')
const modules = resolve(root, '../../node_modules/.pnpm')
const require = createRequire(import.meta.url)
const executablePath = process.env.ZX_EDITOR_CHROMIUM

test('native gallery and project chat retain unsent input and accept replies only for the active copy', {
  skip: executablePath ? false : 'Set ZX_EDITOR_CHROMIUM to an installed Chromium executable',
  timeout: 90000,
}, async () => {
  const { build } = require(join(modules, 'esbuild@0.28.2/node_modules/esbuild'))
  const { chromium } = require(join(modules, 'playwright@1.61.1/node_modules/playwright'))
  const script = (await build({
    plugins: [echartsGLResolver],
    stdin: {
      contents: `
        import { useMemo, useState } from 'react'
        import { createRoot } from 'react-dom/client'
        import { GalleryConversation } from './src/client/GalleryConversation'
        import { ProjectConversation } from './src/client/ProjectConversation'
        const sessions = { retain(sessionId) { return { sessionId, ready: Promise.resolve(), release() {} } } }
        const native = {
          sessions, SessionProvider: ({children}) => children,
          renderSlot: () => <textarea aria-label="消息" />, lang: 'zh',
        }
        const sessionId = 'test'
        window.pending = []
        window.received = []
        window.released = false
        window.fetch = async (url, options) => {
          const input = JSON.parse(options.body)
          if (url.endsWith('project-conversation-open')) return Response.json({ ok: true, binding: { sessionId, projectId: 'work' } })
          if (url.endsWith('canvas-result')) {
            return new Promise(resolve => window.pending.push({ token: input.token, finish: (revision, requestId) =>
              resolve(Response.json({ ok: true, result: { revision, requestId, docId: 'work', pageId: 'page' } })) }))
          }
          if (url.endsWith('canvas-release')) { window.released = true; return Response.json({ ok: true }) }
          window.lastContext = input
          return Response.json({ ok: true, token: 'revision-' + input.snapshot.revision })
        }
        function Chat() {
          const [revision, setRevision] = useState(1)
          const [selectedBlockIds, onSelect] = useState(['main'])
          const doc = useMemo(() => ({ id: 'work', name: '数图', dataSources: [], pages: [{ id: 'page', name: '页面',
            blocks: [{ id: 'main', title: '每批气泡率与产量对比', componentId: 'chart.bar', height: 300 + revision }] }] }), [revision])
          const canvas = { revision, onResult: result => window.received.push(result.requestId), onSelect }
          const common = { pageId: 'page', doc, selectedBlockIds, canvas }
          window.adjust = () => setRevision(value => value + 1)
          return location.hash === '#project'
            ? <ProjectConversation {...native} project={{ ...common, id: doc.id, name: doc.name }} onBound={() => {}} />
            : <GalleryConversation {...native} sessionId={sessionId} canvas={{ ...common, artifactId: 'work', revisionId: 'saved', dirty: true }} />
        }
        const root = createRoot(document.querySelector('main'))
        root.render(<Chat />)
        window.closeEditor = () => root.unmount()
      `,
      loader: 'tsx', resolveDir: root,
    },
    bundle: true, jsx: 'automatic', write: false,
    nodePaths: [join(modules, 'react@18.3.1/node_modules'), join(modules, 'react-dom@18.3.1_react@18.3.1/node_modules')],
    define: { 'process.env.NODE_ENV': '"production"' },
  })).outputFiles[0].text
  const browser = await chromium.launch({ executablePath })
  try {
    for (const [mode, width, colorScheme] of [['gallery', 1024, 'light'], ['project', 1366, 'dark']]) {
      const page = await browser.newPage({ viewport: { width, height: 768 }, colorScheme })
      page.setDefaultTimeout(12000)
      await page.route('http://127.0.0.1/chat', route => route.fulfill({
        contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><meta name="color-scheme" content="light dark"><main style="width:260px"></main>',
      }))
      await page.goto('http://127.0.0.1/chat#' + mode)
      await page.addScriptTag({ content: script })
      await page.waitForFunction(() => window.pending.length)
      const input = page.getByRole('textbox')
      await input.fill('横过来')
      await page.getByRole('button', { name: '清除' }).click()
      await page.waitForFunction(() => !(window.lastContext.context ?? window.lastContext).selectedBlockIds.length)
      assert.equal(await input.inputValue(), '横过来')
      await page.evaluate(() => window.adjust())
      await page.waitForFunction(() => window.pending.at(-1)?.token === 'revision-2')
      assert.equal(await page.evaluate(() => window.lastContext.snapshot.doc.pages[0].blocks[0].height), 302)
      await page.evaluate(() => {
        window.pending[0].finish(1, 'stale')
        window.pending.at(-1).finish(2, 'current')
      })
      await page.waitForFunction(() => window.received.length)
      assert.deepEqual(await page.evaluate(() => window.received), ['current'])
      assert.equal(await input.inputValue(), '横过来')
      await page.evaluate(() => window.closeEditor())
      await page.waitForFunction(() => window.released)
      await page.close()
    }
  } finally {
    await browser.close()
  }
})
