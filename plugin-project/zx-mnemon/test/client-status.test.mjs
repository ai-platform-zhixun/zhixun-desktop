import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const clientSource = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')
const hostSource = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8')

function clientHelper(name) {
  const start = clientSource.indexOf('function ' + name + '(')
  const end = clientSource.indexOf('\n}', start)
  assert.ok(start >= 0 && end > start, 'Client helper is missing: ' + name)
  return new Function('return (' + clientSource.slice(start, end + 2) + ');')()
}

const client = {
  memoryLayerState: clientHelper('memoryLayerState'),
  memoryStatusTone: clientHelper('memoryStatusTone'),
}

test('Lite topology reports only the two packaged sources, including with legacy settings', () => {
  const topology = hostSource.slice(hostSource.indexOf('function resolveMemoryTopology('), hostSource.indexOf('function resolveConfig('))
  const resolveTopology = new Function('memoryComponentId', 'MEMORY_PARTICIPATION_MODES', topology + '\nreturn resolveMemoryTopology;')(
    (raw, fallback) => raw ?? fallback,
    new Set(['automatic', 'manual', 'off']),
  )
  const config = resolveTopology({
    layers: { runtime: { enabled: false }, 'memory-spaces': { enabled: true }, skills: { enabled: true } },
  })
  assert.deepEqual(Object.keys(config.layers), ['runtime', 'documents'])
  assert.equal(config.layers.runtime.enabled, false)
  assert.equal(config.layers.documents.enabled, true)
})

test('a configured source without a live instance cannot show a green dot', () => {
  assert.equal(client.memoryLayerState(true, false, true), 'stopped')
  assert.equal(client.memoryLayerState(true, true, true), 'on')
  assert.equal(client.memoryLayerState(true, true, false), 'memory-off')
  assert.equal(client.memoryLayerState(false, true, true), 'off')
})

test('the Lite management page uses the Chinese product name and skips the maintenance banner', () => {
  assert.match(clientSource, /"tab.label": "智询记忆管理"/u)
  assert.doesNotMatch(clientSource, /jsx\)\(BackgroundWorkflowNotice,/u)
})

test('the green indicator requires an explicitly healthy and serving Host', () => {
  const healthy = { healthy: true, memorySystem: { serving: true } }
  assert.equal(client.memoryStatusTone(healthy, false, null), 'done')
  assert.equal(client.memoryStatusTone(null, true, null), 'ongoing')
  assert.equal(client.memoryStatusTone(null, false, null), 'error')
  assert.equal(client.memoryStatusTone(healthy, false, new Error('Offline')), 'error')
  assert.equal(client.memoryStatusTone({ healthy: true, memorySystem: { serving: false } }, false, null), 'error')
  assert.equal(client.memoryStatusTone(healthy, false, null, { tone: 'warn' }), 'warning')
})

test('the memory overview is the default page and uses the upstream health and storage layout', () => {
  assert.match(clientSource, /const home = focusPage === void 0 \? "status"/u)
  assert.match(clientSource, /"data-testid": "zx-memory-overview"/u)
  assert.match(clientSource, /id: "status",\s*page: "status"/u)
  const statusPage = clientSource.slice(clientSource.indexOf('function StatusPage('), clientSource.indexOf('function nativeInUse('))
  assert.match(statusPage, /healthStrip/u)
  assert.match(statusPage, /StorageDomains/u)
  assert.doesNotMatch(statusPage, /VersionDialog|ProviderHealth/u)
})

test('the overall status shows degradation for a stopped layer or invalid storage', () => {
  const healthy = { healthy: true, memorySystem: { serving: true } }
  assert.equal(client.memoryStatusTone(healthy, false, null, undefined, [{ state: 'stopped' }]), 'warning')
  assert.equal(client.memoryStatusTone(healthy, false, null, undefined, [{ state: 'on' }], [{ status: 'invalid' }]), 'warning')
  assert.equal(client.memoryStatusTone(healthy, false, null, undefined, [{ state: 'on' }], [{ status: 'empty' }]), 'done')
  assert.equal(client.memoryStatusTone(healthy, false, null, undefined, [{ state: 'off' }]), 'warning')
})
