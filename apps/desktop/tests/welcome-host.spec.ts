/** Native onboarding reuses authenticated Web RPC and never reads credential values. */
import { describe, expect, it, vi } from 'vitest'
import { connectDesktopWelcome } from '../src/welcome-backend.ts'

function transport(preference?: string, models = [{ id: 'employee-model' }]) {
  const keys = new Map<string, string>()
  const namespaces: { ns: string; value: Record<string, unknown> }[] = [
    { ns: 'llm-deepseek', value: { apiKeyEnv: 'CUSTOM_DEEPSEEK_KEY' } },
    { ns: 'llm-pi-ai', value: { profiles: { example: { apiKeyEnv: 'EXAMPLE_API_KEY' } } } },
    { ns: 'locale', value: preference === undefined ? {} : { preference } },
  ]
  const send = vi.fn<NonNullable<Parameters<typeof connectDesktopWelcome>[2]>>(async (_input, init) => {
    const { rpcId, method, payload } = JSON.parse(init!.body as string) as {
      rpcId: string
      method: string
      payload: { args: { ref: string; value: string; refs: string[] } }
    }
    let value: unknown
    if (method === 'account/getState') value = { links: { usageUrl: 'http://localhost/usage', topUpUrl: 'http://localhost/top_up' }, status: 'signed-out', attempt: null }
    else if (method === 'settings/describe') value = { namespaces }
    else if (method === 'llm/listConfigurableProviders') value = [{ settingsNs: 'llm-pi-ai', settingsPath: ['profiles', 'example'] }]
    else if (method === 'llm/discoverModels') value = models
    else if (method === 'productAnalytics/enabled') value = true
    else if (method === 'productAnalytics/report') value = undefined
    else if (method === 'credentials/set') keys.set(payload.args.ref, payload.args.value)
    else value = Object.fromEntries(payload.args.refs.map(ref => [ref, { configured: keys.has(ref), writable: true,
      ...(keys.has(ref) ? { masked: `••••${keys.get(ref)!.slice(-4)}`, value: keys.get(ref) } : {}) }]))
    return Response.json({ type: 'server-response', rpcId, result: { ok: true, value } })
  })
  return { send, keys, namespaces }
}

const url = 'http://127.0.0.1:19387/'
const cookie = 'dsh-auth-fixture=signed'

