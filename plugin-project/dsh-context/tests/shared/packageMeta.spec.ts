import { readFile, readdir } from 'node:fs/promises'
import { DICTS } from '../../src/client/i18n'
import assert from 'node:assert/strict'
import { describe, test } from 'vitest'

interface PackageManifest {
  main: string
  types: string
  exports: Record<string, string | { types: string, default: string }>
  files: string[]
  icon?: string
}

const manifest = JSON.parse(await readFile('package.json', 'utf8')) as PackageManifest
const locales = Object.keys(DICTS).sort()
const localeSource = 'src/assets/locale'

test('the package exports only compiled host, client, and integration declarations', () => {
  assert.equal(manifest.main, './dist/index.js')
  assert.equal(manifest.types, './dist/index.d.ts')
  assert.deepEqual(manifest.exports['.'], { types: manifest.types, default: manifest.main })
  assert.equal(manifest.exports['./client'], './dist/client.js')
  assert.deepEqual(manifest.files.filter(file => file.startsWith('dist')), [
    'dist/client.js', 'dist/index.js', 'dist/index.d.ts', 'dist/LICENSE.zod', 'dist/assets',
  ])
})

describe('package meta localization', () => {
  test('every supported locale ships, resolves, and carries well-formed meta', async () => {
    const names = (await readdir(localeSource)).filter(name => name.endsWith('.json')).sort()
    assert.deepEqual(names, locales.map(locale => `${locale}.json`).sort())
    for (const name of names) {
      assert.match(name, /^en\.json$|^[A-Za-z]{2,8}(-[A-Za-z0-9]{1,8})*\.json$/, `${name}: language-id filename`)
      const parsed = JSON.parse(await readFile(`${localeSource}/${name}`, 'utf8')) as {
        meta?: { title?: unknown; description?: unknown; detail?: unknown }
      }
      assert.equal(typeof parsed.meta?.title, 'string', `${name}: meta.title`)
      assert.equal(typeof parsed.meta?.description, 'string', `${name}: meta.description`)
      const detail = parsed.meta?.detail
      assert.ok(typeof detail === 'string', `${name}: meta.detail`)
      assert.equal(detail, `guides/README_${name.slice(0, -5)}.md`, `${name}: meta.detail`)
      const guide = await readFile(detail, 'utf8')
      assert.ok(guide.includes('/context') && guide.includes(parsed.meta.description as string))
      assert.doesNotMatch(guide, /DeepSeek Harness|https?:/i)
    }
    assert.equal(manifest.exports['./locale/*.json'], './dist/assets/locale/*.json', 'the locale exports pattern')
    assert.equal(manifest.exports['./package.json'], './package.json', 'the meta reader resolves the manifest itself')
    assert.ok(manifest.files.includes('dist/assets'), 'the dictionaries ship')
    assert.ok(manifest.files.includes('guides/README_*.md'), 'the localized READMEs ship')
    assert.ok(!manifest.files.includes('README*.md'), 'upstream promotional guides stay out of the archive')
  })

  test('every localized dictionary translates the complete English meta shape', async () => {
    const en = JSON.parse(await readFile(`${localeSource}/en.json`, 'utf8')) as { meta: Record<string, string> }
    for (const locale of locales.filter(locale => locale !== 'en')) {
      const dict = JSON.parse(await readFile(`${localeSource}/${locale}.json`, 'utf8')) as { meta: Record<string, string> }
      assert.deepEqual(Object.keys(dict.meta).sort(), Object.keys(en.meta).sort(), locale)
      for (const field of Object.keys(en.meta).filter(field => field !== 'detail')) {
        assert.notEqual(dict.meta[field], en.meta[field], `${locale} ${field} is translated`)
      }
    }
  })

  test('the icon declaration stays aligned with the manifest and the shipped file', async () => {
    assert.equal(manifest.icon, './dist/assets/icon.svg')
    assert.ok(manifest.files.includes('dist/assets'), 'the icon ships')
    const svg = await readFile('src/assets/icon.svg', 'utf8')
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 1024 1024">/)
  })
})
