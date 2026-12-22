import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { c, x } from 'tar'
import { expect, it } from 'vitest'
import { frozenPair, buildCandidate, withCandidatePlugins } from '../scripts/pilot-candidate.ts'
import { assertDesktopPilotPluginIdentity } from '../scripts/pilot-preinstalled-plugins.ts'

it('keeps the signed-off source intact, binds the candidate to one Host and rejects substituted inputs', () => {
  const root = mkdtempSync(join(tmpdir(), 'pilot-fixture-'))
  try {
    const file = join(root, 'input.tgz')
    const pkg = join(root, 'package')
    mkdirSync(pkg)
    const plugin = { name: 'fixture', version: '1.0.0', patch: 'bundle.yml', files: [], source: root, tarball: file }
    const original = { name: plugin.name, version: plugin.version, engines: { dsh: '0.2.2-rc.5' }, dsh: { bundle: { patch: 'bundle.yml' } } }
    writeFileSync(join(pkg, 'package.json'), JSON.stringify(original))
    writeFileSync(join(pkg, 'client.js'), 'export const value = 1')
    c({ cwd: root, file, sync: true, gzip: true }, ['package'])
    expect(() => withCandidatePlugins([plugin], () => {})).toThrow(/SHA256/)
    const custom = { custom: true }
    withCandidatePlugins([plugin], prepared => expect(prepared).toEqual([plugin]), custom)
    const fake = { ...plugin, name: 'zx-office', version: '0.21.8' }
    expect(() => withCandidatePlugins([fake], () => {}, custom)).toThrow(/SHA256/)
    const bytes = readFileSync(file)
    const hash = createHash('sha256').update(bytes).digest('hex')
    const target = '0.3.0-rc.2'
    expect(() => assertDesktopPilotPluginIdentity(plugin, original, target)).toThrow()
    expect(() => buildCandidate(plugin, root, '0'.repeat(64))).toThrow(/SHA256/)
    const result = buildCandidate(plugin, root, hash)
    expect(readFileSync(file)).toEqual(bytes)
    const out = join(root, 'out')
    mkdirSync(out)
    x({ file: result.tarball, cwd: out, sync: true })
    const value = JSON.parse(readFileSync(join(out, 'package/package.json'), 'utf8'))
    expect(readFileSync(join(out, 'package/client.js'), 'utf8')).toEqual('export const value = 1')
    expect(() => assertDesktopPilotPluginIdentity(plugin, value, target)).not.toThrow()
    expect(() => assertDesktopPilotPluginIdentity(plugin, value, '0.3.0-rc.3')).toThrow()
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('keeps the development pair separate from approved installer inputs', () => {
  const original = [
    { name: 'zx-office', version: '0.21.8', artifact: 'release/zx-office-0.21.8.tgz' },
    { name: 'dsh-worktable', version: '0.1.12', artifact: 'release/dsh-worktable-0.1.12.tgz' },
    { name: 'fixture', version: '1', artifact: 'fixture.tgz' },
  ]
  const selected = frozenPair(original)
  expect(selected.map(item => item.artifact)).toEqual([
    'release/zx-office-0.30.0.tgz', 'release/dsh-worktable-0.1.13.tgz', 'fixture.tgz',
  ])
  expect(original.map(item => item.version)).toEqual(['0.21.8', '0.1.12', '1'])
  expect(() => frozenPair(original.slice(1))).toThrow(/incomplete/)
})
