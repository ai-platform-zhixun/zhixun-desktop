import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { replaceOne } from './replace-one.mjs'
import { extractUpstream, upstreamArchiveSha256 } from './upstream.mjs'

const pluginRoot = resolve(import.meta.dirname, '..')
const worktree = resolve(pluginRoot, '../..')
const { values } = parseArgs({ options: {
  modules: { type: 'string' },
  esbuild: { type: 'string' },
  out: { type: 'string' },
} })
const buildModule = resolve(values.esbuild ?? join(worktree, 'node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild/lib/main.js'))
const esbuild = createRequire(import.meta.url)(buildModule)
const output = resolve(values.out ?? pluginRoot)
const readJson = file => JSON.parse(readFileSync(file, 'utf8'))
const writeJson = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n')
const mainManifest = readJson(join(pluginRoot, 'package.json'))
delete mainManifest.scripts
const { name: mainName, version } = mainManifest
const upstreamComponents = {
  'dsh-mnemon-source-runtime': '0.5.19',
  'dsh-mnemon-source-documents': '0.6.0',
  'dsh-mnemon-strategy-default-three-tier': '0.5.13',
}
const components = Object.fromEntries(Object.keys(upstreamComponents).map(name => [name, mainManifest.dependencies[name]]))
let preserveStage = false
const upstreamHashes = {
  'dsh-mnemon/lib/index.js': 'ff4403606a5b26d05993b4efff7dadc762b93493f8b9695a39e1732b6820f0cf',
  'dsh-mnemon/lib/client.js': 'd45883596bf80d830c29ef19353e1e70144fed560be7115d96ef07813a3acdff',
  'dsh-mnemon-strategy-default-three-tier/lib/index.js': '544537f9e49f94b7874979ca1d0cbefd1365b3a859bea162e72cc625a3493f60',
}

function verified(modules, file) {
  const input = readFileSync(join(modules, file))
  if (createHash('sha256').update(input).digest('hex') !== upstreamHashes[file]) {
    throw new Error('Pinned upstream digest mismatch: ' + file)
  }
  return input.toString('utf8').replaceAll('\r\n', '\n')
}

function* exportTargets(exports) {
  if (typeof exports === 'string') yield exports
  else if (exports !== null && typeof exports === 'object') {
    for (const value of Object.values(exports)) yield* exportTargets(value)
  }
}

function distTarget(value) {
  if (typeof value === 'string') {
    return value.replace(/^\.\/lib\//u, './dist/')
      .replace(/^\.\/(locale|presentation)\//u, './dist/assets/$1/')
  }
  if (Array.isArray(value)) return value.map(distTarget)
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, target]) => [key, distTarget(target)]))
  }
  return value
}

function publish(stage) {
  const destinations = ['dist', 'release']
  const previous = join(stage, 'previous')
  const saved = []
  const installed = []
  mkdirSync(previous)
  try {
    for (const name of destinations) {
      const directory = join(output, name)
      if (existsSync(directory)) {
        renameSync(directory, join(previous, name))
        saved.push(name)
      }
      renameSync(join(stage, name), directory)
      installed.push(name)
    }
  } catch (error) {
    try {
      for (const name of installed.reverse()) renameSync(join(output, name), join(stage, name))
      for (const name of saved.reverse()) renameSync(join(previous, name), join(output, name))
    } catch (restoreError) {
      preserveStage = true
      throw new AggregateError([error, restoreError], 'Could not restore prior Mnemon artifacts. Staging retained at ' + stage)
    }
    throw error
  }
}

