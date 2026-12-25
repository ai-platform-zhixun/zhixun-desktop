/**
 * Sidebar popup and presentation regressions against the actual client bundle.
 * Usage: node 04_test/sidebar-popup.test.mjs [lib/client.js]
 * The small React hook/JSX harness runs the exported component and its event handlers;
 * it does not claim browser layout or desktop GUI coverage.
 */
import { readFileSync } from 'node:fs'
import { createContext, runInNewContext } from 'node:vm'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'

const BUNDLE = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..', '01_content', 'lib', 'client.js'))
const source = readFileSync(BUNDLE, 'utf8')
const assert = (condition, message) => {
  if (!condition) throw new Error(message)
}

const Fragment = Symbol('test.fragment')
const jsx = (type, props, key) => ({ type, props: props ?? {}, key: key ?? props?.key ?? null })

function makeHooks() {
  const slots = []
  const effects = []
  let cursor = 0
  let mounted = false

  const useState = (initial) => {
    const i = cursor++
    if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial
    return [slots[i], (next) => { slots[i] = typeof next === 'function' ? next(slots[i]) : next }]
  }
  const useRef = (initial) => {
    const i = cursor++
    if (!(i in slots)) slots[i] = { current: initial }
    return slots[i]
  }
  const useMemo = (make) => { cursor++; return make() }
  const useId = () => ':worktable-' + cursor++ + ':'
  const useCallback = (callback) => { cursor++; return callback }
  const useEffect = (effect) => { cursor++; if (!mounted) effects.push(effect) }

  return {
    React: { Fragment, useState, useRef, useId, useMemo, useCallback, useEffect, useLayoutEffect: useEffect },
    render(component, props) {
      cursor = 0
      const tree = component(props)
      if (!mounted) {
        mounted = true
        for (const effect of effects.splice(0)) {
          try { effect() } catch (error) { throw new Error('mount effect failed: ' + error.message) }
        }
      }
      return tree
    },
  }
}

function fakeElement(tagName = 'div') {
  return {
    tagName: tagName.toUpperCase(),
    className: '',
    style: {},
    children: [],
    setAttribute(name, value) { this[name] = value },
    appendChild(child) { child.parentElement = this; this.children.push(child); return child },
    remove() {},
    addEventListener() {},
    removeEventListener() {},
    getBoundingClientRect() { return { left: 24, top: 100, right: 64, bottom: 140, width: 40, height: 40 } },
    getContext() {
      return {
        globalCompositeOperation: '',
        createLinearGradient() { return { addColorStop() {} } },
        fillRect() {},
        getImageData() { return { data: [0, 0, 0, 255] } },
      }
    },
  }
}

