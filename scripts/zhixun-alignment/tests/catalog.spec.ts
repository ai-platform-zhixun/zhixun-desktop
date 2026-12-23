import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkPair, readCatalog, validateCatalog } from '../catalog.ts'

const fixture = () => structuredClone(readCatalog())
test('both Office and RC2 identities survive the merge and keep their own locators', () => {
  const catalog = fixture()
  validateCatalog(catalog)
  const rows = new Map(catalog.zh.map(row => [row.id, row]))
  for (const [id, term] of Object.entries({
    K162: 'adaptOfficeBrand', K163: 'adaptOfficeTitle', K164: 'guides/README_*.md',
    K180: 'xlsx-windows', K181: 'sourceHash', K182: 'buildLinuxSheets',
  })) assert.equal(rows.get(id)?.term, term)
  assert.equal(rows.get('F295')?.term, 'remote-config.disabled=true')
})
test('rejects duplicate or missing IDs even in one translation', () => {
  const c = fixture()
  c.zh.push(c.zh[0]!)
  assert.throws(() => validateCatalog(c), /duplicate/)
  c.zh.pop()
  c.en.pop()
  assert.throws(() => validateCatalog(c), /translation/)
})
test('requires concrete implementation, inheritance and automation for every detail', () => {
  for (const field of ['implementation','inheritance','automation'] as const) {
    const c = fixture()
    c.zh[0]![field] = ''
    assert.throws(() => validateCatalog(c), /F001/)
    c.en[0]![field] = 'TODO'
    assert.throws(() => validateCatalog(c), /F001/)
  }
})
test('rejects a broken parent link, reassigned alias or renamed source in just one language', () => {
  const a = fixture()
  a.ledger.entries.find(row => row.details.includes('K180'))!.details.push('K180')
  assert.throws(() => validateCatalog(a), /duplicate/)
  const b = fixture()
  b.ledger.catalog.migrations[0]!.to = 'K181'
  assert.throws(() => validateCatalog(b), /migration/)
  const c = fixture()
  c.en[0]!.path += '.other'
  assert.throws(() => validateCatalog(c), /translation/)
})
test('detects cross-branch drift even if the IDs and source paths are unchanged', () => {
  const c = fixture()
  checkPair(c, fixture())
  c.zh[0]!.inheritance += ' changed'
  assert.throws(() => checkPair(c, fixture()), /F001/)
})

test('rejects unscoped Office additions, wrong check type or a divergent test path', () => {
  const a = fixture()
  a.ledger.catalog.officeIncrements.pop()
  assert.throws(() => validateCatalog(a), /Office/)
  const b = fixture()
  b.zh[0]!.automation = '定位 · 仅核对源码'
  assert.throws(() => validateCatalog(b), /F001/)
  const c = fixture()
  c.en[0]!.automation = c.en[0]!.automation.replace('desktop-pilot', 'missing')
  assert.throws(() => validateCatalog(c), /F001/)
})
