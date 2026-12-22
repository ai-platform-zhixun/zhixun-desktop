import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test, type TestContext } from 'node:test'

function fixture(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), 'zhixun-design-'))
  t.after(() => {
    rmSync(cwd, { recursive: true, force: true, maxRetries: 3 })
  })
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')))
  const git = (...args: string[]) => execFileSync('git', args, { cwd, env, encoding: 'utf8' }).trim()
  function stage(path: string, content: string) {
    mkdirSync(dirname(join(cwd, path)), { recursive: true })
    writeFileSync(join(cwd, path), content)
    git('add', '--', path)
  }
  function check(expected: number, ...args: string[]) {
    const result = spawnSync(process.execPath, [join(import.meta.dirname, 'check-design-sync.ts'), ...args],
      { cwd, env, encoding: 'utf8' })
    assert.equal(result.status, expected, result.stdout + result.stderr)
  }
  git('init', '--quiet', '--template=', '--initial-branch=main')
  git('config', 'user.email', 'test@example.invalid')
  git('config', 'user.name', 'Test')
  git('config', 'commit.gpgSign', 'false')
  git('config', 'core.hooksPath', '.git/no-hooks')
  stage('docs/设计说明.md', '# 原规则\n')
  stage('src/file.ts', 'export const value = 1\n')
  git('commit', '-qm', 'baseline')
  return { git, stage, check }
}

void test('checks the staged scope and the entire delivery, including removed production files', (t) => {
  const { git, stage, check } = fixture(t)
  check(2, '--staged')
  check(2, '--base', 'HEAD')
  stage('test/flow.test.ts', 'test\n')
  check(0, '--staged')
  git('rm', '-q', 'src/file.ts')
  stage('AGENTS.md', 'instructions\n')
  stage('docs/superpowers/plans/proposal.md', 'plan\n')
  check(1, '--staged')
  git('commit', '-qm', 'remove capability')
  stage('docs/设计说明.md', '# 更新后的规则\n')
  check(1, '--base', 'HEAD^')
  git('commit', '-qm', 'document removed capability')
  check(0, '--base', 'HEAD~2')
  check(2, '--base', 'unknown-baseline')
})

void test('a design review requires a real document and a substantive reason', (t) => {
  const { git, stage, check } = fixture(t)
  stage('src/core.ts', 'first\n')
  git('commit', '-qm', 'internal', '-m', 'Design-unchanged: docs/missing.md | 同一接口内部提取重复逻辑')
  check(1, '--base', 'HEAD^')
  stage('src/core.ts', 'second\n')
  git('commit', '-qm', 'internal', '-m', 'Design-unchanged: docs/设计说明.md | 无')
  check(1, '--base', 'HEAD^')
  stage('src/core.ts', 'third\n')
  git('commit', '-qm', 'internal', '-m', 'Design-unchanged: docs/设计说明.md | 仅复用内部解析函数，接口与文件格式保持一致')
  check(0, '--base', 'HEAD^')
})

void test('pull request reviews use the submitted head, and an older review cannot cover later changes', (t) => {
  const { git, stage, check } = fixture(t)
  const base = git('rev-parse', 'HEAD')
  stage('src/internal.ts', 'internal\n')
  git('commit', '-qm', 'internal', '-m', 'Design-unchanged: docs/设计说明.md | 复用已有校验，输入和错误提示均保持一致')
  const head = git('rev-parse', 'HEAD')
  const merge = git('commit-tree', 'HEAD^{tree}', '-p', base, '-p', head, '-m', 'Merge pull request')
  git('update-ref', 'HEAD', merge, head)
  check(0, '--base', base, '--pr')
  stage('src/public.ts', 'new behavior\n')
  git('commit', '-qm', 'new behavior')
  check(1, '--base', base)
})

void test('shared documentation cannot mask missing design updates in a different plugin', (t) => {
  const { git, stage, check } = fixture(t)
  stage('plugin-project/zx-office/src/assistant.ts', 'feature\n')
  stage('plugin-project/zx-office/docs/设计.md', 'model rules\n')
  stage('plugin-project/zx-governance/src/client.tsx', 'feature\n')
  stage('README.zhixun.md', 'links\n')
  check(1, '--staged')
  stage('plugin-project/zx-governance/README.md', 'approval rules\n')
  check(0, '--staged')
  git('commit', '-qm', 'feat: add workflows')
  check(0, '--base', 'HEAD^')
})