function loadComponent({ stored = {}, fetch: fetchFixture } = {}) {
  const values = new Map([
    ['dsh.worktable.updateCheck.v1', '0'],
    ['dsh.worktable.projects.v1', JSON.stringify({
      order: [], lastUsed: {}, hidden: [], nameOverrides: {}, iconOverrides: {}, removed: [],
      views: {}, shortcuts: [], bindings: {}, folders: {},
      layouts: [{
        id: 'popup-test-layout', title: 'Popup Test', icon: '🧱', top: null,
        main: [{ id: 'popup-test-pane', title: 'Pane', min: 200, content: null }],
        chatWidth: { default: 320, min: 240, max: 600 },
      }],
    })],
  ])
  for (const [key, value] of Object.entries(stored)) values.set(key, String(value))
  const localStorage = {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  }
  const body = fakeElement('body')
  const head = fakeElement('head')
  const document = {
    body, head,
    documentElement: fakeElement('html'),
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: (tag) => fakeElement(tag),
    addEventListener() {},
    removeEventListener() {},
  }
  const window = {
    innerWidth: 1280,
    innerHeight: 900,
    localStorage,
    document,
    __ModuleLoader__: { load: (definition) => { window.captured = definition } },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    setTimeout: () => 1,
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    open() {},
  }
  const hooks = makeHooks()
  const jsxRuntime = { Fragment, jsx, jsxs: jsx }
  const sandbox = {
    window, document, localStorage,
    self: window,
    location: { href: 'http://localhost/', protocol: 'http:' },
    navigator: { userAgent: 'node popup regression', platform: 'Win32', language: 'en-US' },
    console,
    atob,
    btoa,
    fetch: fetchFixture ?? (async () => ({ ok: false, status: 404, json: async () => ({}) })),
    setTimeout: window.setTimeout,
    clearTimeout: window.clearTimeout,
    setInterval: window.setInterval,
    clearInterval: window.clearInterval,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    MutationObserver: class { observe() {} disconnect() {} },
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
    IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail } },
    URL, Blob, AbortController,
    indexedDB: undefined,
  }
  createContext(sandbox)
  // Expose existing bundle locals in memory only; the delivered module stays unchanged.
  const footer = 'return module.exports; } });'
  assert(source.split(footer).length === 2, 'client bundle footer must be unique')
  const instrumented = source.replace(footer,
    'Object.defineProperty(module.exports, "__sidebarTest", { value: Object.freeze({ zh, en, css, sessionNotifyState }) });\n' + footer)
  runInNewContext(instrumented, sandbox, { filename: BUNDLE, timeout: 20000 })
  assert(typeof window.captured?.factory === 'function', 'client bundle did not register a factory')
  const requireExternal = (id) => {
    if (id === 'react') return hooks.React
    if (id === 'react/jsx-runtime') return jsxRuntime
    if (id === 'react-dom') return { createPortal: (child) => child }
    if (id === 'scheduler') return {}
    throw new Error('unexpected external module: ' + id)
  }
  const exports = window.captured.factory(requireExternal)
  assert(typeof exports.WorktableSection === 'function', 'bundle did not export WorktableSection')
  return { component: exports.WorktableSection, hooks, window, values, sidebarTest: exports.__sidebarTest, apply: exports.apply }
}

function walk(node, predicate, out = []) {
  if (Array.isArray(node)) { for (const child of node) walk(child, predicate, out); return out }
  if (!node || typeof node !== 'object') return out
  if (typeof node.type !== 'undefined' && predicate(node)) out.push(node)
  walk(node.props?.children, predicate, out)
  return out
}

const classHas = (node, name) => String(node.props?.className ?? '').split(/\s+/).includes(name)
const byClass = (tree, name) => walk(tree, (node) => classHas(node, name))
const click = (node, rect = fakeElement()) => {
  assert(typeof node?.props?.onClick === 'function', 'target has no onClick handler')
  node.props.onClick({ currentTarget: rect, target: rect, stopPropagation() {}, preventDefault() {} })
}

