import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { arrangePdfLines } from '../resources/office-reader/read-office.mjs'

test('PDF text fragments follow page layout with stable line and column order', () => {
  const fragment = (str, x, y, width = 15) => ({ str, transform: [1, 0, 0, 1, x, y], width, height: 14 })
  assert.deepEqual(arrangePdfLines([
    fragment('周报', 41, 700), fragment('2026年', 10, 680, 39),
    fragment('运营', 24, 700), fragment('集团', 8, 700.6), fragment('12月', 53, 680),
  ]), ['集团运营周报', '2026年 12月'])
})

const resources = process.env.ZHIXUN_OFFICE_TEST_RESOURCES
const samplePdf = process.env.ZHIXUN_OFFICE_TEST_SAMPLE_PDF

test('packaged runtime extracts location-tagged content and refuses bad inputs', {
  skip: !resources || !samplePdf, timeout: 90_000,
}, async t => {
  const parent = await realpath(tmpdir())
  const directory = await mkdtemp(join(parent, 'zhixun-office-fixtures-'))
  t.after(async () => {
    assert.equal(dirname(await realpath(directory)), parent)
    await rm(directory, { recursive: true, force: true })
  })
  const deps = join(resources, 'runtime', 'primary-runtime', 'dependencies')
  const node = join(deps, 'node', 'bin', process.platform === 'win32' ? 'node.exe' : 'node')
  const python = process.platform === 'win32' ? join(deps, 'python', 'python.exe') : join(deps, 'python', 'bin', 'python3')
  const reader = join(deps, 'office-reader', 'read-office.mjs')
  const pythonReader = join(deps, 'office-reader', 'read-office.py')
  assert.ok([node, python, reader, pythonReader].every(existsSync))
  const fixture = fileURLToPath(new URL('./fixtures/basic-office-samples.py', import.meta.url))
  execFileSync(python, ['-I', fixture, directory], { windowsHide: true, timeout: 25_000 })
  const readPath = (path, ...options) => JSON.parse(execFileSync(node, [reader, ...options, '--', path], {
    encoding: 'utf8', windowsHide: true, timeout: 35_000, stdio: 'pipe',
  }))
  const read = (name, ...options) => readPath(join(directory, name), ...options)
  const readDirect = (name, ...options) => JSON.parse(execFileSync(python, ['-X', 'utf8', pythonReader, join(directory, name), ...options], {
    encoding: 'utf8', windowsHide: true, timeout: 35_000, stdio: 'pipe',
  }))
  const original = readFileSync(join(directory, '周报.docx'))
  assert.deepEqual(readDirect('周报.docx'), read('周报.docx'))
  assert.deepEqual(readDirect('周报.docx', '2', '1'), read('周报.docx', '--start', '2', '--limit', '1'))
  assert.deepEqual(readDirect('历史.txt', '1', '16', 'gb18030'), read('历史.txt', '--encoding', 'gb18030'))
  assert.throws(() => readDirect('周报.docx', '1', '0'), /Invalid excerpt bounds or encoding/u)
  const word = read('周报.docx', '--limit', '3')
  assert.deepEqual(word.segments.map(p => p.location), ['paragraph 1', 'paragraph 2', 'table 1 row 1'])
  assert.match(word.segments[1].text, /R-001/)
  assert.equal(word.nextStart, 4)
  assert.match(read('周报.docx', '--start', String(word.nextStart)).segments[0].text, /2026-12-13/)
  assert.deepEqual(readFileSync(join(directory, '周报.docx')), original)
  const workbook = read('表格.xlsx')
  assert.equal(workbook.segments[0].location, 'sheet 日常汇总 row 1')
  assert.deepEqual(JSON.parse(workbook.segments[0].text).E, { formula: '=SUM(B1:D1)' })
  assert.deepEqual(JSON.parse(workbook.segments[1].text).B, { value: '#DIV/0!', type: 'error' })
  assert.equal(JSON.parse(workbook.segments[1].text).E.value, 0)
  assert.match(read('进展.pptx').segments.at(-1).text, /250 件/)
  assert.match(read('明细.csv').segments[1].text, /确认,通过/)
  assert.match(read('明细.csv').segments[2].text, /第一行[\s\S]*第二行/)
  assert.equal(read('资料.md', '--start', '2').segments[0].text, '待定事项')
  assert.equal(read('历史.txt', '--encoding', 'gb18030').segments[0].text, '历史资料')
  const pdf = readPath(samplePdf)
  assert.equal(pdf.pageCount, 1)
  assert.equal(pdf.segments[0].location, 'page 1')
  assert.match(pdf.segments[0].text.replace(/\s/gu, ''), /集团运营周报.*250/u)
  assert.equal(read('扫描件.pdf').segments[0].status, 'no-text-layer')
  assert.throws(() => read('异常.docx'), /could not read the input/u)
  assert.throws(() => read('资料.md', '--limit', '0'), /Limit must be between/u)
  assert.throws(() => readPath(samplePdf, '--start', '2'), /Starting page exceeds/u)
})

test('packaged Office revision confines changes to the selected region', {
  skip: !resources, timeout: 30_000,
}, () => {
  const deps = join(resources, 'runtime', 'primary-runtime', 'dependencies')
  const python = process.platform === 'win32' ? join(deps, 'python', 'python.exe') : join(deps, 'python', 'bin', 'python3')
  const editor = join(deps, 'office-reader', 'edit-office-region.py')
  const fixture = fileURLToPath(new URL('./fixtures/office-region-edits.py', import.meta.url))
  assert.ok([python, editor, fixture].every(existsSync))
  execFileSync(python, ['-X', 'utf8', fixture, editor], { windowsHide: true, timeout: 25_000, stdio: 'pipe' })
})

test('both unsigned Windows previews ship the office readers without changing the standard edition', async t => {
  const { createElectronBuilderConfig } = await import('../scripts/electron-builder-config.mjs')
  const { writeFile } = await import('node:fs/promises')
  const root = await mkdtemp(join(tmpdir(), 'zhixun-reader-build-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const file = join(root, 'manifest.json')
  for (const edition of ['frozen-development', 'integrated-preview', 'standard']) {
    await writeFile(file, JSON.stringify({ edition }))
    const config = createElectronBuilderConfig({
      DSH_DESKTOP_UNSIGNED: '1', DSH_DESKTOP_PILOT: '1',
      DSH_DESKTOP_TARGET_BUILD_DIR: root, DSH_DESKTOP_PLUGINS_MANIFEST: file,
    }, 'win32', 'x64')
    const entries = config.extraResources.map(entry => entry.to)
    for (const suffix of ['', '/pdfjs']) {
      assert.equal(entries.includes('runtime/primary-runtime/dependencies/office-reader' + suffix),
        edition !== 'standard', edition + suffix)
    }
  }
})
