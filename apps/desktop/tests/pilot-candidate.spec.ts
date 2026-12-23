import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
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

it('adapts the Mnemon root and orders memory instructions only on verified legacy shapes', () => {
  const root = mkdtempSync(join(tmpdir(), 'pilot-mnemon-'))
  try {
    const file = join(root, 'memory.tgz')
    const pkg = join(root, 'package')
    mkdirSync(join(pkg, 'dist'), { recursive: true })
    const plugin = { name: 'dsh-mnemon', version: '0.5.45', patch: 'cordis.patch.yml', files: [], source: root, tarball: file }
    const original = { name: plugin.name, version: plugin.version, engines: { dsh: '0.2.2-rc.5' } }
    writeFileSync(join(pkg, 'package.json'), JSON.stringify(original))
    const prepare = (body: string) => {
      writeFileSync(join(pkg, 'dist/index.js'), 'import { Context } from "@deepseek-ai/cordis";\n' + body)
      c({ cwd: root, file, sync: true, gzip: true }, ['package'])
      return buildCandidate(plugin, root, createHash('sha256').update(readFileSync(file)).digest('hex'))
    }
    expect(() => prepare('const root = ctx;')).toThrow(/Mnemon Cordis root/)
    const rootAccess = 'const root = ctx.root ?? ctx;'
    const memory = readFileSync(new URL('../../../plugin-project/zx-mnemon/src/index.js', import.meta.url), 'utf8')
    const guidance = memory.slice(memory.indexOf('function applyMemoryViewGuidance('), memory.indexOf('function registerGuidance('))
    const input = [rootAccess, guidance, 'function registerGuidance() {}'].join('\n')
    expect(() => prepare(rootAccess)).toThrow(/Mnemon prompt/)
    expect(() => prepare(input.replace('name: STRATEGY_SECTION_NAME,', 'name: "unknown",'))).toThrow(/Mnemon prompt/)
    expect(() => prepare(input.replace('name: GUIDANCE_SECTION_NAME,', 'name: GUIDANCE_SECTION_NAME, order: 3,'))).toThrow(/Mnemon prompt/)
    const candidate = prepare(input)
    const out = join(root, 'out')
    mkdirSync(out)
    x({ file: candidate.tarball, cwd: out, sync: true })
    const js = readFileSync(join(out, 'package/dist/index.js'), 'utf8')
    expect(js).toContain('const root = ctx[Context.root];')
    const source = js.slice(js.indexOf('function applyMemoryViewGuidance('), js.indexOf('function registerGuidance('))
    const apply = runInNewContext(source + ';applyMemoryViewGuidance', {
      SNAPSHOT_GUIDANCE: 'history', GUIDANCE_SECTION_NAME: 'mnemon:routing', STRATEGY_SECTION_NAME: 'mnemon:strategy',
      withoutMemoryViewContext: (assembly: unknown) => assembly,
    }) as (assembly: { sections: { name: string; order: number; text: string }[] },
      view: { guidance?: { system: string } } | undefined, routing: boolean) => typeof assembly
    const initial = { sections: [{ name: 'host', order: 10, text: 'host' }] }
    const view = { guidance: { system: 'policy' } }
    const full = apply(initial, view, true)
    expect(full.sections.map(s => [s.name, s.order])).toEqual([
      ['host', 10], ['mnemon:snapshot-history', 148], ['mnemon:strategy', 149], ['mnemon:routing', 150],
    ])
    expect(apply(full, view, true).sections).toEqual(full.sections)
    expect(apply(initial, {}, false).sections.map(s => s.name)).toEqual(['host', 'mnemon:snapshot-history'])
    expect(apply(initial, undefined, true).sections).toEqual(initial.sections)
    expect(JSON.parse(JSON.stringify(full))).toEqual(full)
    expect(readFileSync(join(pkg, 'dist/index.js'), 'utf8')).toContain(guidance)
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
