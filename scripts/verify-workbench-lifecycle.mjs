import {linkOffice} from './link-office.mjs'
/** Exercise the approved archives in a disposable offline npm project and employee profile. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { pathToFileURL } from 'node:url'

const root = resolve(import.meta.dirname, '..')
const inventory = JSON.parse(await readFile(join(root, 'apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json')))
linkOffice()
const entries = ['dsh-worktable', 'zx-office'].map(name => inventory.plugins.find(item => item.name === name))
const archives = entries.map(item => join(root, 'plugin-project', item.directory, item.artifact))
const npm = process.env.npm_execpath?.endsWith('npm-cli.js') ? process.env.npm_execpath
  : join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js')
const parent = await realpath(tmpdir())
const cwd = await mkdtemp(join(parent, 'zx-plugin-cycle-'))
const manifest = join(cwd, 'package.json')
const require = createRequire(manifest)
const previous = process.env.DSH_HOME
const run = (...args) => execFileSync(process.execPath, [npm, ...args, '--offline', '--no-audit', '--no-fund',
  '--ignore-scripts', '--legacy-peer-deps'], { cwd, windowsHide: true })
try {
  await writeFile(manifest, '{"name":"workbench-cycle","private":true}')
  process.env.DSH_HOME = join(cwd, 'profile')
  const profile = join(process.env.DSH_HOME, 'zx-office/word-preview')
  const legacy = join(profile, 'projects/previous.jsonl')
  await mkdir(dirname(legacy), {recursive:true})
  const original = '{"text":"只读旧记录"}\n'
  await writeFile(legacy, original)
  for (const archive of archives) {
    const paths = execFileSync('tar', ['-tzf',archive], {encoding:'utf8',windowsHide:true}).trim().split(/\r?\n/)
    assert.ok(paths.every(path => path.startsWith('package/') && !path.includes('..') && !path.endsWith('.map')))
    if (archive === archives[0]) assert.deepEqual(paths.sort(), ['LICENSE','README.md','cordis.patch.yml',
      'dsh.plugin.json','lib/client.js','lib/index.js','package.json'].map(file=>'package/'+file).sort())
    console.log(paths.length, 'files', createHash('sha256').update(await readFile(archive)).digest('hex'))
  }
  run('install', ...archives)
  for (const item of entries) {
    const manifest = require(item.name + '/package.json')
    assert.equal(manifest.version, item.version)
    const host = await import(pathToFileURL(require.resolve(item.name)).href)
    assert.equal(host.name, item.name)
    assert.equal(typeof host.apply, 'function')
    assert.ok(require.resolve(item.name + '/client'))
  }
  const doc = randomUUID()
  const session = randomUUID()
  const workspace = 'personal'
  const documents = join(process.env.DSH_HOME, 'zx-office/workspace')
  const registered = { id:'documents', sessionIds:[] }
  let route, dispose
  const services = {
    connection:{fetch:{register(input) {
      assert.equal(route, undefined)
      route = input.fetch
      return async () => { route = undefined }
    }}},
    workspaceRegistry:{
      create(path, title) {
        assert.equal(path, documents)
        assert.equal(title, '文档工作区')
        return registered
      },
      resolveByPath:path => path === documents ? registered : undefined,
      get:id => id === workspace ? {sessionIds:[session]} : id === registered.id ? registered : undefined,
      archivedSessionIds:[],
    },
    sessionController:{ list:async () => ({items:[{sessionId:session}]}) },
  }
  const ctx = { get:key=>services[key], on() {}, effect(start) { dispose = start() }, logger:{warn:assert.fail} }
  for (let pass = 0; pass < 2; pass++) {
    if (pass) run('install',archives[1])
    const plugin = await import(pathToFileURL(require.resolve('zx-office')).href + '?cycle=' + pass)
    plugin.apply(ctx)
    try {
      const invoke = async (input, status=200) => {
        const response = await route(new Request('http://127.0.0.1/api/zx-office', {
          method:'POST', headers:{'content-type':'application/json', cookie:'fixture=1'},
          body:JSON.stringify({origin:'dsh-app://app', ...input}),
        }))
        assert.equal(response.status, status)
        return response.json()
      }
      const list = async id => (await invoke({op:'documentSessions',doc:id})).value.map(item=>item.id)
      assert.equal((await invoke({op:'documentWorkspace'})).value, registered.id)
      const denied = await invoke({op:'start',doc,workspace,name:'测试.docx',text:'新建'},409)
      assert.match(denied.error,/归属已变化/)
      assert.deepEqual(await list(randomUUID()), [])
      if (!pass) {
        assert.deepEqual(await list(doc), [])
        const db = new DatabaseSync(join(profile, 'word-links.sqlite'))
        try { db.prepare('INSERT INTO links VALUES (?, ?, ?)').run(workspace,doc,session) }
        finally { db.close() }
      }
      assert.deepEqual(await list(doc), [session])
      assert.equal((await invoke({op:'documentSessions',doc})).value[0].workspace, workspace)
      services.workspaceRegistry.archivedSessionIds = [session]
      assert.deepEqual(await list(doc), [])
      services.workspaceRegistry.archivedSessionIds = []
    } finally { await dispose() }
    assert.equal(route, undefined)
    run('uninstall', 'zx-office')
    await assert.rejects(readFile(join(cwd,'node_modules/zx-office/package.json')), {code:'ENOENT'})
    assert.equal(await readFile(legacy,'utf8'), original)
  }
  console.log('PASS offline npm installation, imports, route disposal, reinstall, session isolation and legacy retention')
} finally {
  if (previous === undefined) delete process.env.DSH_HOME
  else process.env.DSH_HOME = previous
  assert.equal(dirname(await realpath(cwd)), parent)
  await rm(cwd,{recursive:true,force:true,maxRetries:5})
}