async function main() {
  const { component, hooks, values } = loadComponent()
  const render = (wide) => hooks.render(component, { wide, t: (key) => key })
  let tree = render(false)
  assert(byClass(tree, 'dsh-wt_rail').length === 1, 'collapsed rail was not rendered')
  assert(byClass(tree, 'dsh-wt_add').length === 0, 'add popup unexpectedly started open')

  tree = render(true)
  click(walk(tree, (node) => node.type === 'button' && node.props?.['aria-label'] === 'menu.add')[0])
  tree = render(false)
  assert(byClass(tree, 'dsh-wt_add').length === 1, 'sidebar add did not render once in collapsed rail')
  tree = render(true)
  assert(byClass(tree, 'dsh-wt_add').length === 1, 'switching wide retained duplicate or lost add popup')
  click(byClass(tree, 'dsh-wt_popBackdrop')[0])
  tree = render(true)
  assert(byClass(tree, 'dsh-wt_add').length === 0, 'add popup backdrop did not close')

  const viewOptionsButton = walk(tree, (node) => node.type === 'button' && node.props?.['aria-label'] === 'menu.viewOptions')[0]
  assert(viewOptionsButton, 'view-options control missing in wide mode')
  click(viewOptionsButton)
  tree = render(true)
  assert(byClass(tree, 'dsh-wt_manage').length === 1, 'manage popup did not open')
  tree = render(false)
  assert(byClass(tree, 'dsh-wt_manage').length === 1, 'switching collapsed while popup open lost or duplicated the popup')
  tree = render(true)

  const layoutIcon = byClass(tree, 'dsh-wt_manageIcon').at(-1)
  assert(layoutIcon, 'layout icon control missing')
  click(layoutIcon)
  tree = render(true)
  assert(byClass(tree, 'dsh-wt_iconPop').length === 1, 'icon popup did not open once')
  const iconCell = byClass(tree, 'dsh-wt_iconCell')[1]
  assert(iconCell, 'icon choices missing')
  const chosenIcon = iconCell.props.children
  click(iconCell)
  tree = render(true)
  assert(byClass(tree, 'dsh-wt_iconPop').length === 0, 'choosing an icon did not close its popup')
  const savedProjects = JSON.parse(values.get('dsh.worktable.projects.v1'))
  assert(savedProjects.layouts[0].icon === chosenIcon, 'chosen layout icon was not persisted')

  const layoutCard = byClass(tree, 'dsh-wt_layout').at(-1)
  const bindButton = layoutCard && walk(layoutCard, (node) => classHas(node, 'dsh-wt_bindBtn'))[0]
  assert(bindButton, 'layout binding control missing')
  click(bindButton)
  tree = render(true)
  assert(byClass(tree, 'dsh-wt_bindPop').length === 1, 'binding popup did not open once')
  click(byClass(tree, 'dsh-wt_popBackdrop').at(-1))
  tree = render(true)
  assert(byClass(tree, 'dsh-wt_bindPop').length === 0, 'binding popup backdrop did not close')

  const deleteButton = walk(tree, (node) => node.type === 'button' && node.props?.title === 'manage.deleteLayout')[0]
  assert(deleteButton, 'layout delete control missing')
  click(deleteButton)
  tree = render(true)
  assert(walk(tree, (node) => node.props?.role === 'alertdialog').length === 1, 'delete confirmation did not open')
  const cancelButton = walk(tree, (node) => node.type === 'button' && node.props?.children === 'confirm.cancel')[0]
  assert(cancelButton, 'delete confirmation cancel control missing')
  click(cancelButton)
  tree = render(true)
  assert(walk(tree, (node) => node.props?.role === 'alertdialog').length === 0, 'delete confirmation did not close')

  console.log('all sidebar-popup tests passed: add, icon, binding, delete confirmation, wide/collapsed switching')
}

function testLegacyConsoleEntryRemoved() {
  const { component, hooks, values } = loadComponent()
  const storageKey = 'dsh.worktable.projects.v1'
  const saved = JSON.parse(values.get(storageKey))
  saved.bindings['wt-console'] = 'legacy-console-session'
  values.set(storageKey, JSON.stringify(saved))
  const render = (wide) => hooks.render(component, { wide, t: (key) => key })
  for (const wide of [true, false]) {
    assert(walk(render(wide), node => node.type === 'button' && node.props.title === 'console.name').length === 0,
      'the legacy saved binding revived the console entry')
  }
}

function testSidebarStatusPresentation() {
  for (const [language, ended] of [['zh', '本轮已结束'], ['en', 'Run ended']]) {
    const { sidebarTest: api } = loadComponent()
    const dictionary = api[language]
    const tip = dictionary['bind.tipDone']
    assert(tip.includes(language === 'zh' ? ended : 'run ended'), language + ' sidebar tip does not describe a run ending')
    assert(!/已完成|成功|completed|success/i.test(tip), language + ' sidebar tip still claims success')

    const rule = (selector) => {
      const start = api.css.indexOf(selector + '{')
      assert(start >= 0, 'missing bundled CSS rule: ' + selector)
      return api.css.slice(start + selector.length + 1, api.css.indexOf('}', start))
    }
    // 侧栏状态小灯（用户 2026-11-19 定案）：运行蓝 / 完成绿 / 需要判断黄
    assert(rule('.dsh-wt_bindBtn[data-bound=need]').includes('#e0a100'), 'sidebar pending color changed')
    assert(rule('.dsh-wt_bindBtn[data-bound=busy]').includes('#3b82f6'), 'sidebar working color changed')
    assert(rule('.dsh-wt_bindBtn[data-bound=done]').includes('#22a35a'), 'sidebar done color changed')
    assert(api.sessionNotifyState({ running: true, completed: true }) === null, 'stale end must not hide a running sidebar session')
    assert(api.sessionNotifyState({ running: true, completed: true, pendingInteraction: { key: 'fixture' } }) === 'need', 'pending must remain first')
    assert(api.sessionNotifyState({ running: false, completed: true }) === 'done', 'run ending lost its existing ack kind')
  }
  console.log('sidebar status presentation tests passed')
}

