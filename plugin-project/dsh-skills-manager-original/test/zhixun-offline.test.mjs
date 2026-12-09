import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import * as React from 'react'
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

async function loadClient() {
  let definition
  const source = await readFile(new URL('../dist/client.js', import.meta.url), 'utf8')
  new Function('window', source)({ __ModuleLoader__: { load(value) { definition = value } } })
  return definition.factory(id => {
    if (id === 'react') return React
    if (id === 'react/jsx-runtime') return { jsx: React.createElement, jsxs: React.createElement, Fragment: React.Fragment }
    if (id.startsWith('react-dom') || id === '@deepseek-ai/dsh-client-ui-primitives') return {}
    throw new Error('Unexpected client dependency: ' + id)
  })
}

test("资源中心挂载已有技能面板并在卸载后恢复侧栏入口", async () => {
  const client = await loadClient()
  const catalogSlot = "zhixun.resourceHub.skills.catalog";
  const managementSlot = "zhixun.resourceHub.skills.manage";
  const declarations = new Map();
  const registrations = new Map();
  const disposeEffects = [];
  const t = key => client.DICT.zh[key] || key;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ ok: true, data: { location: "both" } });

  try {
    client.apply({
      locale: { register: () => () => {}, bind: () => t },
      effect(effect) {
        const dispose = effect();
        if (typeof dispose === "function") disposeEffects.unshift(dispose);
      },
      slots: {
        inject(name, callback) {
          declarations.set(name, callback);
          return () => declarations.delete(name);
        },
        register(meta, render) {
          registrations.set(meta.name, { meta, render });
          return () => registrations.delete(meta.name);
        },
      },
    });
    declarations.get("sidebar.panellist")();
    assert.ok(registrations.has("sidebar.panellist"));
    const originalRoute = registrations.get("main");
    assert.equal(originalRoute.meta.key, "skills-manager");

    const releaseCatalog = declarations.get(catalogSlot)();
    const releaseManagement = declarations.get(managementSlot)();
    assert.equal(registrations.has("sidebar.panellist"), false);
    assert.equal(registrations.get("main"), originalRoute);
    const enterpriseCatalog = { items: [{ id: 'approved@1.0.0', name: 'approved', title: 'Approved', description: '', category: 'Office' }],
      revision: 1, unavailable: false, open() {} };
    for (const slot of [catalogSlot, managementSlot]) {
      const { meta, render } = registrations.get(slot);
      assert.equal(meta.locale, "skills-manager");
      const close = () => {};
      const embedded = render({ t, close, ...(slot === catalogSlot ? { enterpriseCatalog } : {}) });
      assert.equal(embedded.props.embedded, true);
      assert.equal(embedded.props.close, close);
      if (slot === catalogSlot) assert.equal(embedded.props.enterpriseCatalog, enterpriseCatalog);
    }

    releaseManagement();
    releaseCatalog();
    assert.equal(registrations.has(catalogSlot), false);
    assert.equal(registrations.has(managementSlot), false);
    assert.equal(registrations.get("sidebar.panellist").meta.id, "skills-manager");
  } finally {
    for (const dispose of disposeEffects) dispose();
    globalThis.fetch = originalFetch;
  }
});
