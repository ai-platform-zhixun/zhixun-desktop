import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import * as plugin from '../dist/index.js'

test('only local skill operations are registered', async () => {
  const ctx = new Context()
  const paths = new Set()
  ctx.provide('connection', { fetch: { register({ path }) {
    paths.add(path)
    return () => { paths.delete(path) }
  } } })
  ctx.provide('skills', { registerProvider() { return () => {} } })
  ctx.provide('sessions', {})
  ctx.provide('tools', {})
  const fiber = ctx.plugin(plugin)
  try {
    await fiber.await()
    const namespace = '/api/michengai/dsh-skills-manager'
    for (const route of ['state', 'external-sources', 'external-search', 'external-validate', 'external-copy', 'validate', 'create', 'enable', 'disable', 'trash-restore', 'sidebar-entry']) {
      assert.ok(paths.has(namespace + '/' + route), route)
    }
    assert.deepEqual([...paths].filter(path => /\/(repositories|catalog|clawhub|skills-sh|workspaces|workspace-skills|upload|import)(\/|$)/.test(path)), [])
  } finally {
    await fiber.dispose()
  }
})

test('client bundle has no external navigation or network catalog', async () => {
  const client = await readFile(new URL('../dist/client.js', import.meta.url), 'utf8')
  assert.doesNotMatch(client, /window\.open|github\.com\/MichengAI|\/repositories\/refresh|\/catalog\/install|\/clawhub\/list|\/skills-sh\/search/)
})
