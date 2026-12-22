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

it('uses only the configured Account Key and keeps a matching verified name available offline', async () => {
  const root = await realpath(tmpdir())
  const directory = await mkdtemp(join(root, 'dsh-employee-auth-'))
  const file = join(directory, 'employee.enc')
  const origin = 'http://127.0.0.1:4318'
  const key = 'zx_emp_fixture_1234567890'
  const otherKey = 'zx_emp_fixture_0987654321'
  const requests: Array<string | null> = []
  let mode: 'online' | 'offline' | 'revoked' = 'offline'
  const request: typeof fetch = async (url, init) => {
    expect(String(url)).toBe(`${origin}/v1/market/me`)
    requests.push(new Headers(init?.headers).get('authorization'))
    expect(init?.redirect).toBe('error')
    if (mode === 'offline') throw new Error('network unreachable')
    return mode === 'revoked' ? new Response(null, { status: 401 }) : Response.json({ id: 'employee-1', name: '智询测试' })
  }
  try {
    const initial = new EmployeeSignIn(origin, file, storage, request)
    expect(await initial.status(null)).toEqual({ status: 'signed-out' })
    expect(requests).toHaveLength(0)
    expect(await initial.status(key)).toEqual({ status: 'unavailable' })
    expect(requests.at(-1)).toBe(`Bearer ${key}`)
    mode = 'online'
    expect(await initial.status(key)).toEqual({ status: 'signed-in', name: '智询测试' })
    const owner = initial.personalOwner(key)
    expect(owner).toMatch(/^[a-f0-9]{64}$/u)
    expect(initial.personalOwner(otherKey)).toBeUndefined()
    expect(storage.decryptString(await readFile(file)).includes(key)).toBe(false)
    const recovered = new EmployeeSignIn(origin, file, storage, request)
    await recovered.restore()
    mode = 'offline'
    expect(await recovered.status(null)).toEqual({ status: 'signed-out' })
    expect(await recovered.status(otherKey)).toEqual({ status: 'unavailable' })
    expect(requests.at(-1)).toBe(`Bearer ${otherKey}`)
    expect(await recovered.status(key)).toEqual({ status: 'offline', name: '智询测试' })
    expect(recovered.personalOwner(key)).toBe(owner)
    mode = 'online'
    expect(await recovered.status(key)).toEqual({ status: 'signed-in', name: '智询测试' })
    mode = 'revoked'
    expect(await recovered.status(key)).toEqual({ status: 'rejected' })
    expect(recovered.personalOwner(key)).toBeUndefined()
    const restarted = new EmployeeSignIn(origin, file, storage, request)
    await restarted.restore()
    mode = 'offline'
    expect(await restarted.status(key)).toEqual({ status: 'unavailable' })
  } finally {
    const path = await realpath(directory)
    expect(dirname(path)).toBe(root)
    await rm(path, { recursive: true, force: true })
  }
})

it('writes a new key only after online verification and keeps the previous offline identity if storage fails', async () => {
  const root = await realpath(tmpdir())
  const directory = await mkdtemp(join(root, 'dsh-employee-admission-'))
  const file = join(directory, 'identity.enc')
  const known = 'employee-key-fixture'
  const replacement = 'employee-key-replacement'
  let offline = false
  const request: typeof fetch = async (_url, init) => {
    if (offline) throw new Error('network unavailable')
    const authorization = new Headers(init?.headers).get('authorization')
    return authorization === 'Bearer '+known || authorization === 'Bearer '+replacement
      ? Response.json({ id: 'fixture-employee', name: '智询测试' })
      : new Response(null, { status: 401 })
  }
  try {
    const gate = new EmployeeSignIn('http://127.0.0.1:4318', file, storage, request)
    const writes: string[] = []
    const persist = (key: string, success = true) => async () => { writes.push(key); return success }
    expect(await gate.signIn('invalid-fixture', persist('invalid-fixture'))).toEqual({ ok: false, reason: 'rejected' })
    expect(writes).toEqual([])
    expect(await gate.signIn(known, persist(known))).toEqual({ ok: true })
    const firstIdentity = await readFile(file)
    expect(await gate.signIn(replacement, persist(replacement, false))).toEqual({ ok: false })
    expect(await readFile(file)).toEqual(firstIdentity)
    offline = true
    expect(await gate.signIn(known, persist(known))).toEqual({ ok: false, reason: 'unavailable' })
    expect(writes).toEqual([known, replacement])
    expect(await gate.status(known)).toEqual({ status: 'offline', name: '智询测试' })
  } finally {
    const path = await realpath(directory)
    expect(dirname(path)).toBe(root)
    await rm(path, { recursive: true, force: true })
  }
})
