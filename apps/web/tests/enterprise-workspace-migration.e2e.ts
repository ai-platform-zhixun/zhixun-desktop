import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { SessionId } from '@deepseek-ai/dsh-session/types'
import { chromium } from 'playwright'
import { it, expect, onTestFinished } from 'vitest'
import { launchWebScaffold } from './scaffold.ts'

it.each(['deepseek-harness', 'DCE SUPER HARNESS'])('opens a new Session without spaces after using %s', async (legacyParent) => {
  const fixture = await mkdtemp(join(tmpdir(), 'zhixun-workspace-migration-'))
  onTestFinished(() => rm(fixture, { recursive: true, force: true }))
  const overlay = join(fixture, 'overlay.yml')
  await writeFile(overlay, JSON.stringify([{
    id: 'workspace-controller',
    config: {
      defaultWorkspaceParentName: 'DCE-SUPER-HARNESS',
      legacyDefaultWorkspaceParentNames: ['deepseek-harness', 'DCE SUPER HARNESS'],
    },
  }]))
  const scaffold = await launchWebScaffold({ firstUse: true, extraOverlayPath: overlay })
  onTestFinished(() => scaffold.close())
  const documents = join(scaffold.workspaceCwd, 'Documents')
  const legacyPath = join(documents, legacyParent, 'default-workspace')
  const brandedPath = join(documents, 'DCE-SUPER-HARNESS', 'default-workspace')
  const legacy = await scaffold.ctx.workspaceRegistry.initializeDefault(async () => legacyPath)
  expect(legacy).toBeDefined()
  async function host(method: string, args: object) {
    const response = await scaffold.hostFetch('/api/' + method, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'client-request', rpcId: crypto.randomUUID(), method, payload: { args } }),
    })
    const { result } = await response.json()
    expect(result.ok, JSON.stringify(result.error)).toBe(true)
    return result.value
  }
  const { sessionId: legacyId } = await host('session/create', { request: { workspaceId: legacy!.id } })
  const executablePath = process.env.DSH_PLAYWRIGHT_EXECUTABLE_PATH
  const browser = await chromium.launch(executablePath === undefined ? {} : { executablePath })
  onTestFinished(() => browser.close())
  const page = await browser.newPage()
  const origin = new URL(scaffold.authenticatedUrl).origin
  await page.addInitScript(id => localStorage.setItem('dsh.sessions.current', JSON.stringify({ sessionId: id })), legacyId)
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin !== origin) { await route.abort(); return }
    if (url.pathname !== '/' || url.search || !route.request().isNavigationRequest()) { await route.continue(); return }
    const response = await route.fetch()
    const body = (await response.text()).replace('<head>', '<head><meta name="dsh-desktop-product" content="DCE SUPER HARNESS">')
    await route.fulfill({ response, body })
  })
  expect((await page.request.get(scaffold.authenticatedUrl)).ok()).toBe(true)
  const created = page.waitForResponse('**/api/session/create')
  await page.goto(origin + '/')
  const { result } = await (await created).json()
  expect(result.ok, JSON.stringify(result.error)).toBe(true)
  const currentId = SessionId(result.value.sessionId)
  expect(currentId).not.toBe(legacyId)
  expect(scaffold.ctx.sessions.get(currentId)?.header.cwd).toBe(brandedPath)
  expect(scaffold.ctx.workspaceRegistry.get(legacy!.id)?.sessionIds).toContain(legacyId)
  expect(scaffold.ctx.sessions.get(SessionId(legacyId))?.header.cwd).toBe(legacyPath)
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('dsh.sessions.current')!).sessionId)).toBe(currentId)
})
