import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { create } from 'tar'
import { marketRoutes } from '../../../../zhixun-server/packages/protocol/src/protocol.ts'
import { unpackMarketArchive } from '../src/managed-archive.ts'

test('the approved archive carries its private dependency and uses the exact declared identity', async t => {
  const parent = await realpath(tmpdir())
  const directory = await mkdtemp(join(parent, 'zx-market-archive-test-'))
  t.after(async () => {
    const resolved = await realpath(directory)
    assert.equal(dirname(resolved), parent)
    await rm(resolved, { recursive: true, maxRetries: 3 })
  })
  const source = join(directory, 'package')
  const dependency = join(source, 'node_modules', 'probe-dependency')
  await mkdir(dependency, { recursive: true })
  await Promise.all([
    writeFile(join(source, 'package.json'), JSON.stringify({ name: 'zx-probe', version: '1.0.0', main: './index.js',
      dependencies: { 'probe-dependency': '1.0.0' }, dsh: { bundle: { patch: './cordis.patch.yml' } } })),
    writeFile(join(source, 'index.js'), 'export function apply() {}'),
    writeFile(join(source, 'cordis.patch.yml'), '- insert:\n    - id: zx-probe\n      name: zx-probe\n'),
    writeFile(join(dependency, 'package.json'), JSON.stringify({ name: 'probe-dependency', version: '1.0.0' })),
  ])
  const archive = join(directory, 'probe.tgz')
  await create({ cwd: directory, file: archive, gzip: true }, ['package'])
  const bytes = await readFile(archive)
  const release = { id: 'probe', version: '1.0.0', packageName: 'zx-probe', name: 'Probe', description: '', artifact: {
    sha256: createHash('sha256').update(bytes).digest('hex'), size: bytes.byteLength, downloadPath: marketRoutes.artifact('probe', '1.0.0'),
  } }
  const output = await mkdir(join(directory, 'unpacked'), { recursive: true })
  assert.ok(output)
  const unpacked = await unpackMarketArchive(bytes, output, release)
  assert.equal(await readFile(unpacked.entry, 'utf8'), 'export function apply() {}')
  assert.equal(JSON.parse(await readFile(join(output, 'package', 'node_modules', 'probe-dependency', 'package.json'), 'utf8')).name, 'probe-dependency')

  const other = await mkdir(join(directory, 'mismatch'), { recursive: true })
  assert.ok(other)
  await assert.rejects(unpackMarketArchive(bytes, other, { ...release, version: '2.0.0' }), /name or version/)
  await assert.rejects(unpackMarketArchive(Buffer.from('mismatch'), other, release), /does not match/)
})
