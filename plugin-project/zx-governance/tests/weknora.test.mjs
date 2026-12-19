import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import test from 'node:test'
import { createWeKnora, WeKnoraError } from '../src/weknora.ts'

const config = {
  WEKNORA_BASE_URL: 'http://127.0.0.1:8080',
  WEKNORA_API_KEY: 'fixture-only',
  ZX_GOVERNANCE_KB: 'kb-1',
}
const signal = new AbortController().signal
const document = {
  id: 'doc-1', knowledge_base_id: 'kb-1', type: 'manual',
  parse_status: 'completed', enable_status: 'enabled',
  metadata: { content: '第七条  样本。', status: 'publish' },
}
const hit = { knowledge_id: 'doc-1', content: '第七条', score: 0.92 }

async function fixture(t, respond) {
  const requests = []
  const server = createServer(async (req, res) => {
    let body = ''
    req.setEncoding('utf8')
    for await (const chunk of req) body += chunk
    const request = {
      route: req.method + ' ' + req.url,
      key: req.headers['x-api-key'],
      body: body ? JSON.parse(body) : undefined,
    }
    requests.push(request)
    res.setHeader('content-type', 'application/json')
    const data = respond(request, res)
    if (!res.writableEnded && data !== undefined) res.end(JSON.stringify({ success: true, data }))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.closeAllConnections()
    return new Promise(resolve => server.close(resolve))
  })
  const env = { ...config, WEKNORA_BASE_URL: 'http://127.0.0.1:' + server.address().port + '/api/v1/' }
  return { client: createWeKnora(env), requests }
}

test('no host connection if any of the three settings is missing', () => {
  for (const key of Object.keys(config)) {
    assert.equal(createWeKnora({ ...config, [key]: '' }), undefined)
  }
})

test('accept only explicit numeric loopback origins and a single KB identifier', () => {
  for (const base of ['https://[::1]', 'http://127.0.0.1:8080/', 'http://127.0.0.1/api/v1']) {
    assert.ok(createWeKnora({ ...config, WEKNORA_BASE_URL: base }))
  }
  for (const base of ['http://localhost', 'http://127.1', 'http://2130706433', 'http://127.0.0.1@other',
    'http://user@127.0.0.1', 'https://127.0.0.1.test', 'http://[::]', 'http://127.0.0.1:0',
    'http://127.0.0.1/?next=', 'http://127.0.0.1/#evil', 'http://127.0.0.1/path', 'file:///']) {
    assert.throws(() => createWeKnora({ ...config, WEKNORA_BASE_URL: base }), WeKnoraError, base)
  }
  assert.throws(() => createWeKnora({ ...config, ZX_GOVERNANCE_KB: 'kb-1,kb-2' }), WeKnoraError)
  assert.throws(() => createWeKnora({ ...config, WEKNORA_API_KEY: 'malformed\r\nheader' }), WeKnoraError)
})

test('read only the designated KB and publish one manual Markdown document', async t => {
  const { client, requests } = await fixture(t, req =>
    req.route.startsWith('GET') ? { id: 'kb-1', name: '隔离库', other: 'private' } : document)
  assert.deepEqual(await client.list(signal), [{ id: 'kb-1', name: '隔离库' }])
  assert.equal(await client.ingest('kb-1', '制度', '第七条  样本。', signal), 'doc-1')
  assert.deepEqual(requests, [
    { route: 'GET /api/v1/knowledge-bases/kb-1', key: 'fixture-only', body: undefined },
    { route: 'POST /api/v1/knowledge-bases/kb-1/knowledge/manual', key: 'fixture-only',
      body: { title: '制度', content: '第七条  样本。', status: 'publish' } },
  ])
})

test('read the full manual document and normalize all asynchronous parse states', async t => {
  let record = document
  const { client, requests } = await fixture(t, () => record)
  assert.equal(await client.read('doc-1', signal), '第七条  样本。')
  for (const [parse_status, expected] of Object.entries({
    pending: 'pending', processing: 'pending', finalizing: 'pending', completed: 'ready',
    failed: 'failed', cancelled: 'failed', deleting: 'failed', unknown: 'failed',
  })) {
    record = { ...document, parse_status }
    assert.equal(await client.status('doc-1', signal), expected)
  }
  record = { ...document, enable_status: 'disabled' }
  assert.equal(await client.status('doc-1', signal), 'failed')
  await assert.rejects(client.read('doc-1', signal), WeKnoraError)
  assert.ok(requests.every(r => r.route === 'GET /api/v1/knowledge/doc-1'))
})

