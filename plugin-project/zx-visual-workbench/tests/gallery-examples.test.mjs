import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { test } from 'node:test'

test('gallery examples bundle light and dark offline PNGs at the same declared aspect ratio', async () => {
  const root = resolve(import.meta.dirname, '..')
  const require = createRequire(import.meta.url)
  const { buildSync } = require(resolve(root, '../../node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild'))
  const result = buildSync({
    entryPoints: [resolve(root, 'src/client/app/galleryExamples.ts')],
    bundle: true, format: 'esm', write: false,
  })
  const { galleryExamples } = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'))
  assert.equal(galleryExamples.length, 17)
  assert.equal(new Set(galleryExamples.map(example => example.id)).size, 17)
  assert.deepEqual(new Set(galleryExamples.map(example => example.category)), new Set(['people', 'business', 'project', 'overview', 'compare', 'mix', 'delivery', 'workforce']))
  assert.equal(galleryExamples.filter(example => example.kind === 'template').length, 13)
  const portraits = galleryExamples.filter(example => example.ratio < 1 / 1.2)
  assert.deepEqual(portraits.map(entry => entry.id), ['demo-sales-review'])
  const images = new Set()
  for (const example of galleryExamples) {
    assert.equal(typeof example.preview, 'object', example.id)
    assert.deepEqual(Object.keys(example.preview).sort(), ['dark', 'light'])
    const dimensions = []
    for (const theme of ['light', 'dark']) {
      const preview = example.preview[theme]
      assert.match(preview, /^data:image\/png;base64,/u)
      const png = Buffer.from(preview.split(',')[1], 'base64')
      assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
      assert.equal(png.subarray(12, 16).toString(), 'IHDR')
      const size = [png.readUInt32BE(16), png.readUInt32BE(20)]
      assert.equal(size[0] / size[1], example.ratio)
      dimensions.push(size)
      images.add(preview)
    }
    assert.deepEqual(dimensions[0], dimensions[1])
    assert.equal(example.sessionId, example.kind === 'own' ? `${example.category}-session` : undefined)
  }
  assert.equal(images.size, galleryExamples.length * 2)
})
