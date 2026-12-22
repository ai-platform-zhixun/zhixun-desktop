/**
 * Build script: compiles the host entry to ESM, bundles the client module into
 * the DSH `__ModuleLoader__` factory format, copies assets, and (with --pack)
 * produces the offline npm archive in release/.
 */

import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { echartsGLResolver } from './echarts-gl-resolver.mjs'
import { buildOfficialExamples } from './build-official-examples.mjs'

const pluginRoot = resolve(import.meta.dirname, '..')
const worktree = resolve(pluginRoot, '../..')
const { values } = parseArgs({ options: { pack: { type: 'boolean' }, esbuild: { type: 'string' },
  'prepare-sample-usage': { type: 'boolean' } } })
const esbuildPath = values.esbuild ?? join(worktree, 'node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild/lib/main.js')
if (!existsSync(esbuildPath)) {
  throw new Error('esbuild not found at ' + esbuildPath + '; pass --esbuild <main.js>')
}
const require = createRequire(import.meta.url)
const esbuild = require(esbuildPath)
const dist = join(pluginRoot, 'dist')
const external = ['react', 'react-dom', 'react/jsx-runtime', '@deepseek-ai/*']
const sheetJs = join(worktree, 'node_modules/.pnpm/xlsx@https+++cdn.sheetjs.com+xlsx-0.20.3+xlsx-0.20.3.tgz/node_modules/xlsx')
if (!existsSync(join(sheetJs, 'xlsx.mjs'))) throw new Error('Workspace SheetJS 0.20.3 is required to build the offline spreadsheet reader')

rmSync(dist, { recursive: true, force: true })
mkdirSync(dist, { recursive: true })