if (values.out !== undefined && existsSync(output)) throw new Error('Build output already exists: ' + output)
if (existsSync(join(output, 'dist')) && !existsSync(join(output, 'dist/provenance.json'))) {
  throw new Error('Build output is not a generated Mnemon directory: ' + join(output, 'dist'))
}
mkdirSync(output, { recursive: true })
const stage = mkdtempSync(join(output, '.zx-mnemon-stage-'))
const extractedInput = join(stage, 'upstream')
const modules = values.modules === undefined ? extractedInput : resolve(values.modules)
try {
  mkdirSync(join(stage, 'release'))
  if (values.modules === undefined) {
    mkdirSync(extractedInput)
    extractUpstream(extractedInput)
  }
  for (const [name, expected] of Object.entries({ [mainName]: '0.5.44', ...upstreamComponents })) {
    const source = join(modules, name)
    const archiveFolder = join(stage, 'packages', name)
    const destination = join(archiveFolder, 'package')
    mkdirSync(destination, { recursive: true })
    const upstreamManifest = readJson(join(source, 'package.json'))
    if (upstreamManifest.name !== name || upstreamManifest.version !== expected) throw new Error('Unexpected upstream identity: ' + name)
    const library = join(destination, 'dist')
    cpSync(join(source, 'lib'), library, { recursive: true })
    let manifest
    if (name === mainName) {
      manifest = mainManifest
      for (const file of manifest.files.filter(file => file !== 'dist')) {
        cpSync(join(pluginRoot, file), join(destination, file))
      }
      cpSync(join(pluginRoot, 'src/assets'), join(library, 'assets'), { recursive: true })
      verified(modules, 'dsh-mnemon/lib/index.js')
      verified(modules, 'dsh-mnemon/lib/client.js')
      const sourceHost = readFileSync(join(pluginRoot, 'src/index.js'), 'utf8')
      const host = await esbuild.build({
        // The maintained entry imports sibling chunks from the pinned upstream release.
        stdin: { contents: sourceHost, resolveDir: join(source, 'lib'), sourcefile: 'src/index.js' },
        bundle: true, platform: 'node', format: 'esm', target: 'node24',
        absWorkingDir: modules,
        nodePaths: [modules],
        treeShaking: true, legalComments: 'inline', write: false,
        external: ['@deepseek-ai/*', 'dsh-mnemon', 'dsh-mnemon/*', 'dsh-mnemon-source-runtime/*',
          'dsh-mnemon-source-documents/*', 'dsh-mnemon-source-runtime', 'dsh-mnemon-source-documents',
          'dsh-mnemon-strategy-default-three-tier', 'zod', 'yaml', 'fflate'],
      })
      writeFileSync(join(library, 'index.js'), host.outputFiles[0].text)
      cpSync(join(pluginRoot, 'src/client.js'), join(library, 'client.js'))
      const resolution = readdirSync(library).find(file => /^starter-resolution-.+\.js$/u.test(file))
      if (!resolution) throw new Error('Upstream Starter resolution entry is missing')
      const resolutionFile = join(library, resolution)
      const resolutionText = readFileSync(resolutionFile, 'utf8')
      const declaration = resolutionText.match(/var dependencies = \{[\s\S]*?\n\};/u)?.[0]
      if (!declaration) throw new Error('Upstream Starter dependency list is missing')
      writeFileSync(resolutionFile, replaceOne(resolutionText, declaration, 'var dependencies = ' + JSON.stringify(components) + ';'))
      for (const file of ['starter.js', 'testing.js']) rmSync(join(library, file), { force: true })
    } else {
      manifest = upstreamManifest
      manifest.version = components[name]
      const packageFiles = {
        locale: 'dist/assets/locale',
        presentation: 'dist/assets/presentation',
        LICENSE: 'LICENSE',
        'THIRD_PARTY_NOTICES.md': 'THIRD_PARTY_NOTICES.md',
        'README.md': 'README.md',
      }
      for (const [file, target] of Object.entries(packageFiles)) {
        if (existsSync(join(source, file))) cpSync(join(source, file), join(destination, target), { recursive: true })
      }
      if (name === 'dsh-mnemon-strategy-default-three-tier') {
        const sourceStrategy = verified(modules, name + '/lib/index.js')
        writeFileSync(join(library, 'index.js'), replaceOne(sourceStrategy, 'workflows: ["idle-review", "runtime-capacity"]', 'workflows: []'))
      }
      if (typeof manifest.main === 'string') manifest.main = distTarget('./' + manifest.main.replace(/^\.\//u, ''))
      if (typeof manifest.types === 'string') manifest.types = distTarget('./' + manifest.types.replace(/^\.\//u, ''))
      manifest.exports = distTarget(manifest.exports)
      manifest.files = ['dist', ...Object.values(packageFiles).filter(file => !file.startsWith('dist/') && existsSync(join(destination, file)))]
      delete manifest.scripts
      delete manifest.devDependencies
      delete manifest.publishConfig
    }
    writeJson(join(destination, 'package.json'), manifest)
    for (const target of exportTargets([manifest.main, manifest.types, manifest.exports, manifest.typesVersions, manifest.dsh?.bundle?.patch])) {
      if (!target.includes('*') && !existsSync(join(destination, target))) {
        throw new Error(name + ' declares a missing file: ' + target)
      }
    }
    const archiveVersion = manifest.version.replace('+', '-')
    execFileSync('tar.exe', ['-czf', join(stage, 'release', name + '-' + archiveVersion + '.tgz'), '-C', archiveFolder, 'package'], { windowsHide: true })
    if (name === mainName) renameSync(library, join(stage, 'dist'))
  }
  writeJson(join(stage, 'dist/provenance.json'), {
    upstream: 'https://github.com/omdsh-dev/dsh-mnemon',
    tag: 'v0.5.44',
    commit: '455dd1c017d82c4f75af1b9510d383c059b0690e',
    version,
    components,
    upstreamHashes,
    ...(values.modules === undefined ? { upstreamArchiveSha256 } : {}),
  })
  publish(stage)
  process.stdout.write('ZX Mnemon artifacts: ' + join(output, 'release') + '\n')
} finally {
  if (!preserveStage && dirname(stage) === output && basename(stage).startsWith('.zx-mnemon-stage-')) rmSync(stage, { recursive: true, force: true })
}
