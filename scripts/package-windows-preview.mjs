/** The root Windows pilot is the integrated developer candidate. Employee builds keep their own manifest. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { delimiter, isAbsolute, join, resolve } from 'node:path'
import { prepareDevelopmentPreview } from './zhixun-development-preview.mjs'
import { desktopPilotInstallerHash } from '../apps/desktop/scripts/pilot-delivery.ts'

const root = resolve(import.meta.dirname, '..')
const desktop = join(root, 'apps/desktop')
const builds = join(desktop, '.desktop-build')
const name = 'zx-hr-profile'
export const pins = JSON.parse(readFileSync(new URL('./zhixun-hr-preview.json', import.meta.url), 'utf8'))
const digest = bytes => createHash('sha256').update(bytes).digest('hex')

export function mode(env) {
  if (env.DSH_DESKTOP_PLUGINS_MANIFEST !== undefined) {
    assert(env.DSH_DESKTOP_PLUGINS_MANIFEST.trim(), 'An explicit plugin manifest cannot be empty')
    return 'explicit'
  }
  assert(!env.DSH_DESKTOP_PILOT_DELIVERY_DIR, 'Use an explicit manifest for a custom pilot delivery directory')
  return 'integrated'
}

export function validate(entry, files, views) {
  for (const [path, hash] of Object.entries({...entry.files, ...pins.skills})) {
    assert.equal(files[path], hash, 'Unverified HR component: ' + path)
  }
  for (const label of pins.views) assert(views.includes(label), 'Missing HR view: ' + label)
  for (const obsolete of ['oi-rail', 'oi-nav', '洞察主题']) {
    assert(!views.includes(obsolete), 'Obsolete HR navigation: ' + obsolete)
  }
}

// Freeze the exact archive selected for this run. Never search old build folders for staff data.
export async function stagePeople(project, output) {
  const pkg = JSON.parse(await readFile(join(project, 'package.json'), 'utf8'))
  assert.equal(pkg.name, name)
  assert([pins.basic, pins.portraits].some(pin => pin && pin.version === pkg.version), 'Review HR pins before upgrading')
  const archive = entry => name + '-' + entry.version + '.tgz'
  const source = entry => join(project, 'release', archive(entry))
  const entry = pins.portraits && existsSync(source(pins.portraits)) ? pins.portraits : pins.basic
  const dest = join(output, 'plugins', name)
  await mkdir(join(dest, 'release'), {recursive:true})
  const target = join(dest, 'release', archive(entry))
  assert(existsSync(source(entry)), 'Missing HR archive. Build the verified shared plugin with npm run pack:release --offline')
  await copyFile(source(entry), target)
  assert.equal(digest(await readFile(target)), entry.sha256, 'HR archive changed. Repack the approved source ' + pins.source)
  await writeFile(join(dest, 'package.json'), JSON.stringify({name, version:entry.version}))
  return entry
}

export async function prepare(output) {
  const original = process.env.ZHIXUN_PLUGIN_ROOT
  const project = resolve(original || join(root, '../zhixun-plugin'), 'plugins', name)
  const snapshot = join(output, 'inputs')
  const entry = await stagePeople(project, snapshot)
  try {
    process.env.ZHIXUN_PLUGIN_ROOT = snapshot
    const env = await prepareDevelopmentPreview(output)
    return {env, entry}
  } finally {
    if (original === undefined) delete process.env.ZHIXUN_PLUGIN_ROOT
    else process.env.ZHIXUN_PLUGIN_ROOT = original
  }
}

export async function verifyInstaller(installer, entry, hrManifest) {
  const installerSha256 = await desktopPilotInstallerHash(installer)
  const {readAsar} = createRequire(join(desktop, 'package.json'))('app-builder-lib/out/asar/asar.js')
  const scratch = await mkdtemp(join(builds, 'verify-people-'))
  const prefix = join('dsh','node_modules',name)
  try {
    execFileSync(join(builds,'preview-tools/win-x64/7za.exe'), [
      'x','-y','-o'+scratch,installer,'resources\\app.asar',join('resources/app.asar.unpacked',prefix,'*'),
      ...(hrManifest ? ['resources\\zhixun-hr-profile\\*'] : []),
    ], {windowsHide:true, stdio:'pipe'})
    const asar = await readAsar(join(scratch,'resources/app.asar'))
    const get = path => asar.readFile(join(prefix,path))
    const pkg = JSON.parse((await get('package.json')).toString('utf8'))
    assert.equal(pkg.name, name)
    assert.equal(pkg.version, entry.version)
    const files = {}
    const client = await get('dist/client.js')
    for (const path of Object.keys({...entry.files,...pins.skills})) {
      files[path] = digest(path === 'dist/client.js' ? client : await get(path))
    }
    const labels = client.toString('utf8').replace(/\\u([a-f0-9]{4})/gi, (_, hex) => String.fromCharCode(parseInt(hex,16)))
    validate(entry, files, labels)
    if (hrManifest) {
      const resource = join(scratch, 'resources', 'zhixun-hr-profile')
      const data = join(resource, 'data', 'engine', 'hr-data.duckdb')
      const python = join(resource, 'data', 'python', 'python.exe')
      assert.deepEqual(JSON.parse(await readFile(join(resource, 'manifest.json'), 'utf8')), hrManifest)
      assert.equal(digest(await readFile(data)), hrManifest.sha256)
      assert.equal(digest(await readFile(join(resource, 'data', 'engine', 'hr-profile.duckdb'))), hrManifest.profileSha256)
      assert(!existsSync(join(resource, 'data', 'hr-profile.duckdb')))
      const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(PYTHON|PATH$)/i.test(key)))
      env.Path = join(process.env.SystemRoot, 'System32')
      const info = execFileSync(python, ['-IB', '-c', [
        'import duckdb,json,pathlib,sys',
        'assert pathlib.Path(duckdb.__file__).is_relative_to(pathlib.Path(sys.prefix))',
        'db = duckdb.connect(sys.argv[1], read_only=True, config={"enable_external_access": False})',
        'if db.execute("SELECT count(*) FROM information_schema.tables WHERE table_schema=\'main\' AND table_name=\'E11\'").fetchone()[0]:',
        '    assert db.execute("SELECT count(DISTINCT 记录号) FROM E11").fetchone()[0]==1532',
        '    assert len(db.execute("SHOW TABLES").fetchall())==46',
        '    assert db.execute("SELECT count(*) FROM E43").fetchone()[0]==1532',
        '    assert db.execute("SELECT count(*) FROM E74").fetchone()[0]==3064',
        '    release="V2.1-20261130"',
        'else:',
        '    release=db.execute("SELECT id FROM ingest.release").fetchone()[0]',
        'print(json.dumps([sys.version.split()[0],duckdb.__version__,release]))',
        'db.close()',
      ].join('\n'), data], { cwd: scratch, env, windowsHide: true, encoding: 'utf8', timeout: 30000 })
      assert.deepEqual(JSON.parse(info), [hrManifest.python, hrManifest.duckdb, hrManifest.revision])
    }
    assert.equal(await desktopPilotInstallerHash(installer), installerSha256, 'Installer changed during HR verification')
    return {source:pins.source, version:pkg.version, archiveSha256:entry.sha256, installerSha256,
      views:pins.views, files, ...(hrManifest ? { localData: hrManifest } : {})}
  } finally {
    await rm(scratch, {recursive:true,force:true,maxRetries:3})
  }
}


// An optional machine setting for offline SDKs. No absolute workstation paths go into Git.
export function localTools(env, directory = builds) {
  const config = join(directory, 'windows-offline-tools.json')
  if (!existsSync(config) || env.DOTNET_ROOT) return {}
  const {offlineRoot} = JSON.parse(readFileSync(config, 'utf8'))
  assert(typeof offlineRoot === 'string' && isAbsolute(offlineRoot), 'Expected an absolute offlineRoot')
  const sdk = join(offlineRoot, 'dotnet')
  const feed = join(offlineRoot, 'offline-feed')
  assert(existsSync(join(sdk, 'dotnet.exe')) && existsSync(feed), 'Incomplete Windows offline toolchain')
  return {
    DOTNET_ROOT:sdk, PATH:sdk + delimiter + (env.PATH ?? env.Path ?? ''),
    DOTNET_CLI_HOME:env.DOTNET_CLI_HOME ?? offlineRoot,
    NUGET_PACKAGES:env.NUGET_PACKAGES ?? join(offlineRoot,'nuget'),
    RestoreSources:env.RestoreSources ?? feed,
    DOTNET_CLI_TELEMETRY_OPTOUT:'1', DOTNET_SKIP_FIRST_TIME_EXPERIENCE:'1',
  }
}

async function run(args) {
  const withData = args.includes('--hr-local-data')
  const packageArgs = args.filter(arg => arg !== '--hr-local-data')
  const build = env => execFileSync(process.execPath, [
    process.env.npm_execpath, '--filter', '@deepseek-ai/dsh-desktop', 'run', 'package:win:x64:pilot', ...packageArgs,
  ], {cwd:root,env:{...process.env,...env},stdio:'inherit',windowsHide:true})
  const selected = mode(process.env)
  assert(!withData || selected === 'integrated', '--hr-local-data belongs to the integrated Windows preview')
  assert(process.env.DSH_DESKTOP_HR_LOCAL_PAYLOAD === undefined, 'Use --hr-local-data to select the local HR payload')
  if (selected === 'explicit') return build({})
  await mkdir(builds,{recursive:true})
  const folder = await mkdtemp(join(builds,'integrated-'))
  console.log('Windows development candidate:', folder)
  const {env,entry} = await prepare(folder)
  console.log('Verified HR input:', entry.version, entry.sha256)
  let hrManifest
  if (withData) {
    const project = resolve(process.env.ZHIXUN_PLUGIN_ROOT || join(root, '../zhixun-plugin'), 'plugins', name)
    const python = process.env.ZHIXUN_HR_PACK_PYTHON || join(project, 'data', 'python', 'Scripts', 'python.exe')
    assert(isAbsolute(python), 'ZHIXUN_HR_PACK_PYTHON must be absolute')
    const resources = join(folder, 'hr-resources')
    hrManifest = JSON.parse(execFileSync(python, ['-B', join(project, 'scripts', 'stage-windows-data.py'),
      '--data', join(project, 'data', 'engine', 'hr-data.duckdb'), '--output', resources], {
      cwd:project, encoding:'utf8', windowsHide:true, timeout:120000,
    }))
    console.log('Verified local HR input:', hrManifest.python, hrManifest.duckdb, hrManifest.sha256)
    env.DSH_DESKTOP_HR_LOCAL_PAYLOAD = resources
  }
  build({...localTools(process.env), ...env})
  if (args.includes('--dir') || args.includes('--prepare-only')) return
  const installer = join(env.DSH_DESKTOP_PILOT_DELIVERY_DIR, 'DCE SUPER HARNESS.exe')
  const result = await verifyInstaller(installer, entry, hrManifest)
  await writeFile(join(folder,'people-verified.json'), JSON.stringify(result,null,2)+'\n')
  console.log('Verified organization and employee entries, insights and eleven dimensions:', installer)
}

if (import.meta.main) await run(process.argv.slice(2))
