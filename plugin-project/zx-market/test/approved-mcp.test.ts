import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import McpServerManager from '@deepseek-ai/dsh-mcp-manager'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import { startHttpMcpFixture } from '../../../packages/mcp/mcp-client/tests/http-fixture.ts'
import { ApprovedMcpRuntime, type ApprovedMcpSource } from '../src/approved-mcp.ts'

async function marketContext(): Promise<Context> {
  const ctx = new Context()
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(McpServerManager, {})
  return ctx
}

test('approved test is temporary and explicit connect owns the registration until disconnect', async () => {
  const fixture = await startHttpMcpFixture()
  const ctx = await marketContext()
  let approved = true
  let requests = 0
  const source: ApprovedMcpSource = {
    async approvedMcpTemplate(id, version) {
      requests++
      if (!approved || id !== 'finance-test' || version !== '1.0.0') throw new Error('private provider diagnostic')
      return { transport: 'streamable-http', url: fixture.url }
    },
  }
  const runtime = new ApprovedMcpRuntime(ctx, source)
  try {
    assert.equal(requests, 0)
    assert.deepEqual(fixture.authorization, [])
    assert.deepEqual(await runtime.probe('finance-test', '1.1.0'), { status: 'failed', reason: 'not-approved' })
    assert.deepEqual(fixture.authorization, [])
    assert.deepEqual(await runtime.probe('finance-test', '1.0.0'), { status: 'tested', toolCount: 1 })
    assert.deepEqual(ctx.mcpManager.list(), [])

    const connected = { status: 'connected', toolCount: 1 }
    assert.deepEqual(await Promise.all([runtime.connect('finance-test', '1.0.0'), runtime.connect('finance-test', '1.0.0')]), [connected, connected])
    assert.equal(ctx.mcpManager.list().length, 1)
    assert.deepEqual(await runtime.disconnect('finance-test', '1.0.0'), { status: 'disconnected' })
    assert.deepEqual(ctx.mcpManager.list(), [])

    assert.deepEqual(await runtime.connect('finance-test', '1.0.0'), connected)
    approved = false
    assert.deepEqual(await runtime.connect('finance-test', '1.0.0'), { status: 'failed', reason: 'not-approved' })
    assert.deepEqual(ctx.mcpManager.list(), [])
    approved = true
    assert.deepEqual(await runtime.connect('finance-test', '1.0.0'), connected)
    await runtime.close()
    assert.deepEqual(ctx.mcpManager.list(), [])
    assert.deepEqual(await runtime.probe('finance-test', '1.0.0'), { status: 'failed', reason: 'cancelled' })
    assert.ok(fixture.authorization.length > 0)
    assert.ok(fixture.authorization.every(value => value === undefined))
  } finally {
    await ctx.fiber.dispose()
    await fixture.close()
  }
})

test('approved test and connect refuse a redirect without touching its destination', async () => {
  const fixture = await startHttpMcpFixture()
  const redirect = createServer((_request, response) => response.writeHead(307, { location: fixture.url }).end())
  await new Promise<void>(resolve => redirect.listen(0, '127.0.0.1', resolve))
  const address = redirect.address()
  assert.ok(address && typeof address === 'object')
  const ctx = await marketContext()
  const runtime = new ApprovedMcpRuntime(ctx, {
    async approvedMcpTemplate() {
      return { transport: 'streamable-http', url: `http://127.0.0.1:${address.port}/mcp` }
    },
  })
  try {
    assert.deepEqual(await runtime.probe('finance-test', '1.0.0'), { status: 'failed', reason: 'connect' })
    assert.deepEqual(await runtime.connect('finance-test', '1.0.0'), { status: 'failed', reason: 'connect' })
    assert.deepEqual(fixture.authorization, [])
    assert.deepEqual(ctx.mcpManager.list(), [])
  } finally {
    await ctx.fiber.dispose()
    await new Promise<void>(resolve => { redirect.close(() => resolve()); redirect.closeAllConnections() })
    await fixture.close()
  }
})

test('optional failure keeps the old MCP and required failure withdraws it before retry', async () => {
  const fixture = await startHttpMcpFixture()
  const ctx = await marketContext()
  let nextAvailable = false
  const hash = 'a'.repeat(64)
  const runtime = new ApprovedMcpRuntime(ctx, {
    async approvedMcpTemplate(_id, version, _signal, expectedHash) {
      if (version !== '1.0.0' && (!nextAvailable || expectedHash !== hash)) throw new Error('artifact unavailable')
      return { transport: 'streamable-http', url: fixture.url }
    },
  })
  try {
    assert.equal((await runtime.connect('finance-test', '1.0.0')).status, 'connected')
    assert.equal((await runtime.connect('finance-test', '1.1.0')).status, 'failed')
    assert.equal(ctx.mcpManager.list().length, 1)
    await assert.rejects(runtime.applyRequiredUpgrade('finance-test', '1.1.0', hash), /not-approved/)
    assert.deepEqual(ctx.mcpManager.list(), [])
    nextAvailable = true
    assert.equal(await runtime.applyRequiredUpgrade('finance-test', '1.1.0', hash), 'applied')
    assert.equal(ctx.mcpManager.list().length, 1)
    assert.equal(await runtime.applyRequiredUpgrade('finance-test', '1.1.0', hash), 'current')
  } finally {
    await ctx.fiber.dispose()
    await fixture.close()
  }
})