describe('desktop welcome Web operations', () => {
  it('returns only safe metadata for the employee key and retains it when a replacement is rejected', async () => {
    const host = transport(undefined, [])
    host.namespaces[1]!.value = { providers: {
      'dce-gateway': { apiKeyEnv: 'EMPLOYEE_KEY', api: 'openai-completions', baseURL: 'https://gateway.example.test/v1' },
    } }
    host.keys.set('EMPLOYEE_KEY', 'private-employee-old-value')
    const backend = connectDesktopWelcome(url, cookie, host.send, true)
    await expect(backend.readEmployeeKey()).resolves.toEqual({ configured: true, writable: true, masked: '••••alue' })
    expect(host.send.mock.calls.map(([input]) => input)).toEqual([`${url}api/settings/describe`, `${url}api/credentials/describe`])
    await expect(backend.save('employee-new-value')).resolves.toEqual({ ok: false })
    expect(host.keys.get('EMPLOYEE_KEY')).toBe('private-employee-old-value')
  })

  it('checks the employee gateway and stores its key without using account or unrelated credentials', async () => {
    const host = transport()
    host.namespaces[1]!.value = { providers: {
      'dce-gateway': { apiKeyEnv: 'EMPLOYEE_KEY', api: 'openai-completions', baseURL: 'https://gateway.example.test/v1' },
    } }
    host.keys.set('CUSTOM_DEEPSEEK_KEY', 'existing-unrelated-key')
    const backend = connectDesktopWelcome(url, cookie, host.send, true)
    expect(await backend.read()).toMatchObject({ loggedIn: false, hasApiKey: false, writable: true })
    expect(await backend.save('employee-example')).toEqual({ ok: true })
    expect(host.keys.get('EMPLOYEE_KEY')).toBe('employee-example')
    expect(await backend.read()).toMatchObject({ hasApiKey: true })
    const requests = host.send.mock.calls.map(([input]) => input)
    expect(requests).not.toContain(`${url}api/account/getState`)
    expect(requests.indexOf(`${url}api/llm/discoverModels`)).toBeGreaterThanOrEqual(0)
    expect(requests.indexOf(`${url}api/llm/discoverModels`)).toBeLessThan(requests.indexOf(`${url}api/credentials/set`))
  })

  it('stores the LiteLLM employee key locally when the gateway is offline', async () => {
    const host = transport(undefined, [])
    host.namespaces[1]!.value = { providers: {
      'dce-gateway': { apiKeyEnv: 'MIMO_KEY', api: 'openai-completions', baseURL: 'https://mimo.example.test/v1' },
      'dce-litellm': { apiKeyEnv: 'DCE_LITELLM_API_KEY', api: 'openai-completions', baseURL: 'http://172.55.209.31:8780/v1' },
    } }
    host.keys.set('MIMO_KEY', 'existing-mimo-key')
    const backend = connectDesktopWelcome(url, cookie, host.send, true)
    await expect(backend.readEmployeeKey()).resolves.toEqual({ configured: false, writable: true })
    await expect(backend.save('lite-fixture-key')).resolves.toEqual({ ok: true })
    expect(host.keys.get('DCE_LITELLM_API_KEY')).toBe('lite-fixture-key')
    expect(host.keys.get('MIMO_KEY')).toBe('existing-mimo-key')
    expect(host.send.mock.calls.map(([input]) => input)).not.toContain(`${url}api/llm/discoverModels`)
  })

  it('leaves onboarding locked when the gateway returns no usable models', async () => {
    const host = transport(undefined, [])
    host.namespaces[1]!.value = { providers: {
      'dce-gateway': { apiKeyEnv: 'EMPLOYEE_KEY', api: 'openai-completions', baseURL: 'https://gateway.example.test/v1' },
    } }
    const backend = connectDesktopWelcome(url, cookie, host.send, true)
    expect(await backend.save('employee-example')).toEqual({ ok: false })
    expect(host.keys.size).toBe(0)
    expect(await backend.read()).toMatchObject({ hasApiKey: false })
  })

  it.each(['light', 'dark', 'system'] as const)('reads the live %s theme in the existing settings request', async (preference) => {
    const host = transport()
    host.namespaces.push({ ns: 'ui-theme', value: { preference } })
    const backend = connectDesktopWelcome(url, cookie, host.send)
    expect(await backend.read()).toMatchObject({ themePreference: preference })
    expect(host.send.mock.calls.filter(([input]) => input.endsWith('/api/settings/describe'))).toHaveLength(1)
    host.namespaces.find(item => item.ns === 'ui-theme')!.value.preference = 'system'
    expect(await backend.read()).toMatchObject({ themePreference: 'system' })
  })

  it('falls back for an invalid optional theme without blocking startup metadata', async () => {
    const host = transport()
    host.namespaces.push({ ns: 'ui-theme', value: { preference: 'invalid' } })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(await connectDesktopWelcome(url, cookie, host.send).read()).toMatchObject({ themePreference: 'system' })
      expect(warn).toHaveBeenCalledOnce()
    } finally { warn.mockRestore() }
  })

  it('authenticates with the explicit Host cookie and stores only through the configured credential reference', async () => {
    const host = transport()
    const backend = connectDesktopWelcome(url, cookie, host.send)
    expect(await backend.analyticsEnabled()).toBe(true)
    expect(await backend.save('sk-example')).toEqual({ ok: true })
    expect(host.keys.get('CUSTOM_DEEPSEEK_KEY')).toBe('sk-example')
    expect(await backend.read()).toEqual({ loggedIn: false, hasApiKey: true, writable: true, localePreference: null, themePreference: 'system' })
    for (const [input, init] of host.send.mock.calls) {
      expect(input).toMatch(/^http:\/\/127\.0\.0\.1:19387\/api\//u)
      expect(init).toMatchObject({ redirect: 'error', headers: { cookie } })
      expect(init).not.toHaveProperty('credentials')
    }
  })

  it('reads the explicit language preference and recognizes another provider key', async () => {
    const host = transport('zh')
    host.keys.set('EXAMPLE_API_KEY', 'sk-other')
    const backend = connectDesktopWelcome(url, cookie, host.send)
    expect(await backend.read()).toMatchObject({ localePreference: 'zh', hasApiKey: true })
    host.keys.clear()
    expect(await backend.read()).toMatchObject({ hasApiKey: false })
    expect(host.send.mock.calls.every(([, init]) => !(init?.body as string | undefined)?.includes('credentials/set'))).toBe(true)
  })

  it('reads language without querying account or model providers', async () => {
    const host = transport('zh')
    const backend = connectDesktopWelcome(url, cookie, host.send)
    host.send.mockClear()
    expect(await backend.readLocalePreference()).toBe('zh')
    expect(host.send).toHaveBeenCalledOnce()
    expect(host.send.mock.calls[0]![0]).toContain('/api/settings/describe')
  })

  it('allows profiles without the official provider and retains custom key detection', async () => {
    const host = transport()
    host.namespaces.splice(0, 1)
    const backend = connectDesktopWelcome(url, cookie, host.send)
    expect(await backend.read()).toMatchObject({ hasApiKey: false, writable: false })
    host.keys.set('EXAMPLE_API_KEY', 'custom-key')
    expect(await backend.read()).toMatchObject({ hasApiKey: true, writable: false })
    expect(await backend.save('official-key')).toEqual({ ok: false })
    expect(host.keys.has('undefined')).toBe(false)
  })

  it.each(['', 'bad key', 'key\n'])('rejects malformed keys without contacting a provider: %s', async (value) => {
    const host = transport()
    const backend = connectDesktopWelcome(url, cookie, host.send)
    host.send.mockClear()
    expect(await backend.save(value)).toEqual({ ok: false })
    expect(host.send).not.toHaveBeenCalled()
  })

  it('keeps provider diagnostics out of failures and rejects unmatched RPC envelopes', async () => {
    const host = transport()
    const backend = connectDesktopWelcome(url, cookie, host.send)
    host.send.mockRejectedValueOnce(new Error('private credential sk-must-not-leak'))
    expect(await backend.save('sk-example')).toEqual({ ok: false })
    host.send.mockResolvedValueOnce(Response.json({ type: 'server-response', rpcId: 'other', result: { ok: true } }))
    await expect(backend.read()).rejects.toThrow('Web RPC failed')
  })

  it('submits native analytics through authenticated RPC with a bounded request', async () => {
    const host = transport()
    const backend = connectDesktopWelcome(url, cookie, host.send)
    const event = { eventName: 'desktop_app_launch' as const, timestamp: 100, attributes: {} }
    await backend.report(event)
    const [input, init] = host.send.mock.calls.at(-1)!
    expect(input).toBe('http://127.0.0.1:19387/api/productAnalytics/report')
    expect(init?.headers).toMatchObject({ cookie })
    expect(init?.signal).toBeInstanceOf(AbortSignal)
    expect(JSON.parse(init!.body as string)).toMatchObject({ payload: { args: { event } } })
  })
})
