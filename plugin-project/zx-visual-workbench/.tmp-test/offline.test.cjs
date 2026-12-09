
const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')

test('offline delivery: built artifacts load no external resources', () => {
  const dist = "D:\\AI_Project\\zhixun-desktop\\plugin-project\\zx-visual-workbench\\dist"
  for (const file of ['client.js', 'index.js']) {
    const text = fs.readFileSync(path.join(dist, file), 'utf8')
    assert.ok(!/https?:\/\//u.test(text), file + ' contains an external URL')
    for (const api of ['XMLHttpRequest', 'WebSocket', 'new Image(', '@import url(']) {
      assert.ok(!text.includes(api), file + ' uses runtime network API ' + api)
    }
  }
})

test('offline delivery: map geometry is bundled, not fetched', () => {
  const client = fs.readFileSync(path.join("D:\\AI_Project\\zhixun-desktop\\plugin-project\\zx-visual-workbench\\dist", 'client.js'), 'utf8')
  const asset = JSON.parse(fs.readFileSync("D:\\AI_Project\\zhixun-desktop\\plugin-project\\zx-visual-workbench\\src\\assets\\geo\\china.json", 'utf8'))
  assert.ok(client.includes('provinces'), 'china geo asset missing from client bundle')
  const sample = asset.provinces[0].paths[0].slice(0, 40)
  assert.ok(client.includes(sample), 'province path geometry missing from client bundle')
})
