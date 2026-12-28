import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'

void test('F296 linked preview uses local delivery and respects explicit settings', {
  skip: process.platform !== 'win32',
}, () => {
  const root = mkdtempSync(join(tmpdir(), 'preview entry '))
  try {
    const checkout = join(root, 'new checkout')
    const server = join(root, 'workspace', 'zhixun-server')
    const data = join(root, 'workspace', 'zhixun-plugin', 'plugins', 'zx-hr-profile', 'data')
    const python = join(data, 'python', 'Scripts', 'python.exe')
    const key = join(server, '.local', 'market-dev', 'development-signing-public-key.pem')
    const gitDir = join(root, 'workspace', 'desktop', '.git')
    const env = Object.fromEntries(Object.entries(process.env)
      .filter(([name]) => !/^(GIT_|ZHIXUN_MARKET_|ZHIXUN_HR_DATA_DIR$|ZHIXUN_HR_PYTHON$|ZX_CODE_WORKBENCH_REPO$)/i.test(name)))
    mkdirSync(dirname(gitDir), { recursive: true })
    execFileSync('git', ['init', '-q', '--separate-git-dir', gitDir, checkout], { env, windowsHide: true })
    const installer = join(checkout, 'dist', 'dce-super-harness', 'DCE SUPER HARNESS.exe')
    for (const file of [join(server, 'src', 'server.ts'), join(data, 'engine', 'hr-data.duckdb'), join(data, 'engine', 'hr-profile.duckdb'), python, key, installer]) {
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, '')
    }
    writeFileSync(join(dirname(data), 'package.json'), '{}')
    copyFileSync(resolve('preview.cmd'), join(checkout, 'preview.cmd'))
    const scripts = join(checkout, 'apps', 'desktop')
    mkdirSync(scripts, { recursive: true })
    writeFileSync(join(scripts, 'preview-pilot.cmd'), [
      '@echo off',
      'echo repo=%ZX_CODE_WORKBENCH_REPO%',
      'echo key=%ZHIXUN_MARKET_PUBLIC_KEY_FILE%',
      'echo data=%ZHIXUN_HR_DATA_DIR%',
      'echo python=%ZHIXUN_HR_PYTHON%',
      'if defined PREVIEW_TEST_FALLBACK echo fallback=%ZHIXUN_HR_PREVIEW_FALLBACK%',
      'if defined PREVIEW_TEST_FALLBACK echo project=%ZHIXUN_HR_PREVIEW_PROJECT%',
      'echo args=%*',
      'exit /b 0',
    ].join('\r\n'))
    const run = (args: string[], overrides: NodeJS.ProcessEnv) =>
      execFileSync('cmd.exe', ['/d', '/c', 'preview.cmd', ...args], {
        cwd: checkout, env: { ...env, ...overrides }, windowsHide: true, encoding: 'utf8',
      }).trim().split(/\r?\n/)
    assert.deepEqual(run(['--direct'], {}), [
      'repo=' + server, 'key=' + key, 'data=' + data, 'python=' + python, 'args=--installer "' + installer + '"',
    ])
    assert.deepEqual(run(['--menu'], {}), [
      'repo=' + server, 'key=' + key, 'data=' + data, 'python=' + python, 'args=--menu --installer "' + installer + '"',
    ])
    const monthly = join(data, 'monthly')
    mkdirSync(join(monthly, 'engine'), { recursive: true })
    writeFileSync(join(monthly, 'engine', 'hr-data.duckdb'), '')
    assert.ok(run(['--menu'], {}).includes('data=' + data), 'A partial monthly pair must not be selected')
    writeFileSync(join(monthly, 'engine', 'hr-profile.duckdb'), '')
    assert.deepEqual(run(['--menu'], {}), [
      'repo=' + server, 'key=' + key, 'data=' + data, 'python=' + python, 'args=--menu --installer "' + installer + '"',
    ])
    for (const args of [['--direct'], ['--menu'], []]) {
      const result = run(args, { PREVIEW_TEST_FALLBACK: '1', ZHIXUN_HR_PREVIEW_FALLBACK: '1' })
      assert.ok(result.includes('data=' + data), 'Desktop and standalone must share the active HR database')
      assert.ok(result.includes('project=' + dirname(data)), 'The default preview must verify the packaged HR plugin')
      assert.ok(result.includes('fallback=0'), 'An inherited fallback cannot override the active pair')
    }
    assert.ok(run(['--menu'], { ZHIXUN_HR_DATA_DIR: data }).includes('data=' + data))
    const selectedData = join(root, 'selected HR data')
    const selectedPython = join(root, 'selected Python', 'python.exe')
    const onlyPython = run(['--menu'], { ZHIXUN_HR_PYTHON: selectedPython })
    assert.ok(onlyPython.includes('data=' + data))
    assert.ok(onlyPython.includes('python=' + selectedPython))
    assert.deepEqual(run([], { ZX_CODE_WORKBENCH_REPO: 'selected', ZHIXUN_MARKET_URL: 'http://localhost',
      ZHIXUN_HR_DATA_DIR: selectedData, ZHIXUN_HR_PYTHON: selectedPython }), [
      'repo=selected', 'key=', 'data=' + selectedData, 'python=' + selectedPython, 'args=--menu --installer "' + installer + '"',
    ])
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 4 })
  }
})
