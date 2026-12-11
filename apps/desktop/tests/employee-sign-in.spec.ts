import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { expect, it } from 'vitest'
import { EmployeeSignIn } from '../src/enterprise-market/employee-sign-in.ts'

const storage = {
  isEncryptionAvailable: () => true,
  encryptString: (value: string) => Buffer.from(Buffer.from(value).toString('base64')),
  decryptString: (value: Buffer) => Buffer.from(value.toString(), 'base64').toString(),
}

it('keeps a verified name available offline and rejects a revoked credential on reconnect', async () => {
  const root = await realpath(tmpdir())
  const directory = await mkdtemp(join(root, 'dsh-employee-auth-'))
  const file = join(directory, 'employee.enc')
  const origin = 'http://127.0.0.1:4318'
  const key = 'zx_emp_fixture_1234567890'
  let mode: 'online' | 'offline' | 'revoked' = 'offline'
  const request: typeof fetch = async (url, init) => {
    expect(String(url)).toBe(`${origin}/v1/market/me`)
    expect(new Headers(init?.headers).get('authorization')).toBe(`Bearer ${key}`)
    expect(init?.redirect).toBe('error')
    if (mode === 'offline') throw new Error('network unreachable')
    return mode === 'revoked' ? new Response(null, { status: 401 }) : Response.json({ id: 'employee-1', name: '智询测试' })
  }
  try {
    const initial = new EmployeeSignIn(origin, file, storage, request)
    expect(await initial.signIn(key)).toBe('unavailable')
    expect(await initial.status()).toEqual({ status: 'signed-out' })
    mode = 'online'
    expect(await initial.signIn(key)).toBe('ok')
    expect((await readFile(file, 'utf8')).includes(key)).toBe(false)
    const recovered = new EmployeeSignIn(origin, file, storage, request)
    await recovered.restore()
    mode = 'offline'
    expect(await recovered.status()).toEqual({ status: 'offline', name: '智询测试' })
    mode = 'online'
    expect(await recovered.status()).toEqual({ status: 'signed-in', name: '智询测试' })
    mode = 'revoked'
    expect(await recovered.status()).toEqual({ status: 'rejected' })
    const restarted = new EmployeeSignIn(origin, file, storage, request)
    await restarted.restore()
    expect(restarted.credential).toBeUndefined()
  } finally {
    const path = await realpath(directory)
    expect(dirname(path)).toBe(root)
    await rm(path, { recursive: true, force: true })
  }
})
