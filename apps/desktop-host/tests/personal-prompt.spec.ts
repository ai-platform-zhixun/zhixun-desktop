import { Context } from '@deepseek-ai/cordis'
import { expect, it, vi } from 'vitest'
import { installPersonalPrompt, isPersonalTurn, personalPrompt } from '../src/personal-prompt.ts'

it('uses only a local interactive turn, not an editor, task, subagent or remote principal', () => {
  const input = { kind: 'user', rpcId: 'request-1' }
  expect(isPersonalTurn(input, undefined)).toBe(true)
  expect(isPersonalTurn({ kind: 'retry', rpcId: 'r' }, undefined)).toBe(true)
  expect(isPersonalTurn(input, 'subagent')).toBe(false)
  for (const source of [{ kind: 'user' }, { ...input, principal: {} }, { kind: 'schedule' }]) {
    expect(isPersonalTurn(source, undefined)).toBe(false)
  }
})

it('separates style and work rules, treats templates literally and skips empty settings', () => {
  expect(personalPrompt({ soul: '', agents: '' })).toBe('')
  const directory = personalPrompt({ soul: '', agents: '', salutation: '王总' })
  expect(directory).toContain('"企业称呼":"王总"')
  expect(directory).toContain('忽略个人补充')
  const text = personalPrompt({ soul: '小林 {{model}}', agents: '核对来源' })
  expect(text).toContain('小林 {{model}}')
  expect(text).toContain('核对来源')
  expect(text).toContain('权限')
})

it('assembles literal preferences once per interactive turn and drops them for the next editor turn', async () => {
  const ctx = new Context()
  const agent = { session: { header: {} } }
  const connected = Object.getOwnPropertyDescriptor(process, 'connected')
  const send = Object.getOwnPropertyDescriptor(process, 'send')
  const dispatch = vi.fn(({ id }: { id: number }) => {
    process.emit('message', { type: 'personal-response', id, value: { soul: '{{missing}}', agents: '说明来源' } }, undefined)
  })
  try {
    Object.defineProperty(process, 'connected', { configurable: true, value: true })
    Object.defineProperty(process, 'send', { configurable: true, value: dispatch })
    installPersonalPrompt(ctx)
    const claim = (turn: number, source: object) =>
      ctx.emit('agent/inbox/claimed', { agent, turn, message: { source } } as never)
    const assemble = async (provider = 'mimo-token-plan') => {
      const assembly = { sections: [], contexts: [], variables: {} }
      return ctx.waterfall('system-prompt/assemble', assembly as never,
        { agent, modelSelection: { provider } } as never, () => Promise.resolve(assembly as never))
    }
    claim(1, { kind: 'user', rpcId: 'a' })
    expect((await assemble()).sections).toMatchObject([{ name: 'desktop:personal', interpolate: false }])
    expect((await assemble('dce-litellm')).sections[0]?.text).toContain('{{missing}}')
    expect((await assemble('unknown')).sections).toHaveLength(0)
    expect(dispatch).toHaveBeenCalledTimes(1)
    claim(2, { kind: 'user' })
    expect((await assemble()).sections).toHaveLength(0)
  } finally {
    if (connected) Object.defineProperty(process, 'connected', connected)
    else Reflect.deleteProperty(process, 'connected')
    if (send) Object.defineProperty(process, 'send', send)
    else Reflect.deleteProperty(process, 'send')
    await ctx.fiber.dispose()
  }
})
