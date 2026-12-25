import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

void test('default Windows pilot packages the integrated workspace and keeps the explicit standard command', () => {
  const { scripts } = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'))
  assert.match(scripts['package:desktop:win:x64:pilot'], /package-windows-preview.mjs$/)
  assert.match(scripts['package:desktop:win:x64:pilot:standard'], /run package:win:x64:pilot$/)
})

void test('custom manifests stay isolated, incomplete delivery settings fail closed', async () => {
  const { mode } = await import('../../package-windows-preview.mjs')
  assert.equal(mode({}), 'integrated')
  assert.equal(mode({DSH_DESKTOP_PLUGINS_MANIFEST:'selected.json'}), 'explicit')
  assert.throws(() => mode({DSH_DESKTOP_PILOT_DELIVERY_DIR:'unsafe'}))
  assert.throws(() => mode({DSH_DESKTOP_PLUGINS_MANIFEST:''}))
})

void test('both HR pins cover all nine dimensions, the overviews and all interpretation resources', async () => {
  const { validate, pins } = await import('../../package-windows-preview.mjs')
  assert.equal(pins.views.length, 11)
  assert.equal(new Set(pins.views).size, 11)
  assert.equal(Object.keys(pins.skills).length, 21)
  for (const entry of [pins.basic, pins.portraits]) {
    assert.doesNotThrow(() => validate(entry, {...pins.skills, ...entry.files}, pins.views))
    assert.throws(() => validate(entry, {...pins.skills, ...entry.files}, pins.views.slice(1)))
    assert.throws(() => validate(entry, {...pins.skills, ...entry.files, 'dist/client.js':'stale'}, pins.views))
    assert.throws(() => validate(entry, entry.files, pins.views))
  }
})
