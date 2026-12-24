import assert from 'node:assert/strict'
import { test } from 'node:test'

void test('combined preview retains every integrated plugin and uses the current Office and HR packages', async () => {
  const { combinePreview } = await import('../../zhixun-development-preview.mjs')
  const base = { edition: 'integrated-preview', plugins: [
    'zhixun_sidebar', '@michengai/dsh-skills-manager', 'dsh-worktable', 'zx-office',
    'dsh-market-pro', 'zx-code-workbench', 'zx-visual-workbench',
  ].map(name => ({ name, version: '0.21.8' })) }
  const hr = { plugins: [
    { name:'dsh-worktable', version:'0.1.14' },
    { name:'zx-office', version:'0.21.8' },
    { name:'zx-hr-profile', version:'0.1.1' },
  ] }
  const result = combinePreview(base, hr, '0.30.21')
  assert.deepEqual(result.plugins.map((p: {version:string}) => p.version),
    ['0.21.8','0.21.8','0.1.14','0.30.21','0.21.8','0.21.8','0.21.8','0.1.1'])
  assert.equal(base.plugins[3]?.version, '0.21.8')
  assert.throws(() => combinePreview(base, { plugins: hr.plugins.slice(0,2) }, '0.30.21'))
  assert.throws(() => combinePreview({...base, plugins:base.plugins.slice(0,5)}, hr, '0.30.21'))
  assert.throws(() => combinePreview(base,hr,'0.21.8'))
})
