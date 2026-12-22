import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const text = (file) => readFileSync(new URL('../01_content/' + file, import.meta.url), 'utf8')

test('the worktable bundle has no public release, market, or browser entry points', () => {
  const bundle = text('lib/client.js').replace(/\\u([0-9a-f]{4})/gi, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)))
  assert.match(bundle, /kind 为 html 或 file/)
  assert.doesNotMatch(bundle, /api\.github\.com|github\.com\/hikariming\/dshfind|releases\/latest|https:\/\/example\.com|网页 URL|kind 为 html \/ url \/ file/)
})

test('preview documents use a static sandbox with a closed network policy', () => {
  const server = text('src/previewFiles.ts')
  assert.match(server, /default-src 'none'/)
  assert.match(server, /connect-src 'none'/)
  assert.match(server, /form-action 'none'/)
  assert.doesNotMatch(server, /allow-scripts|allow-forms/)
})
