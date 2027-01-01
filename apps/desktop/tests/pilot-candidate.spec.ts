import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { c, x } from 'tar'
import { expect, it } from 'vitest'
import { frozenPair, buildCandidate, withCandidatePlugins } from '../scripts/pilot-candidate.ts'
import { assertOfflinePlugin } from '../scripts/prepare-package-set.ts'
import { assertDesktopPilotPluginIdentity, resolveDesktopPilotPlugins } from '../scripts/pilot-preinstalled-plugins.ts'

it('keeps the signed-off source intact, binds the candidate to one Host and rejects substituted inputs', () => {
  const root = mkdtempSync(join(tmpdir(), 'pilot-fixture-'))
  try {
    const file = join(root, 'input.tgz')
    const pkg = join(root, 'package')
    mkdirSync(pkg)
    const plugin = { name: 'fixture', version: '1.0.0', patch: 'bundle.yml', files: [], source: root, tarball: file }
    const original = { name: plugin.name, version: plugin.version, peerDependencies: {
      '@deepseek-ai/dsh-tools': '^0.2.2', react: '^18', other: '^1',
    }, engines: { dsh: '0.2.2-rc.5' }, dsh: { bundle: { patch: 'bundle.yml' } } }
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
    expect(value.peerDependencies).toEqual({ '@deepseek-ai/dsh-tools': target, react: '19.3.1', other: '^1' })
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

it('excludes retired memory plugins from defaults, custom manifests and renamed offline bundles', () => {
  const root = mkdtempSync(join(tmpdir(), 'pilot-retired-'))
  try {
    const file = join(root, 'manifest.json')
    for (const name of ['dsh-mnemon', 'dsh-mnemon-source-runtime', 'dsh-mnemon-source-documents', 'dsh-mnemon-strategy-default-three-tier']) {
      const entry = { name, version: '1.0.0', patch: 'patch.yml', directory: 'fixture', artifact: 'release/other.tgz', files: [] }
      writeFileSync(file, JSON.stringify({ schemaVersion: 1, plugins: [entry] }))
      expect(() => resolveDesktopPilotPlugins(root, { DSH_DESKTOP_PLUGINS_MANIFEST: file })).toThrow(/retired/)
      expect(() => { assertOfflinePlugin({ name }) }).toThrow(/retired/)
      expect(() => { assertOfflinePlugin({ name: 'other', dependencies: { [name]: '1.0.0' } }) }).toThrow(/retired/)
    }
    const plugins = resolveDesktopPilotPlugins(root, {})
    expect(plugins).toHaveLength(5)
    expect(JSON.stringify(plugins)).not.toMatch(/mnemon/i)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('rejects unknown Office bundles and only treats a missing first-use workspace as empty', async () => {
  const { adaptOfficeHost, adaptOfficeEngine } = await import('../scripts/pilot-candidate-office.ts')
  expect(() => adaptOfficeHost('unsupported')).toThrow(/Office/)
  expect(() => adaptOfficeEngine('unsupported')).toThrow(/Office/)
  const host = adaptOfficeHost([
    'this.host.get("sessionController").modelCatalog()',
    'p.modelCatalog()',
    'e.get("workspaceRegistry").resolveByPath($(t,"..","workspace"))',
  ].join(';'))
  expect(host.match(/get\("modelController"\)\.catalog\(\)/gu)).toHaveLength(2)
  expect(host).not.toContain('.modelCatalog()')
  expect(host).toContain('err.code === "ENOENT"')
  expect(host).toContain('throw err')
})

it('round trips Office markers and image with HTML atomically using an in-memory Electron 44 clipboard', async () => {
  const { officeClipboardSource } = await import('../scripts/pilot-candidate-office.ts')
  class Item {
    readonly types: string[]
    readonly data: Record<string, string | Blob>
    constructor(data: Record<string, string | Blob>) { this.types = Object.keys(data); this.data = data }
    async getType(type: string) { return new Blob([this.data[type]!]) }
  }
  let items: Item[] = []
  const electronDialog = {
    ClipboardItem: Item,
    clipboard: {
      read: async () => items,
      write: async (next: Item[]) => { items = next },
    },
    nativeImage: { createFromBuffer: (bytes: Buffer) => bytes, createEmpty: () => null },
  }
  const clipboard = runInNewContext(officeClipboardSource + ';zxClipboard', { Buffer, Blob, electronDialog })
  const marker = 'io.genoffice.slides.elements'
  const token = Buffer.from('local-test-token')
  await clipboard.writeBuffer(marker, token)
  expect(await clipboard.readBuffer(marker)).toEqual(token)
  expect(await clipboard.readImage()).toBeNull()
  const image = Buffer.from([137, 80, 78, 71])
  await clipboard.write({ image: { toPNG: () => image }, html: '<img alt="测试">' })
  expect(items).toHaveLength(1)
  expect(await clipboard.readImage()).toEqual(image)
  expect(await clipboard.readHTML()).toBe('<img alt="测试">')
  expect(await clipboard.readBuffer(marker)).toHaveLength(0)
})

it('keeps Office 0.21.8 creation disabled until both the lookup and editor are ready', async () => {
  const { adaptOfficeHome } = await import('../scripts/pilot-candidate-office.ts')
  const props = adaptOfficeHome('({\n        drafts,\n        ready,\n        busy,\n})')
  const enabled = (ready: boolean, engine: boolean, problem = '') => runInNewContext(props, {
    ready, drafts: [], busy: false, views: { docs: { state: { ready: engine }, problem } },
  }).ready
  expect(enabled(true, false)).toBe(false)
  expect(enabled(true, true, 'offline')).toBe(false)
  expect(enabled(false, true)).toBe(false)
  expect(enabled(true, true)).toBe(true)
  expect(() => adaptOfficeHome('changed')).toThrow(/Office/)
})

it('uses the Desktop employee icon only for the frozen Office homepage', async () => {
  const { adaptOfficeBrand } = await import('../scripts/pilot-candidate-office.ts')
  const icon = readFileSync(new URL('../resources/dce-harness/icon.png', import.meta.url)).toString('base64')
  const prefix = '// src/assets/icon.png\nvar icon_default = "data:image/png;base64,'
  const template = 'var template = "data:image/png;base64,QUJD";'
  const input = prefix + 'QUJD";'
  expect(adaptOfficeBrand(template + input)).toBe(template + prefix + icon + '";')
  expect(() => adaptOfficeBrand(template)).toThrow(/Office/)
  expect(() => adaptOfficeBrand(input + input)).toThrow(/Office/)
})

it('brands the two frozen editor titles and refuses missing or duplicate bindings', async () => {
  const { adaptOfficeTitle } = await import('../scripts/pilot-candidate-office.ts')
  const sheets = '<title>GenOffice Sheets</title>'
  expect(adaptOfficeTitle(sheets, 'sheets')).toBe('<title>智询表格</title>')
  expect(adaptOfficeTitle('<title>GenOffice Slides</title>', 'slides')).toBe('<title>智询演示</title>')
  expect(() => adaptOfficeTitle(sheets, 'slides')).toThrow(/title/)
  expect(() => adaptOfficeTitle(sheets + sheets, 'sheets')).toThrow(/title/)
})

it('rejects a Web Office archive even when both hosts use the same RC2 runtime', () => {
  const plugin = { name: 'zx-office', version: '0.30.32', patch: 'cordis.patch.yml',
    files: ['cordis.patch.yml'], source: 'office', tarball: 'office.tgz' }
  const manifest = { name: plugin.name, version: plugin.version, engines: { dsh: '0.3.0-rc.2' },
    dsh: { bundle: { patch: './cordis.patch.yml' } } }
  const check = (zhixunHost: string, entry: string) => assertDesktopPilotPluginIdentity(
    plugin, { ...manifest, zhixunHost, exports: { '.': entry } }, '0.3.0-rc.2')
  expect(() => check('desktop', './dist/index.js')).not.toThrow()
  expect(() => check('web', './lib/index.js')).toThrow()
  expect(() => check('desktop', './lib/index.js')).toThrow()
})
