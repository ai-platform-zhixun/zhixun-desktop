import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { load } from 'js-yaml'
import { JSDOM } from 'jsdom'
import ts from 'typescript'

const id = 'zx-governance'
const web = createRequire(new URL('../../../apps/web/package.json', import.meta.url))

function source(filename) {
  const url = new URL('../' + filename, import.meta.url)
  assert.ok(existsSync(url), filename + ' is required')
  return readFileSync(url, 'utf8')
}

test('the offline plugin and Cordis patch identify the same workbench', () => {
  const pkg = JSON.parse(source('package.json'))
  assert.equal(pkg.name, id)
  assert.equal(pkg.version, '0.6.0')
  assert.deepEqual(load(source(pkg.dsh.bundle.patch)), [{ insert: [{ id, name: id, config: {} }] }])
  assert.equal(pkg.main, './dist/index.js')
  assert.equal(pkg.exports['./client'], './dist/client.js')
  assert.equal(pkg.dependencies, undefined)
})

function host(t) {
  const { outputText } = ts.transpileModule(source('src/client.tsx'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    fileName: 'client.tsx',
  })
  const dom = new JSDOM()
  const { document } = dom.window
  const client = {}
  runInNewContext(outputText, {
    document, exports: client,
    require(specifier) {
      if (specifier === './Workbench.tsx') return { Workbench: () => null }
      if (specifier === './desk.css') return { __esModule: true, default: '.gov .gv-hub {}' }
      if (specifier === './workbench.css') return { __esModule: true, default: '.governance {}' }
      return web(specifier)
    },
  })
  assert.equal(client.name, id)
  const slots = new Map()
  const listeners = new Set()
  const services = new Map()
  const selections = []
  const cleanup = []
  const ctx = {
    effect(fn) { cleanup.push(fn()) },
    get: key => services.get(key),
    layout: { selectPanel: key => selections.push(key) },
    on(event, listener) {
      assert.equal(event, 'internal/service')
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    slots: {
      inject: (slot, callback) => callback(),
      register(options, render) {
        assert.equal(slots.has(options.name), false)
        slots.set(options.name, { options, render })
        return () => slots.delete(options.name)
      },
    },
  }
  function disable() {
    while (cleanup.length) cleanup.pop()()
  }
  t.after(() => { disable(); dom.window.close() })
  return { enable: () => client.apply(ctx), disable, slots, listeners, services, selections, document }
}

test('two enable cycles register one panel, retire the fallback launcher and dispose styles and listeners', t => {
  const { enable, disable, slots, listeners, services, document, selections } = host(t)
  for (let i = 0; i < 2; i++) {
    enable()
    assert.equal(document.head.querySelectorAll('style').length, 1)
    assert.equal(document.head.querySelector('style').textContent, '.governance {}\n.gov .gv-hub {}')
    const panel = slots.get('main')
    assert.equal(panel.options.key, id)
    assert.equal(slots.get('sidebar.panellist').options.id, id)
    services.set('worktableDrawer', { hasPanel: key => key === id })
    listeners.forEach(listener => listener('worktableDrawer'))
    assert.equal(slots.size, 1)
    assert.equal(panel.render({}).props.onAsk, undefined)
    panel.render({}).props.onBack()
    assert.equal(selections.pop(), null)
    services.delete('worktableDrawer')
    listeners.forEach(listener => listener('worktableDrawer'))
    assert.equal(slots.get('sidebar.panellist').options.id, id)
    disable()
    assert.equal(slots.size, 0)
    assert.equal(listeners.size, 0)
    assert.equal(document.head.querySelector('style'), null)
  }
})

test('only an applied draft in the current conversation returns to chat', t => {
  const { enable, services, slots, selections } = host(t)
  const binding = { sessionId: 'current' }
  let retained = true
  let status = 'preserved'
  const requests = []
  services.set('sessions', { binding: key => retained && key === 'current' ? binding : undefined })
  services.set('conversation', { input: {
    requestDraftInitialization(target, options) {
      requests.push([target, options.prompt, options.whenDraftExists])
      return status
    },
  } })
  enable()
  const { onAsk } = slots.get('main').render({ useSessions: select => select({ byId: {
    other: { id: 'other', retainedBy: {} }, current: { id: 'current', retainedBy: { mainView: 1 } },
  } }) }).props
  assert.equal(onAsk('复核'), false)
  status = 'blocked'
  assert.equal(onAsk('复核'), false)
  retained = false
  status = 'applied'
  assert.equal(onAsk('复核'), false)
  assert.deepEqual(selections, [])
  retained = true
  assert.equal(onAsk('复核'), true)
  assert.deepEqual(selections, [null])
  assert.deepEqual(requests, Array(3).fill([binding, '复核', 'keep']))
})
