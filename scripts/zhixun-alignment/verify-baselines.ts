import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import baseline from '../../docs/zhixun-alignment/baselines.json' with { type: 'json' }

type BaselineRecord = {
  capturedAt: string
  desktop: Omit<typeof baseline.desktop, 'snapshot'> & { snapshot: string | null }
  web: typeof baseline.web
  upstream: typeof baseline.upstream
  plugin: { directory: string, firstCommit: string | null }
}
const sha = /^[0-9a-f]{40}$/

export function validateRecord(record: unknown): asserts record is BaselineRecord {
  assert(record && typeof record === 'object', 'baseline')
  const { capturedAt, desktop, web, upstream, plugin } = record as BaselineRecord
  assert(typeof capturedAt === 'string' && Number.isFinite(Date.parse(capturedAt)), 'capturedAt')
  assert.equal(desktop?.directory, 'zhixun-desktop', 'desktop.directory')
  assert.equal(web?.directory, 'zhixun-web', 'web.directory')
  assert.equal(plugin?.directory, 'zhixun-plugin', 'plugin.directory')
  assert.equal(web.branch, 'release-0.0.1', 'web.branch')
  assert.match(desktop.reference, sha, 'desktop.reference')
  assert.match(web.commit, sha, 'web.commit')
  assert.match(web.submodule, sha, 'web.submodule')
  assert.match(upstream?.commit, sha, 'upstream.commit')
  assert.match(upstream.tree, sha, 'upstream.tree')
  assert.match(desktop.snapshot ?? '', sha, 'desktop.snapshot')
  for (const value of [desktop.snapshotTree,desktop.cleanCommit,desktop.source.tree,desktop.source.commit]) assert.match(value,sha)
  if (plugin.firstCommit !== null) assert.match(plugin.firstCommit, sha, 'plugin.firstCommit')
  const release = /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/
  assert.match(upstream.version, release, 'upstream.version')
  assert.equal(upstream.tag, 'dsh-v' + upstream.version, 'upstream.tag')
  assert.equal(desktop.targetDsh, upstream.version, 'desktop.targetDsh')
  for (const version of [desktop.version, desktop.react, desktop.targetReact, web.react]) {
    assert.match(version, release)
  }
  assert.equal(web.browser, 'chrome86', 'web.browser')
}

function git(cwd: string, ...args: string[]) {
  return execFileSync('git', args, {
    cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, GIT_NO_LAZY_FETCH: '1' },
  }).trim()
}

// Scope the lockfile lookup to the desktop importer, never a transitive React copy.
function desktopReact(lock: string, version: string) {
  const importer = lock.split(/\r?\n  apps\/desktop:\r?\n/)[1]?.split(/\r?\n  \S/)[0]
  assert(importer, 'pnpm-lock.yaml apps/desktop')
  for (const name of ['react', 'react-dom']) {
    const dependency: string | undefined = importer.split('      ' + name + ':')[1]?.split(/\r?\n      \S/)[0]
    assert.equal(dependency?.match(/version: ([\d.]+)/)?.[1], version, 'apps/desktop ' + name)
  }
}

function verifyWorkspace({ web, upstream, desktop, plugin }: BaselineRecord) {
  const app = resolve(import.meta.dirname, '../..')
  const root = resolve(app, git(app, 'rev-parse', '--git-common-dir'), '../..')
  assert.equal(git(app, 'rev-parse', desktop.snapshot + '^{tree}'), desktop.snapshotTree)
  assert.equal(git(app, 'rev-parse', desktop.cleanCommit + '^{tree}'), upstream.tree)
  assert.equal(JSON.parse(readFileSync(resolve(app, 'package.json'), 'utf8')).version, desktop.targetDsh)
  desktopReact(readFileSync(resolve(app, 'pnpm-lock.yaml'), 'utf8'), desktop.targetReact)
  const site = resolve(root, web.directory)
  const dsh = resolve(site, 'dsh')
  const read = (path: string) => readFileSync(resolve(site, path), 'utf8')
  const reference = desktop.snapshot ?? desktop.reference
  assert.equal(JSON.parse(git(app, 'show', reference + ':package.json')).version, desktop.version)
  desktopReact(git(app, 'show', reference + ':pnpm-lock.yaml'), desktop.react)
  const origin = git(site, 'remote', 'get-url', 'origin')
  assert(/^(?:https:\/\/|git@)github\.com[/:]ai-platform-zhixun\/ai-web(?:\.git)?$/i.test(origin), 'Web origin')
  assert.equal(git(site, 'branch', '--show-current'), web.branch)
  assert.equal(git(site, 'rev-parse', '--abbrev-ref', '@{u}'), 'origin/' + web.branch)
  for (const ref of ['HEAD', '@{u}']) assert.equal(git(site, 'rev-parse', ref), web.commit, ref)
  assert.equal(git(site, 'status', '--porcelain', '--ignore-submodules=none'), '', 'Web 工作区有改动')
  assert.equal(git(site, 'rev-parse', 'HEAD:dsh'), web.submodule)
  assert.equal(git(dsh, 'rev-parse', 'HEAD'), web.submodule)
  assert.equal(git(dsh, 'rev-parse', 'HEAD^{tree}'), upstream.tree)
  const manifest = JSON.parse(read('zhixun/upstream/source.json'))
  for (const key of ['tag', 'version', 'tree', 'commit'] as const) assert.equal(manifest[key], upstream[key], key)
  assert.equal(JSON.parse(read('dsh/package.json')).version, desktop.targetDsh)
  desktopReact(read('dsh/pnpm-lock.yaml'), desktop.targetReact)
  const lock = JSON.parse(read('zhixun/package-lock.json'))
  for (const name of ['react', 'react-dom']) assert.equal(lock.packages['node_modules/' + name].version, web.react)
  assert.equal(read('zhixun/scripts/shared-build.mjs').match(/export const browserTarget = ['"]([^'"]+)['"]/)?.[1], web.browser)
  const roots = git(resolve(root, plugin.directory), 'rev-list', '--max-parents=0', '--all')
  assert.equal(roots || null, plugin.firstCommit, 'plugin.firstCommit')
  console.log('Web ' + web.branch + '@' + web.commit + ' · DSH ' + upstream.version + ' · ' + web.browser)
  console.log('桌面 ' + desktop.version + ' · 快照 ' + (desktop.snapshot ?? '未冻结') + ' · 插件首提交 ' + (plugin.firstCommit ?? '暂无'))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    validateRecord(baseline)
    verifyWorkspace(baseline)
  } catch (error) {
    console.error('基线核对失败', error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
}