test('restrict hybrid search to one document and omit unrelated result fields', async t => {
  let results = [{ ...hit, metadata: { path: 'private' } }]
  const { client, requests } = await fixture(t, () => results)
  assert.deepEqual(await client.search('kb-1', 'doc-1', '如何办理', signal),
    [{ content: '第七条', score: 0.92, knowledgeId: 'doc-1' }])
  assert.equal(requests[0].route, 'POST /api/v1/knowledge-bases/kb-1/hybrid-search')
  assert.deepEqual(requests[0].body.knowledge_ids, ['doc-1'])
  assert.equal(requests[0].body.query_text, '如何办理')
  assert.equal(requests[0].body.knowledge_base_ids, undefined)
  results = []
  assert.deepEqual(await client.search('kb-1', 'doc-1', '无结果', signal), [])
})

test('reject cross-library writes, path traversal, oversized payloads and cancellation before IO', async t => {
  const { client, requests } = await fixture(t, () => document)
  await assert.rejects(client.ingest('other', 'title', 'body', signal), WeKnoraError)
  await assert.rejects(client.ingest('kb-1', 'title', 'a'.repeat(200001), signal), WeKnoraError)
  await assert.rejects(client.search('other', 'doc-1', 'q', signal), WeKnoraError)
  await assert.rejects(client.read('../x', signal), WeKnoraError)
  await assert.rejects(client.status('%2f', signal), WeKnoraError)
  await assert.rejects(client.list(AbortSignal.abort()), { name: 'AbortError' })
  assert.equal(requests.length, 0)
})

test('reject mismatched document or KB and unverified content on the wire', async t => {
  let data = { ...document, knowledge_base_id: 'other' }
  const { client } = await fixture(t, () => data)
  await assert.rejects(client.ingest('kb-1', 'title', 'text', signal), WeKnoraError)
  await assert.rejects(client.status('doc-1', signal), WeKnoraError)
  await assert.rejects(client.read('doc-1', signal), WeKnoraError)
  await assert.rejects(client.list(signal), WeKnoraError)
  data = { ...document, id: 'other' }
  await assert.rejects(client.read('doc-1', signal), WeKnoraError)
  data = { ...document, metadata: { status: 'draft', content: 'draft' } }
  await assert.rejects(client.read('doc-1', signal), WeKnoraError)
  for (data of [[hit, { ...hit, knowledge_id: 'other' }], [{ ...hit, knowledge_base_id: 'other' }],
    [{ ...hit, score: '0.8' }], [{ content: 'orphan', score: 0.1 }], {}]) {
    await assert.rejects(client.search('kb-1', 'doc-1', 'q', signal), WeKnoraError)
  }
})

test('do not forward credentials on redirects or expose raw upstream failures', async t => {
  let reply
  const { client, requests } = await fixture(t, (_, res) => reply(res))
  for (reply of [
    res => res.writeHead(307, { Location: '/leak' }).end(),
    res => res.writeHead(403).end('fixture-only'),
    res => res.end('fixture-only'),
    res => res.end('{"success":false,"message":"fixture-only"}'),
    res => res.end(JSON.stringify({ success: true, data: { id: 'kb-1', name: 'x'.repeat(3000000) } })),
  ]) {
    await assert.rejects(client.list(signal), error => error instanceof WeKnoraError &&
      !String(error).includes('fixture-only') && !JSON.stringify(error).includes('fixture-only'))
  }
  assert.equal(requests.length, 5)
})

test('abort during an unfinished HTTP response', async t => {
  const controller = new AbortController()
  const { client } = await fixture(t, (_, res) => {
    res.write('{"success":true,')
    controller.abort()
  })
  await assert.rejects(client.list(controller.signal), { name: 'AbortError' })
})
