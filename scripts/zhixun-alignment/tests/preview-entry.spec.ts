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
    const key = join(server, '.local', 'market-dev', 'development-signing-public-key.pem')
    const gitDir = join(root, 'workspace', 'desktop', '.git')
    const env = Object.fromEntries(Object.entries(process.env)
      .filter(([name]) => !/^(GIT_|ZHIXUN_MARKET_|ZX_CODE_WORKBENCH_REPO$)/i.test(name)))
    mkdirSync(dirname(gitDir), { recursive: true })
    execFileSync('git', ['init', '-q', '--separate-git-dir', gitDir, checkout], { env, windowsHide: true })
    const installer = join(checkout, 'dist', 'dce-super-harness', 'DCE SUPER HARNESS.exe')
    for (const file of [join(server, 'src', 'server.ts'), key, installer]) {
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, '')
    }
    copyFileSync(resolve('preview.cmd'), join(checkout, 'preview.cmd'))
    const scripts = join(checkout, 'apps', 'desktop')
    mkdirSync(scripts, { recursive: true })
    writeFileSync(join(scripts, 'preview-pilot.cmd'), [
      '@echo off',
      'echo repo=%ZX_CODE_WORKBENCH_REPO%',
      'echo key=%ZHIXUN_MARKET_PUBLIC_KEY_FILE%',
      'echo args=%*',
      'exit /b 0',
    ].join('\r\n'))
    const run = (args: string[], overrides: NodeJS.ProcessEnv) =>
      execFileSync('cmd.exe', ['/d', '/c', 'preview.cmd', ...args], {
        cwd: checkout, env: { ...env, ...overrides }, windowsHide: true, encoding: 'utf8',
      }).trim().split(/\r?\n/)
    assert.deepEqual(run(['--direct'], {}), [
      'repo=' + server, 'key=' + key, 'args=--installer "' + installer + '"',
    ])
    assert.deepEqual(run(['--menu'], {}), [
      'repo=' + server, 'key=' + key, 'args=--menu --installer "' + installer + '"',
    ])
    assert.deepEqual(run([], { ZX_CODE_WORKBENCH_REPO: 'selected', ZHIXUN_MARKET_URL: 'http://localhost' }), [
      'repo=selected', 'key=', 'args=--menu --installer "' + installer + '"',
    ])
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 4 })
  }
})
