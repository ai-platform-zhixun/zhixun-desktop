import assert from 'node:assert/strict'
import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { readSelection, writeSelection } from '../src/installed-selection.ts'

test('a disabled selection and an empty selection survive restart without legacy recovery', async context => {
  const parent = fileURLToPath(new URL('../../../apps/desktop/.desktop-build/test-temp/', import.meta.url))
  await mkdir(parent, { recursive: true })
  const root = await realpath(parent)
  const directory = await mkdtemp(join(root, 'market-selection-'))
  context.after(async () => {
    const target = await realpath(directory)
    assert.equal(dirname(target), root)
    assert.ok(basename(target).startsWith('market-selection-'))
    await rm(target, { recursive: true })
  })
  assert.equal(await readSelection(directory), undefined)
  const state = new Map([['example', { key: 'a'.repeat(64), enabled: false }]])
  await writeSelection(directory, state)
  assert.deepEqual(await readSelection(directory), state)
  await writeSelection(directory, new Map())
  assert.deepEqual(await readSelection(directory), new Map())
})
