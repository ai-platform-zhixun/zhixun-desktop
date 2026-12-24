import type { Context } from '@deepseek-ai/cordis'
import type { ToolRegistry, ToolRunContext } from '@deepseek-ai/dsh-tools'
import { afterEach, expect, it, vi } from 'vitest'
import { registerMiMoMedia } from '../src/mimo-media.ts'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

function fixture(fileName = 'meeting.wav', declaredSize = 3) {
  const file = { attachmentId: 'fixture', name: fileName, bytes: declaredSize }
  const readFileStream = vi.fn(async function* () { yield new Uint8Array([1, 2, 3]) })
  const include = vi.fn<(source: Pick<ToolRegistry, 'get' | 'getAll'>) => void>()
  const on = vi.fn()
  const mediaContext = { tools: { include }, attachments: { readFileStream }, on,
    agents: { list: () => [] }, effect: (setup: () => unknown) => setup() }
  const ctx = { inject: (_keys: string[], setup: (value: typeof mediaContext) => void) => setup(mediaContext) }
  registerMiMoMedia(ctx as unknown as Context)
  const registry = include.mock.calls[0]![0]
  const tool = registry.get('analyze_mimo_media')!
  const signal = new AbortController().signal
  const current = vi.fn(() => ({ provider: 'mimo-token-plan', model: 'mimo-v2.6-flash' }))
  const agent = {
    model: { current },
    session: {
      snapshotEvents: () => [
        { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'file', attachment: file }] } },
      ],
    },
  }
  const execution = { agent, signal } as unknown as ToolRunContext
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(Response.json({ choices: [{ message: { content: 'fixture analysis' } }] }))
  vi.stubGlobal('fetch', fetch)
  vi.stubEnv('MIMO_API_KEY', 'test-key')
  return { tool, on, registry, current, execution, fetch, readFileStream }
}

it.each([
  ['meeting.wav', { type: 'input_audio', input_audio: { data: 'data:audio/wav;base64,AQID' } }],
  ['demo.mp4', { type: 'video_url', video_url: { url: 'data:video/mp4;base64,AQID' }, fps: 2, media_resolution: 'default' }],
])('passes the exact uploaded %s bytes to the MiMo media route', async (name, expected) => {
  const { tool, execution, fetch } = fixture(name)
  const result = await tool.execute({ file_name: name, question: 'Check the recording.' }, execution)
  expect(result).toEqual({ file: name, model: 'mimo-v2.6-flash', analysis: 'fixture analysis' })
  const [url, request] = fetch.mock.calls[0]!
  expect(url).toBe('https://token-plan-cn.xiaomimimo.com/v1/chat/completions')
  expect(request?.redirect).toBe('error')
  const payload = JSON.parse(String(request?.body))
  expect(payload.messages[1].content[0]).toEqual(expected)
  expect(payload.messages[0].content).toContain('spellings as unverified')
})

it('only exposes media analysis to the configured direct MiMo model', async () => {
  const { on, registry, current, execution, tool } = fixture()
  const created = on.mock.calls.find(([event]) => event === 'agent/created')![1]
  const visible = () => {
    created({ agent: execution.agent })
    return registry.get(tool.name, execution.agent!)
  }
  expect(visible()).toBe(tool)
  current.mockReturnValue({ provider: 'dce-litellm', model: 'mimo-v2.6-flash' })
  expect(visible()).toBeUndefined()
  await expect(tool.execute({ file_name: 'meeting.wav', question: 'Check the recording.' }, execution)).rejects.toThrow('route is unavailable')
  vi.stubEnv('MIMO_API_KEY', '')
  current.mockReturnValue({ provider: 'mimo-token-plan', model: 'mimo-v2.6-flash' })
  expect(visible()).toBeUndefined()
})

it('rejects a different filename, a non-media attachment, and over-limit media without transmission', async () => {
  const { tool, execution, fetch, readFileStream } = fixture('meeting.docx')
  await expect(tool.execute({ file_name: '/local/secret.wav', question: 'Read it.' }, execution)).rejects.toThrow('uploaded in the current message')
  await expect(tool.execute({ file_name: 'meeting.docx', question: 'Read it.' }, execution)).rejects.toThrow('format is not supported')
  expect(readFileStream).not.toHaveBeenCalled()
  expect(fetch).not.toHaveBeenCalled()

  const large = fixture('meeting.wav', 25 * 1024 * 1024)
  await expect(large.tool.execute({ file_name: 'meeting.wav', question: 'Read it.' }, large.execution)).rejects.toThrow('24 MiB')
  expect(large.fetch).not.toHaveBeenCalled()
})