async function testOfflinePresentation() {
  let requests = 0
  const { component, hooks } = loadComponent({
    stored: { 'dsh.worktable.updateCheck.v1': '1' },
    fetch: async (url) => {
      if (!url.startsWith('/api/worktable/')) requests++
      return { ok: false, status: 404 }
    },
  })
  const render = () => hooks.render(component, { wide: true, t: key => key })
  let tree = render()
  click(walk(tree, node => node.type === 'button' && node.props?.['aria-label'] === 'menu.viewOptions')[0])
  tree = render()
  await new Promise(setImmediate)
  assert(requests === 0, 'opening the drawer requested an external endpoint')
  assert(byClass(tree, 'dsh-wt_updateCard').length === 0, 'drawer retained update controls')
  assert(byClass(tree, 'dsh-wt_updateBadge').length === 0, 'drawer retained an update badge')
}

function testPublishedDrawer() {
  const { apply, hooks, values } = loadComponent()
  values.set('dsh.worktable.order.v1', JSON.stringify(['zx-office/docs']))
  const panels = new Map()
  let footer
  let activePanelId = null
  const listeners = new Set()
  const panelListeners = new Set()
  const services = new Map()
  const projectsKey = 'dsh.worktable.projects.v1'
  const storedProjects = values.get(projectsKey)
  apply({
    effect: (setup) => setup(),
    provide(name, service) {
      services.set(name, service)
      return () => services.delete(name)
    },
    slots: {
      entries: name => name === 'main' ? [...panels.keys()].map(key => ({ options: { key } })) : [],
      subscribe(name, listener) {
        if (name === 'main') panelListeners.add(listener)
        return () => panelListeners.delete(listener)
      },
      inject: (_name, register) => register(),
      register(options, component) {
        if (options.name === 'main') panels.set(options.key, component)
        if (options.name === 'sidebar.footer.action') footer = component
      },
    },
    layout: {
      panelInfo: {
        getSnapshot: () => ({ activePanelId }),
        subscribe: (listener) => {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
      },
      selectPanel(id, options) {
        assert(id === null || panels.has(id), 'drawer selected an unregistered panel')
        assert((options?.collapseSidebar === true) === (id !== null), 'unexpected sidebar preference for ' + id)
        activePanelId = id
        for (const listener of listeners) listener()
      },
    },
  })
  const render = (wide) => hooks.render(footer, { wide, t: (key) => key })
  const nav = (tree) => walk(tree, (node) => node.type === 'nav')[0]
  const toggle = (tree) => walk(tree, (node) => node.type === 'button' && typeof node.props['aria-expanded'] === 'boolean')[0]
  const buttons = (wide) => walk(nav(render(wide)), (node) => node.type === 'button')
  assert(!panels.has('wt-console'), 'The legacy console must not register a main panel')
  for (const wide of [true, false]) {
    assert(buttons(wide).length === 1, 'drawer must show only the published sample')
    click(buttons(wide)[0])
    assert(activePanelId === 'wt-development-sample', 'sample worktable did not open')
    click(buttons(wide)[0])
    assert(activePanelId === null, 'active sample shortcut did not return to the conversation')
  }
  click(buttons(true)[0])
  const opened = render(true)
  const trigger = toggle(opened)
  assert(trigger?.props['aria-expanded'] === true, 'worktable must start expanded')
  assert(nav(opened).props.id && trigger.props['aria-controls'] === nav(opened).props.id, 'toggle must identify its list')
  click(trigger)
  const folded = render(true)
  assert(toggle(folded).props['aria-expanded'] === false && nav(folded).props.hidden, 'folding must hide the expanded sidebar list')
  assert(activePanelId === 'wt-development-sample', 'folding changed the active main panel')
  assert(values.get('dsh.worktable.publishedDrawer.collapsed.v1') === '1', 'folding was not saved')
  assert(!nav(render(false)).props.hidden, 'the icon rail lost its direct shortcuts')
  click(toggle(render(true)))
  const reopened = render(true)
  assert(toggle(reopened).props['aria-expanded'] === true && !nav(reopened).props.hidden, 'expanding did not restore the list')
  assert(!values.has('dsh.worktable.publishedDrawer.collapsed.v1'), 'expanding did not clear the fold preference')
  click(buttons(false)[0])
  assert(activePanelId === null, 'active sample shortcut did not return to the conversation')
  const workbenchId = 'zx-visual-workbench'
  const publish = () => { for (const listener of panelListeners) listener() }
  assert(!panels.has(workbenchId), 'Worktable declared someone else’s main panel')
  panels.set(workbenchId, () => null)
  publish()
  for (const wide of [true, false]) {
    const launcher = buttons(wide).find(button => button.props.title === 'published.visual.name')
    assert(launcher !== undefined, 'registered visual workbench is missing from the drawer')
    const colors = walk(launcher, node => node.type === 'rect').map(rect => rect.props.fill)
    assert(colors.join(',') === '#2879ef,#00b6a5,#00c653,#ff9d00', 'visual workbench did not restore its original four-color glyph')
    assert(buttons(wide).every(button => byClass(button, 'dsh-wt_publishedIcon').length === 1), 'published worktables need one shared icon column')
    click(launcher)
    assert(activePanelId === workbenchId, 'visual workbench did not open its host panel')
    assert(buttons(wide).find(button => button.props.title === 'published.visual.name').props['aria-pressed'] === true, 'drawer did not highlight the active workbench')
    click(buttons(wide).find(button => button.props.title === 'published.visual.name'))
    assert(activePanelId === null, 'active visual shortcut did not return to the conversation')
  }
  const sample = hooks.render(panels.get('wt-development-sample'), { t: key => key })
  click(byClass(hooks.render(sample.type, sample.props), 'dsh-wt_publishedBack')[0])
  assert(activePanelId === null, 'published sample back button must return to the conversation')
  assert(services.get('worktableDrawer')?.hasPanel(workbenchId) === true, 'sidebar has no native workbench drawer capability')
  const codeId = 'zx-code-workbench'
  assert(services.get('worktableDrawer')?.hasPanel(codeId) === true, 'sidebar does not advertise code workbench support')
  assert(buttons(true).length === 2, 'code launcher appeared while only the visual plugin was enabled')
  panels.set(codeId, () => null)
  publish()
  assert(buttons(true).length === 3, 'both worktables must share the drawer')
  panels.delete(workbenchId)
  publish()
  for (const wide of [true, false]) {
    const registered = buttons(wide)
    assert(registered.length === 2, 'only the personal and code worktables should appear')
    const [launcher] = registered.filter(button => button.props.title === 'published.code.name')
    assert(launcher !== undefined, 'the code launcher depends on the visual workbench')
    const [mark] = walk(launcher, node => node.type === 'svg')
    assert(mark?.props['aria-hidden'] && mark.props.width === 20 && mark.props.height === 20,
      'both drawer sizes need a fixed-size code mark independent of font metrics')
    assert(walk(mark, node => node.type === 'path').length === 2, 'keep both code brackets and the slash')
    click(launcher)
    assert(activePanelId === codeId, 'code workbench did not open its host panel')
    click(buttons(wide).find(button => button.props.title === 'published.code.name'))
    assert(activePanelId === null, 'the code launcher did not restore the conversation')
  }
  panels.delete(codeId)
  publish()
  assert(buttons(true).length === 1, 'removed workbench left a dead drawer entry')
  panels.set('zx-office', () => null)
  publish()
  for (const wide of [true, false]) {
    assert(buttons(wide).length === 2, 'legacy document shortcut survived alongside personal and office entries')
    const office = () => buttons(wide).find(button => button.props.title === 'published.office.name')
    click(office())
    assert(activePanelId === 'zx-office', 'document entry did not open its host panel')
    click(office())
    assert(activePanelId === null, 'document entry did not restore the conversation')
  }
  assert(values.get(projectsKey) === storedProjects, 'published drawer rewrote existing projects')
  console.log('published drawer passed: fixed catalog, panel navigation and persistent folding')
}

testPublishedDrawer()
testLegacyConsoleEntryRemoved()
await main()
testSidebarStatusPresentation()
await testOfflinePresentation()
