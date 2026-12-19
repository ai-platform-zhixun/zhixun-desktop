import assert from 'node:assert/strict'
import { mkdtemp, mkdir, realpath, rm, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { tmpdir } from 'node:os'
import test from 'node:test'
import { createWorkbench } from '../src/host/workbench.ts'

test('actual index resolves cross-file calls and stores a versioned citation across restart', async () => {
  const base = await realpath(tmpdir())
  const fixture = await mkdtemp(join(base, 'zx-workbench-index-'))
  const source = join(fixture, 'src')
  const protocol = join(fixture, 'packages/protocol/src')
  const storage = join(fixture, 'knowledge')
  let service
  try {
    await mkdir(source, { recursive: true })
    await mkdir(protocol, { recursive: true })
    await writeFile(join(protocol, 'index.ts'), 'export function verifyRevision() { return 1 }\n')
    await writeFile(join(source, 'server.ts'), "import { verifyRevision } from '../packages/protocol/src/index.ts'\nexport const openRevision = () => verifyRevision()\n")
    await writeFile(join(fixture, '.env'), 'DONT_INDEX_THIS_TOKEN=fixture\n')
    service = createWorkbench(fixture, storage)
    const info = await service.dispatch({ action: 'project' })
    assert.equal(info.files, 2)
    assert.equal(info.calls, 1)
    const { candidates } = await service.dispatch({ action: 'search', question: 'openRevision' })
    assert.equal(candidates[0].name, 'openRevision')
    const uid = candidates[0].uid
    const { graph, source: excerpt } = await service.dispatch({ action: 'inspect', uid, generation: info.generation, direction: 'downstream', depth: 1 })
    assert.equal(graph.edges[0].sourceUid, uid)
    assert(graph.nodes.some(item => item.name === 'verifyRevision'))
    assert.equal(excerpt.symbol.startLine, 2)
    assert(!JSON.stringify(await service.dispatch({ action: 'search', question: 'DONT_INDEX_THIS_TOKEN' })).includes('.env'))
    const { note } = await service.dispatch({ action: 'save', uid, generation: info.generation, title: '修订检查', text: '校验调用来自共享协议。' })
    service.close()
    service = createWorkbench(fixture, storage)
    const reopened=await service.dispatch({ action: 'project' })
    assert.equal(reopened.cached,true)
    assert.deepEqual(reopened.notes, [note])
    await writeFile(join(source, 'server.ts'), 'export const openRevision = () => 2\n')
    const refreshed = await service.dispatch({ action: 'refresh' })
    assert.notEqual(refreshed.generation, info.generation)
    assert.deepEqual(refreshed.notes, [note])
    await assert.rejects(service.dispatch({ action: 'inspect', uid, generation: info.generation, direction: 'downstream', depth: 1 }), { status: 409 })
  } finally {
    service?.close()
    assert.equal(await realpath(fixture), fixture)
    assert.match(relative(base, fixture), /^zx-workbench-index-[a-z0-9]+$/i)
    await rm(fixture, { recursive: true, force: true })
  }
})
