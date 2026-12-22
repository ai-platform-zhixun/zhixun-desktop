import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const project = new URL('../', import.meta.url)
const checkedOutput = process.env.ZX_MNEMON_OUTPUT_ROOT
const output = checkedOutput === undefined ? project : pathToFileURL(resolve(checkedOutput) + sep)
const { scripts, ...manifest } = JSON.parse(readFileSync(new URL('package.json', project), 'utf8'))
const mainArchive = 'dsh-mnemon-' + manifest.version + '.tgz'
const companions = {
  'dsh-mnemon-source-documents': '0.6.0+zx.2',
  'dsh-mnemon-source-runtime': '0.5.19+zx.2',
  'dsh-mnemon-strategy-default-three-tier': '0.5.13+zx.1',
}

function archiveEntry(archive, path) {
  return execFileSync('tar.exe', ['-xOzf', fileURLToPath(new URL('release/' + archive, output)), 'package/' + path], { encoding: 'utf8' })
}

function archiveEntries(archive) {
  return execFileSync('tar.exe', ['-tzf', fileURLToPath(new URL('release/' + archive, output))], { encoding: 'utf8' }).trim().split(/\r?\n/u)
}

test('the plugin root describes the Lite starter and its release contains the declared files', () => {
  assert.equal(manifest.name, 'dsh-mnemon')
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/u)
  assert.equal(manifest.main, './dist/index.js')
  assert.equal(manifest.exports['.'].default, './dist/index.js')
  assert.equal(manifest.exports['./client'].default, './dist/client.js')
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
  assert.deepEqual(JSON.parse(archiveEntry(mainArchive, 'package.json')), manifest)
  assert.deepEqual(Object.fromEntries(Object.entries(manifest.dependencies).filter(([name]) => name.startsWith('dsh-mnemon-'))), companions)

  const files = archiveEntries(mainArchive)
  assert.ok(!files.some(file => file.startsWith('package/lib/')))
  for (const target of [manifest.main, manifest.types, manifest.dsh.bundle.patch, './LICENSE', './THIRD_PARTY_NOTICES.md', './README.md']) {
    assert.ok(files.includes('package/' + target.slice(2)), target)
  }
  const patch = archiveEntry(mainArchive, 'cordis.patch.yml')
  assert.match(patch, /idleReview:\s+enabled: false/u)
  assert.match(patch, /storageScope: workspaces/u)
  assert.match(patch, /userLimitBytes: 8192/u)
  assert.match(patch, /memoryLimitBytes: 2500/u)
  assert.doesNotMatch(patch, /source-skills|source-memory-spaces|provider-|auto-capture/u)
})

test('the release contains exactly the main plugin and three companion packages', () => {
  const expected = [mainArchive, ...Object.entries(companions).map(([name, version]) => name + '-' + version.replace('+', '-') + '.tgz')].sort()
  assert.deepEqual(readdirSync(new URL('release/', output)).filter(file => file.endsWith('.tgz')).sort(), expected)
  for (const [name, version] of Object.entries(companions)) {
    const archive = name + '-' + version.replace('+', '-') + '.tgz'
    const manifest = JSON.parse(archiveEntry(archive, 'package.json'))
    const files = archiveEntries(archive)
    assert.equal(manifest.name, name)
    assert.equal(manifest.version, version)
    assert.ok(files.includes('package/' + manifest.exports['.'].default.slice(2)))
    if (name === 'dsh-mnemon-strategy-default-three-tier') {
      assert.doesNotMatch(archiveEntry(archive, 'dist/index.js'), /workflows:\s*\["idle-review"/u)
      continue
    }
    for (const asset of ['locales.json', 'page.module.css', 'sidebar.module.css']) {
      const target = manifest.exports['./presentation/' + asset]
      assert.equal(target, './dist/assets/presentation/' + asset)
      assert.ok(files.includes('package/' + target.slice(2)), name + ' is missing ' + target)
    }
  }
})

test('the published Host and client match the flat build with the source locale assets', () => {
  assert.ok(!existsSync(new URL('dist/packages/', output)))
  const main = readFileSync(new URL('dist/index.js', output), 'utf8')
  assert.equal(archiveEntry(mainArchive, 'dist/index.js'), main)
  assert.doesNotMatch(main, /registry\.npmjs\.org|api\.github\.com|new MnemonGitSync|MemoryPluginInstallation/u)
  assert.match(main, /source-management-mutate/u)
  assert.match(main, /maxProjectionCharacters: 1500/u)
  const client = readFileSync(new URL('dist/client.js', output), 'utf8')
  assert.equal(client, readFileSync(new URL('src/client.js', project), 'utf8'))
  assert.equal(archiveEntry(mainArchive, 'dist/client.js'), client)
  assert.match(client, /window\.__ModuleLoader__\.load\(/u)
  for (const file of readdirSync(new URL('src/assets/locale/', project))) {
    const source = readFileSync(new URL('src/assets/locale/' + file, project), 'utf8')
    assert.equal(readFileSync(new URL('dist/assets/locale/' + file, output), 'utf8'), source)
    assert.equal(archiveEntry(mainArchive, 'dist/assets/locale/' + file), source)
  }
})