await esbuild.build({
  entryPoints: [join(sheetJs, 'xlsx.mjs')],
  outfile: join(dist, 'spreadsheet.js'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  minify: true,
})

await esbuild.build({
  entryPoints: [join(pluginRoot, 'src/index.ts')],
  outfile: join(dist, 'index.js'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  external,
  loader: { '.md': 'text' },
  plugins: [{
    name: 'desktop-host-imports',
    setup(build) {
      // The bundled atomic writer imports HarnessError. Use its identical public re-export
      // from the declared Host peer, since the CLI does not expose dsh-error directly.
      build.onResolve({ filter: /^@deepseek-ai\/dsh-error$/ }, () => ({
        path: '@deepseek-ai/dsh-llm', external: true,
      }))
      build.onResolve({ filter: /^xlsx$/ }, () => ({ path: './spreadsheet.js', external: true }))
    },
  }],
  treeShaking: true,
  logLevel: 'warning',
})

const client = await esbuild.build({
  entryPoints: [join(pluginRoot, 'src/client.ts')],
  write: false,
  bundle: true,
  platform: 'browser',
  format: 'cjs',
  target: 'es2022',
  jsx: 'automatic',
  external,
  treeShaking: true,
  minifySyntax: true,
  minifyWhitespace: true,
  legalComments: 'none',
  loader: { '.css': 'text' },
  plugins: [echartsGLResolver],
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'warning',
})
const code = client.outputFiles[0].text
const wrapped = [
  'window.__ModuleLoader__.load({',
  "  id: 'zx-visual-workbench',",
  '  factory(require) {',
  '    var module = { exports: {} };',
  '    var exports = module.exports;',
  code,
  '    return module.exports;',
  '  },',
  '});',
].join('\n')
writeFileSync(join(dist, 'client.js'), wrapped)

cpSync(join(pluginRoot, 'src/assets'), join(dist, 'assets'), { recursive: true })
mkdirSync(join(dist, 'assets', 'licenses'), { recursive: true })
cpSync(join(sheetJs, 'LICENSE'), join(dist, 'assets', 'licenses', 'sheetjs-LICENSE.txt'))
const echartsManifest = require.resolve('echarts/package.json')
const resolveChartDependency = createRequire(echartsManifest).resolve
for (const [source, name] of [
  [join(dirname(echartsManifest), 'LICENSE'), 'echarts-LICENSE.txt'],
  [join(dirname(echartsManifest), 'NOTICE'), 'echarts-NOTICE.txt'],
  [join(dirname(echartsManifest), 'licenses', 'LICENSE-d3'), 'echarts-d3-LICENSE.txt'],
  [join(dirname(require.resolve('echarts-gl/package.json')), 'LICENSE'), 'echarts-gl-LICENSE.txt'],
  [join(dirname(require.resolve('claygl/package.json')), 'LICENSE'), 'claygl-LICENSE.txt'],
  [join(dirname(resolveChartDependency('zrender/package.json')), 'LICENSE'), 'zrender-LICENSE.txt'],
  [join(dirname(resolveChartDependency('tslib')), 'LICENSE.txt'), 'tslib-LICENSE.txt'],
  [join(dirname(resolveChartDependency('tslib')), 'CopyrightNotice.txt'), 'tslib-CopyrightNotice.txt'],
]) {
  cpSync(source, join(dist, 'assets', 'licenses', name))
}
await buildOfficialExamples({ pluginRoot, dist, esbuild, require })

// Derive tool-visible fields and presets from the same registry that renders the canvas.
const catalogWork = mkdtempSync(join(dist, '.catalog-'))
try {
  const catalogEntry = join(catalogWork, 'registry.cjs')
  await esbuild.build({
    stdin: {
      contents: `
        export { registry } from './src/client/registry/index.ts'
        export { draftComponentVariants, galleryComponentCategories, galleryVariantPreview } from './src/client/app/galleryComponentCatalog.ts'
        export { findGallerySampleUsage, gallerySampleLinks } from './src/client/app/gallerySampleUsage.ts'
        export { getDraftComponentGuidance, hasDraftComponentGuidance } from './src/shared/draftComponentGuidance.ts'
      `,
      resolveDir: pluginRoot,
    },
    outfile: catalogEntry,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    jsx: 'automatic',
    plugins: [echartsGLResolver],
    alias: { react: join(worktree, 'node_modules/.pnpm/node_modules/react') },
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  const { registry, draftComponentVariants, galleryComponentCategories, galleryVariantPreview, findGallerySampleUsage, gallerySampleLinks,
    getDraftComponentGuidance, hasDraftComponentGuidance } = createRequire(import.meta.url)(catalogEntry)
  const entries = registry.all().map(component => {
    if (!hasDraftComponentGuidance(component.id)) throw new Error('Missing draft guidance for ' + component.id)
    return {
      id: component.id, kind: component.kind, name: component.name, description: component.description,
      fields: component.fields, events: component.events, version: component.version,
      suggestedMapping: component.sample().mapping,
      propsSchema: component.propsSchema, styleSchema: component.styleSchema,
      keywords: component.keywords, draftGuidance: getDraftComponentGuidance(component.id), draftVariants: draftComponentVariants(component.id),
    }
  })
  const registeredIds = new Set(entries.map(component => component.id))
  for (const component of entries) {
    if (new Set(component.draftVariants.map(variant => variant.id)).size !== component.draftVariants.length) {
      throw new Error('Duplicate variant ID: ' + component.id)
    }
    const fieldKeys = new Set(component.fields.map(field => field.key))
    for (const { id, guidance } of [{ id: component.id, guidance: component.draftGuidance },
      ...component.draftVariants.map(variant => ({ id: component.id + ':' + variant.id, guidance: variant.guidance }))]) {
      for (const copy of [guidance.question, guidance.conditions, guidance.limits, guidance.example]) {
        if (!copy?.zh.trim() || !copy.en.trim()) throw new Error('Incomplete selection guidance: ' + id)
      }
      for (const key of [...guidance.usage?.hiddenFields ?? [], ...guidance.usage?.requiredForVariant ?? []]) {
        if (!fieldKeys.has(key)) throw new Error(`Unknown selection field: ${id} · ${key}`)
      }
      for (const alternative of guidance.alternatives) {
        if (!registeredIds.has(alternative)) throw new Error(`Unknown alternative: ${id} · ${alternative}`)
      }
    }
  }
  const gallery = new Map(galleryComponentCategories.flatMap(group => group.components)
    .map(entry => [`${entry.id}:${entry.variant ?? ''}`, entry]))
  const documented = new Set()
  for (const [key, entry] of gallery) {
    const { previewConfig } = galleryVariantPreview(entry.definition, entry.values ?? {})
    const guidance = getDraftComponentGuidance(entry.id, previewConfig)
    const usage = guidance.usage
    for (const copy of [guidance.question, guidance.conditions, guidance.limits, guidance.example, usage?.bindingNote]) {
      if (!copy?.zh.trim() || !copy.en.trim()) throw new Error(`Incomplete gallery documentation: ${key}`)
    }
    const fieldKeys = new Set(entry.definition.fields.map(field => field.key))
    for (const field of [...usage.hiddenFields ?? [], ...usage.requiredForVariant ?? []]) {
      if (!fieldKeys.has(field)) throw new Error(`Unknown field in gallery documentation: ${key} · ${field}`)
    }
    documented.add(entry.id)
  }
  const vendor = join(pluginRoot, 'vendor', 'echarts-examples')
  const samples = JSON.parse(readFileSync(join(vendor, 'manifest.json'), 'utf8')).entries
  const samplesById = new Map(samples.map(sample => [sample.id, sample]))
  const sampleReferences = new Map()
  for (const id of Object.keys(gallerySampleLinks)) {
    const link = findGallerySampleUsage(id)
    const sample = samplesById.get(id)
    if (!sample || !link?.difference.zh.trim() || !link.difference.en.trim()) {
      throw new Error('Incomplete editable sample link: ' + id)
    }
    const references = sampleReferences.get(link.component.id) ?? []
    references.push({ variant: link.component.variant, title: sample.name, difference: link.difference })
    sampleReferences.set(link.component.id, references)
  }
  const sampleUsage = JSON.parse(readFileSync(join(vendor, 'sample-usage.json'), 'utf8'))
  const indexed = samples.length === Object.keys(sampleUsage).length && samples.every(sample => Array.isArray(sampleUsage[sample.id]))
  if (!indexed && (values.pack || !values['prepare-sample-usage'])) {
    throw new Error('Sample usage index is incomplete. Run npm run index:sample-usage with the local Chromium path.')
  }
  console.log(`Verified documentation for ${documented.size} components and ${gallery.size} gallery cards${indexed ? ` and ${samples.length} samples` : ''}. Editable sample links: ${Object.keys(gallerySampleLinks).length}.`)
  const toolCatalog = entries.map(component => ({ ...component, sampleReferences: sampleReferences.get(component.id) }))
  writeFileSync(join(dist, 'assets', 'component-catalog.json'), JSON.stringify(toolCatalog) + '\n')
} finally {
  rmSync(catalogWork, { recursive: true, force: true })
}

const manifest = JSON.parse(readFileSync(join(pluginRoot, 'package.json'), 'utf8'))
for (const [key, target] of [['main', manifest.main], ['exports./client', manifest.exports['./client']]]) {
  const file = join(pluginRoot, target)
  if (!existsSync(file)) throw new Error('manifest ' + key + ' points at a missing file: ' + target)
}

console.log('built host, client, offline spreadsheet reader and assets')
if (values.pack === true) {
  execFileSync(process.execPath, [join(pluginRoot, 'scripts/render-official-thumbnails.mjs')], {
    cwd: pluginRoot, stdio: 'inherit', windowsHide: true,
  })
  const npmCli = process.env.npm_execpath ?? join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js')
  if (!existsSync(npmCli)) throw new Error('Run npm run pack:release to supply the npm CLI')
  const release = join(pluginRoot, 'release')
  mkdirSync(release, { recursive: true })
  const pack = cwd => execFileSync(process.execPath, [npmCli, 'pack', '--offline', '--ignore-scripts', '--pack-destination', release], {
    cwd,
    stdio: 'inherit',
    windowsHide: true,
  })
  const samples = mkdtempSync(join(dist, '.sample-pack-'))
  try {
    const snapshot = join(pluginRoot, 'vendor', 'echarts-examples')
    const name = 'zx-visual-workbench-echarts-samples'
    writeFileSync(join(samples, 'package.json'), JSON.stringify({
      name, version: manifest.dependencies[name], license: 'Apache-2.0',
      description: 'GPS data for the official Apache ECharts example bundled with Visual Workbench',
      files: ['*.bin', 'LICENSE'],
    }, null, 2) + '\n')
    cpSync(join(snapshot, 'data', 'asset', 'data', 'gps'), samples, { recursive: true })
    cpSync(join(snapshot, 'LICENSE'), join(samples, 'LICENSE'))
    pack(samples)
  } finally {
    rmSync(samples, { recursive: true, force: true })
  }
  pack(pluginRoot)
  console.log('packed archive into release/')
}
