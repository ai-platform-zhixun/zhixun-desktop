import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { load } from 'js-yaml'
import { resolveDesktopPilotPackage } from '../scripts/desktop-pilot.mjs'
import { readInstallerLocales, renderInstallerStrings } from '../scripts/installer-locales.mjs'
import { desktopPilotDeliveryInstaller, desktopPilotInstallerHash, desktopPilotPreviewArchiver, publishDesktopPilotInstaller, publishDesktopPilotPreviewArchiver } from '../scripts/pilot-delivery.ts'
import { configureDesktopPilot, isDesktopLocalHrPackage, isDesktopPilotPreview } from '../src/desktop-pilot.ts'
import { serveWebDocument } from '../src/web-document.ts'
import { makeDesktopPilotTemp } from './fixtures/desktop-pilot-temp.mjs'

test('the unsigned Windows pilot has a distinct identity and no public protocol registration', () => {
  const pilot = resolveDesktopPilotPackage({ DSH_DESKTOP_PILOT: '1' }, 'win32', true)
  assert.equal(pilot.appId, 'com.dceharness.desktop')
  assert.equal(pilot.productName, 'DCE SUPER HARNESS')
  assert.equal(pilot.installerName, 'DCE SUPER HARNESS.exe')
  assert.equal(pilot.defaultInstallDirectory, 'D:\\DCE SUPER HARNESS')
  assert.equal(pilot.metadata.name, 'dce-harness')
  assert.equal(pilot.metadata.productName, pilot.productName)
  assert.equal(pilot.metadata.dshDesktopPilot, true)
  assert.deepEqual(pilot.protocols, [])
  assert.equal(resolveDesktopPilotPackage({}, 'win32', true), undefined)
})

test('pilot metadata is rejected for a signed build or a non-Windows target', () => {
  const environment = { DSH_DESKTOP_PILOT: '1' }
  assert.throws(() => resolveDesktopPilotPackage(environment, 'win32', false), /unsigned Windows/)
  assert.throws(() => resolveDesktopPilotPackage(environment, 'darwin', true), /unsigned Windows/)
})

test('the packaged HR workspace gets a separate local identity and installation directory', () => {
  const normal = resolveDesktopPilotPackage({ DSH_DESKTOP_PILOT: '1' }, 'win32', true)
  const local = resolveDesktopPilotPackage({
    DSH_DESKTOP_PILOT: '1', DSH_DESKTOP_HR_LOCAL_PAYLOAD: 'D:/staged-hr-resources',
  }, 'win32', true)
  assert.notEqual(local.defaultInstallDirectory, normal.defaultInstallDirectory)
  assert.notEqual(local.appId, normal.appId)
  assert.equal(isDesktopLocalHrPackage(normal.metadata), false)
  assert.equal(isDesktopLocalHrPackage({ ...normal.metadata, dshDesktopLocalHr: true }), false)
  assert.equal(isDesktopLocalHrPackage(local.metadata), true)
})

test('a workbench or standard pilot build cannot silently replace the active development preview', async () => {
  const { desktopPilotCandidateInstaller } = await import('../scripts/pilot-delivery.ts')
  const repository = join(tmpdir(), 'workspace', 'tools', 'dsh-zhixun')
  const staging = join(tmpdir(), 'build-output', 'unsigned-artifacts')
  const filename = 'DCE SUPER HARNESS.exe'
  const active = desktopPilotDeliveryInstaller(repository, staging, filename, {})
  const custom = { DSH_DESKTOP_PLUGINS_MANIFEST: join(tmpdir(), 'hr-profile', 'plugins.json') }
  for (const env of [{}, custom]) {
    const output = desktopPilotCandidateInstaller(staging, filename, env)
    assert.equal(output, join(staging, filename))
    assert.notEqual(output, active)
    assert.equal(desktopPilotDeliveryInstaller(repository, staging, filename, env), active)
  }
  const target = join(tmpdir(), 'reviewed-candidate')
  assert.equal(desktopPilotCandidateInstaller(staging, filename, {
    ...custom, DSH_DESKTOP_PILOT_DELIVERY_DIR: target,
  }), join(target, filename))
  assert.throws(() => desktopPilotCandidateInstaller(staging, filename, {
    DSH_DESKTOP_PILOT_DELIVERY_DIR: 'relative',
  }), /absolute directory/u)
})

test('the workspace checkout and desktop worktree use one delivery path', () => {
  const root = join(tmpdir(), 'workspace')
  const repository = join(root, 'tools', 'dsh-zhixun')
  const worktree = join(repository, '.worktrees', 'enterprise-desktop-pilot')
  const staging = join(root, 'build-output')
  const filename = 'DCE SUPER HARNESS.exe'
  const delivery = join(root, 'dist', 'dce-super-harness', filename)
  assert.equal(desktopPilotDeliveryInstaller(repository, staging, filename, {}), delivery)
  assert.equal(desktopPilotDeliveryInstaller(worktree, staging, filename, {}), delivery)
  assert.equal(desktopPilotDeliveryInstaller(join(root, 'standalone'), staging, filename, {}), join(staging, filename))
  assert.equal(desktopPilotDeliveryInstaller(repository, staging, filename, {
    DSH_DESKTOP_PILOT_DELIVERY_DIR: staging,
  }), join(staging, filename))
  assert.throws(() => desktopPilotDeliveryInstaller(repository, staging, filename, {
    DSH_DESKTOP_PILOT_DELIVERY_DIR: 'relative',
  }), /must be an absolute directory/u)
})

test('delivery publishes exact installer bytes and retains the prior file when the source is unavailable', async () => {
  const root = mkdtempSync(join(tmpdir(), 'desktop-pilot-delivery-'))
  try {
    const source = join(root, 'built.exe')
    const delivery = join(root, 'dist', 'delivered.exe')
    writeFileSync(source, 'first verified installer')
    assert.equal(await publishDesktopPilotInstaller(source, delivery), await desktopPilotInstallerHash(source))
    writeFileSync(source, 'second verified installer')
    assert.equal(await publishDesktopPilotInstaller(source, delivery), await desktopPilotInstallerHash(source))
    await assert.rejects(publishDesktopPilotInstaller(join(root, 'missing.exe'), delivery), { code: 'ENOENT' })
    assert.equal(readFileSync(delivery, 'utf8'), 'second verified installer')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('runtime inspection does not load the live CLI output during another build', () => {
  const url = new URL('../../desktop-host/src/cli.ts', import.meta.url)
  const script = `
    import { registerHooks } from 'node:module'
    registerHooks({ resolve(name, context, next) {
      if (name === '@deepseek-ai/dsh/lib/bin.js') throw Error('CLI rebuild in progress')
      return next(name, context)
    } })
    const { runtimeArchivePath } = await import(${JSON.stringify(url.href)})
    if (!runtimeArchivePath('app.asar/dsh')) throw Error('Archive not detected')
  `
  execFileSync(process.execPath, ['--input-type=module', '-e', script], { windowsHide: true, stdio: 'pipe' })
})

test('preview can resolve its archiver after transient installer output is unavailable', async () => {
  const root = mkdtempSync(join(tmpdir(), 'desktop-pilot-archiver-'))
  try {
    const artifacts = join(root, 'build-output')
    const tools = join(root, 'preview-tools')
    const transient = join(artifacts, '.nsis-directory-installer', '7za.exe')
    mkdirSync(join(artifacts, '.nsis-directory-installer'), { recursive: true })
    writeFileSync(transient, 'archiver bytes')
    assert.equal(await desktopPilotPreviewArchiver(tools, artifacts), transient)
    await publishDesktopPilotPreviewArchiver(transient, tools)
    const cached = join(tools, '7za.exe')
    const original = lstatSync(cached, { bigint: true })
    await publishDesktopPilotPreviewArchiver(transient, tools)
    assert.equal(lstatSync(cached, { bigint: true }).ino, original.ino, 'an active identical archiver must not be replaced')
    writeFileSync(cached, 'outdated')
    await publishDesktopPilotPreviewArchiver(transient, tools)
    rmSync(transient)
    assert.equal(await desktopPilotPreviewArchiver(tools, artifacts), join(tools, '7za.exe'))
    assert.equal(readFileSync(join(tools, '7za.exe'), 'utf8'), 'archiver bytes')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('pilot runtime isolates Electron, session and Harness paths while the official manifest is untouched', () => {
  const root = makeDesktopPilotTemp('desktop-pilot-test-')
  try {
    const dataPaths = new Map()
    const app = {
      getPath: () => join(root, 'DCE SUPER HARNESS.exe'),
      setPath: (key, value) => dataPaths.set(key, value),
      setAppUserModelId: (value) => dataPaths.set('appId', value),
    }
    const originalHome = join(root, 'official-dsh-home')
    const originalLocal = join(root, 'WindowsLocal')
    const environment = { DSH_HOME: originalHome, DSH_PERMISSION_MODE: 'danger-full-access', LOCALAPPDATA: originalLocal }
    assert.equal(configureDesktopPilot({ name: '@deepseek-ai/dsh-desktop' }, app, environment), undefined)
    assert.equal(dataPaths.size, 0)
    assert.equal(environment.DSH_HOME, originalHome)
    assert.equal(environment.DSH_PERMISSION_MODE, 'danger-full-access')

    const pilot = resolveDesktopPilotPackage({ DSH_DESKTOP_PILOT: '1' }, 'win32', true)
    assert.equal(configureDesktopPilot(pilot.metadata, app, environment), 'DCE SUPER HARNESS')
    assert.equal(dataPaths.get('userData'), join(root, 'local-data', 'electron'))
    assert.ok(existsSync(dataPaths.get('userData')))
    assert.equal(dataPaths.get('sessionData'), dataPaths.get('userData'))
    assert.equal(dataPaths.get('appId'), pilot.appId)
    assert.equal(environment.DSH_HOME, join(root, 'local-data', 'profile'))
    assert.equal(environment.DSH_ZHIXUN_SKILLS_DIR, join(root, 'local-data', 'skills'))
    assert.equal(environment.DSH_ZHIXUN_WORKSPACE_DIR, join(root, 'local-data', 'workspaces'))
    assert.equal(environment.TEMP, join(root, 'local-data', 'temp'))
    assert.equal(dataPaths.get('crashDumps'), join(root, 'local-data', 'crash'))
    assert.equal(environment.DSH_ZHIXUN_NO_C_WORK, '1')
    assert.equal(environment.LOCALAPPDATA, join(root, 'local-data', 'local'))
    assert.equal(environment.DSH_ZHIXUN_USER_FONTS, join(originalLocal, 'Microsoft', 'Windows', 'Fonts'))
    assert.equal(existsSync(originalLocal), false)
    assert.equal(environment.DSH_TELEMETRY_DISABLED, '1')
    const skill = join(environment.DSH_ZHIXUN_SKILLS_DIR, 'offline-sample.md')
    writeFileSync(skill, 'synthetic')
    for (const local of [undefined, 'relative']) {
      const retry = { LOCALAPPDATA: local, DSH_ZHIXUN_USER_FONTS: 'stale', DSH_TELEMETRY_DISABLED: '0' }
      configureDesktopPilot(pilot.metadata, app, retry)
      assert.equal(retry.DSH_ZHIXUN_USER_FONTS, undefined)
      assert.equal(retry.DSH_TELEMETRY_DISABLED, '1')
      assert.equal(readFileSync(join(retry.DSH_ZHIXUN_SKILLS_DIR, 'offline-sample.md'), 'utf8'), 'synthetic')
    }
    if (process.platform === 'win32') {
      assert.throws(() => configureDesktopPilot(pilot.metadata, { ...app, getPath: () => 'C:\\DCE SUPER HARNESS.exe' }, {}), /C 盘/u)
    }
    assert.equal(environment.DSH_PERMISSION_MODE, 'workspace-write')
    assert.equal(environment.DSH_TELEMETRY_DISABLED, '1')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('local entry requires a preview executable owned by the current launcher', () => {
  const root = makeDesktopPilotTemp('desktop-key-entry-')
  try {
    const pilot = resolveDesktopPilotPackage({ DSH_DESKTOP_PILOT: '1' }, 'win32', true)
    const folder = realpathSync(mkdtempSync(join(root, 'DCE-Preview-')))
    const environment = { DSH_DESKTOP_RELEASE_PREVIEW: '1', DSH_DESKTOP_PREVIEW_ROOT: join(root, 'preview') }
    const app = { getPath: () => join(folder, 'DCE SUPER HARNESS.exe') }
    writeFileSync(app.getPath(), '')
    const check = () => isDesktopPilotPreview(pilot.metadata, app, environment)
    assert.equal(check(), false)
    const info = lstatSync(folder, { bigint: true })
    const identity = [info.dev, info.ino, info.birthtimeNs].join('/')
    const receipt = pid => writeFileSync(join(folder, '.zhixun-pilot-owner.json'), JSON.stringify({ path: folder, pid, identity }))
    receipt(process.pid)
    assert.equal(check(), false)
    receipt(process.ppid)
    assert.equal(check(), true)
    assert.equal(isDesktopPilotPreview(pilot.metadata, app, {}), false)
    assert.equal(isDesktopPilotPreview({ dshDesktopPilotPreview: true }, app, environment), false)
    const installed = join(root, 'DCE SUPER HARNESS.exe')
    writeFileSync(installed, '')
    assert.equal(isDesktopPilotPreview(pilot.metadata, { getPath: () => installed }, environment), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('previewing the packaged pilot reuses preview data with the real release identity', () => {
  const root = makeDesktopPilotTemp('desktop-pilot-release-preview-')
  try {
    const paths = new Map()
    const app = {
      getPath: () => join(root, 'DCE SUPER HARNESS.exe'),
      setPath: (name, value) => paths.set(name, value),
      setAppUserModelId: (value) => paths.set('appId', value),
    }
    const pilot = resolveDesktopPilotPackage({ DSH_DESKTOP_PILOT: '1' }, 'win32', true)
    const preview = join(root, 'preview')
    mkdirSync(preview)
    const environment = { DSH_DESKTOP_RELEASE_PREVIEW: '1', DSH_DESKTOP_PREVIEW_ROOT: preview }
    assert.equal(configureDesktopPilot(pilot.metadata, app, environment), pilot.productName)
    assert.equal(paths.get('userData'), join(preview, 'local-data', 'electron'))
    assert.equal(paths.get('sessionData'), join(preview, 'local-data', 'electron'))
    assert.equal(environment.DSH_HOME, join(preview, 'local-data', 'profile'))
    assert.equal(environment.DSH_ZHIXUN_SKILLS_DIR, join(preview, 'local-data', 'skills'))
    assert.equal(paths.get('appId'), pilot.appId)
    assert.equal(existsSync(join(root, 'local-data')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('the pilot leaves the workspace enabled and defaults to the independent MiMo route', () => {
  const patch = load(readFileSync(new URL('../resources/desktop-pilot.patch.yml', import.meta.url), 'utf8'))
  const entries = new Map(patch.map(entry => [entry.id, entry]))
  for (const name of ['ui-settings-account', 'ui-settings-general', 'agent-preset-registry']) {
    assert.notEqual(entries.get(name)?.disabled, true, `${name} is part of the original workspace`)
  }
  assert.deepEqual(entries.get('agent-default-model')?.config, {
    provider: 'mimo-token-plan', model: 'mimo-v2.6-flash', managedPreferenceFile: 'selected-model.json',
    managedProviders: ['dce-litellm', 'opencode-go'],
  })
})

test('the pilot removes the managed settings pages and chat switching controls from its Client composition', () => {
  const patch = load(readFileSync(new URL('../resources/desktop-pilot.patch.yml', import.meta.url), 'utf8'))
  const entries = new Map(patch.map(entry => [entry.id, entry]))
  for (const name of [
    'plugin-manager', 'tool-plugin-manager', 'plugin-market', 'ui-plugin-market', 'ui-plugin-manager', 'ui-sidebar-browser',
    'ui-settings-plugins', 'ui-settings-plugin-inventory', 'ui-settings-shell',
    'ui-settings-agent-loop', 'ui-settings-subagent', 'ui-settings-web-search', 'ui-agent-preset', 'ui-plan',
  ]) {
    assert.equal(entries.get(name)?.disabled, true, name)
  }
  for (const name of ['preset-cordis', 'preset-minimal', 'preset-ptc']) {
    assert.equal(entries.get(name)?.disabled, true, name)
  }
  assert.equal(entries.get('entry-customization')?.disabled, false)
  assert.equal(entries.get('ui-settings-models')?.disabled, true)
  assert.equal(entries.get('ui-model-selection')?.disabled, false)
  assert.deepEqual(entries.get('ui-settings-models')?.config, { credentialOnboarding: false, managedSelection: true })
})

test('the pilot replaces the model-facing harness identity with its own assistant name', () => {
  const patch = load(readFileSync(new URL('../resources/desktop-pilot.patch.yml', import.meta.url), 'utf8'))
  const prompt = patch.find(entry => entry.id === 'system-prompt')?.config
  assert.notEqual(prompt?.includeHarnessIdentity, false)
  assert.equal(prompt?.productName, '智询 (DCE SUPER HARNESS)')
  assert.match(prompt?.harnessIdentity, /智询（DCE SUPER HARNESS）/u)
  assert.match(prompt.harnessIdentity, /用用户的语言和自己的措辞生成回答/u)
  assert.match(prompt.harnessIdentity, /DSH 是 DCE SUPER HARNESS 的简称/u)
  assert.match(prompt.harnessIdentity, /引用、否认、对照或解释回避时也不得出现/u)
  assert.equal(prompt.personaPrefix, undefined)
})

test('the packaged pilot routes MiMo directly using the existing developer credential', () => {
  const patch = load(readFileSync(new URL('../resources/desktop-pilot.patch.yml', import.meta.url), 'utf8'))
  const providers = patch.find(entry => entry.id === 'llm-pi-ai')?.config?.providers
  const route = providers?.['mimo-token-plan']
  assert.equal(route?.baseURL, 'https://token-plan-cn.xiaomimimo.com/v1')
  assert.equal(route.apiKeyEnv, 'MIMO_API_KEY')
  assert.equal(route.listModelsWithoutKey, true)
  assert.deepEqual(route.models?.find(model => model.id === 'mimo-v2.6-pro')?.input, ['text', 'image'])
  assert.deepEqual(route.models?.find(model => model.id === 'mimo-v2.6-flash'), {
    id: 'mimo-v2.6-flash', name: 'MiMo-V2.6-Flash', input: ['text', 'image'],
  })
  assert.equal(providers['dce-gateway'], undefined)
})

test('the development picker registers LiteLLM alongside the MiMo default', () => {
  const patch = load(readFileSync(new URL('../resources/desktop-pilot.patch.yml', import.meta.url), 'utf8'))
  const providers = patch.find(entry => entry.id === 'llm-pi-ai')?.config?.providers
  const lite = providers?.['dce-litellm']
  assert.equal(lite?.baseURL, 'http://172.55.209.31:8780/v1')
  assert.equal(lite.apiKeyEnv, 'DCE_LITELLM_API_KEY')
  assert.equal(lite.listModelsWithoutKey, true)
  assert.deepEqual(lite.models.map(model => model.id), ['dsv4', 'qwen3.8-27b', 'qwen35-9b'])
  const defaults = patch.find(entry => entry.id === 'agent-default-model')?.config
  assert.equal(defaults?.provider, 'mimo-token-plan')
  assert.deepEqual(defaults?.managedProviders, ['dce-litellm', 'opencode-go'])
})

test('the development picker offers DeepSeek V4.1 Flash over OpenCode Go without changing the default', () => {
  const source = fileURLToPath(new URL('../resources/desktop-pilot.patch.yml', import.meta.url))
  const resources = process.env.ZHIXUN_DESKTOP_TEST_RESOURCES
  for (const file of resources ? [source, join(resources, 'desktop-pilot.patch.yml')] : [source]) {
    const patch = load(readFileSync(file, 'utf8'))
    const providers = patch.find(entry => entry.id === 'llm-pi-ai')?.config?.providers
    assert.deepEqual(providers['opencode-go'], {
      displayName: 'OpenCode Go', api: 'openai-completions',
      baseURL: 'https://opencode.ai/inference/go/openai/v1', apiKeyEnv: 'OPENCODE_API_KEY',
      listModelsWithoutKey: true,
      models: [{ id: 'deepseek-v4.1-flash', name: 'DeepSeek V4.1 Flash', input: ['text', 'image'] }],
    })
    const defaults = patch.find(entry => entry.id === 'agent-default-model').config
    assert.deepEqual(defaults.managedProviders, ['dce-litellm', 'opencode-go'])
    assert.deepEqual([defaults.provider, defaults.model], ['mimo-token-plan', 'mimo-v2.6-flash'])
  }
})

test('the internal LiteLLM deployment uses its exact model aliases and the employee Key route', () => {
  const development = load(readFileSync(new URL('../resources/desktop-pilot.patch.yml', import.meta.url), 'utf8'))
  const patch = load(readFileSync(new URL('../config/windows-packaging/pilot-gateway.patch.example.yml', import.meta.url), 'utf8'))
  const route = patch.find(entry => entry.id === 'llm-pi-ai')?.config?.providers?.['dce-litellm']
  assert.equal(route?.api, 'openai-completions')
  assert.equal(new URL(route.baseURL).pathname, '/v1')
  assert.equal(route.apiKeyEnv, 'DCE_LITELLM_API_KEY')
  assert.deepEqual(route.models, ['dsv4', 'qwen3.8-27b', 'qwen35-9b'].map(id => ({ id, name: id })))
  assert.deepEqual(development.find(entry => entry.id === 'llm-pi-ai')?.config?.providers?.['dce-litellm'], route)
  assert.deepEqual(patch.find(entry => entry.id === 'agent-default-model')?.config, {
    provider: 'dce-litellm', model: 'dsv4', managedPreferenceFile: 'selected-model.json',
  })
  assert.equal(patch.find(entry => entry.id === 'ui-model-selection')?.disabled, false)
  assert.equal(patch.find(entry => entry.id === 'ui-settings-models')?.disabled, true)
})

test('the pilot creates its default Workspace under a product folder without spaces', () => {
  const patch = load(readFileSync(new URL('../resources/desktop-pilot.patch.yml', import.meta.url), 'utf8'))
  const config = patch.find(entry => entry.id === 'workspace-controller')?.config
  assert.equal(config?.defaultWorkspaceParentName, 'DCE-SUPER-HARNESS')
  assert.deepEqual(config?.legacyDefaultWorkspaceParentNames, ['deepseek-harness', 'DCE SUPER HARNESS'])
})

test('the managed pilot explicitly disables the Desktop Host remote configuration poller', async () => {
  const source = fileURLToPath(new URL('../resources/desktop-pilot.patch.yml', import.meta.url))
  const resources = process.env.ZHIXUN_DESKTOP_TEST_RESOURCES
  for (const file of resources ? [source, join(resources, 'desktop-pilot.patch.yml')] : [source]) {
    const patch = load(readFileSync(file, 'utf8'))
    assert.deepEqual(patch.filter(entry => entry.id === 'remote-config'), [
      { id: 'remote-config', disabled: true },
    ], file)
  }
  // The packaged check also verifies the effective Host row using the built profile loader.
  if (resources) {
    const { composeEntries, loadOverlayPatches } = await import('@deepseek-ai/dsh-app-boot')
    const host = fileURLToPath(new URL('../../desktop-host/cordis.patch.yml', import.meta.url))
    const entries = composeEntries([
      loadOverlayPatches('pilot', host),
      loadOverlayPatches('pilot', join(resources, 'desktop-pilot.patch.yml')),
    ])
    const pollers = entries.filter(entry => entry.name === '@deepseek-ai/dsh-remote-config')
    assert.equal(pollers.length, 1)
    assert.equal(pollers[0].disabled, true)
  }
})

test('the pilot turns off official API Session Log upload and removes the control', () => {
  const patch = load(readFileSync(new URL('../resources/desktop-pilot.patch.yml', import.meta.url), 'utf8'))
  assert.equal(patch.find(entry => entry.id === 'session-log-deepseek')?.config?.enabled, false)
  assert.equal(patch.find(entry => entry.id === 'ui-settings-session-log')?.disabled, true)
})

test('the local desktop document serves the enterprise title and icon only for its branded variant', async () => {
  const root = mkdtempSync(join(tmpdir(), 'desktop-brand-test-'))
  try {
    writeFileSync(join(root, 'index.html'), '<html><head><title>Original</title><link rel="icon" href="/old.svg"></head></html>')
    const request = new Request('dsh-app://app/')
    const text = await (await serveWebDocument(request, root, {
      name: 'DCE SUPER HARNESS', localName: '智询', localUserName: '员工', version: '0.1.0', locale: 'zh-CN',
    })).text()
    assert.match(text, /<title>DCE SUPER HARNESS<\/title>/u)
    assert.match(text, /name="dsh-desktop-locale" content="zh-CN"/u)
    assert.match(text, /name="dsh-desktop-product" content="DCE SUPER HARNESS"/u)
    assert.match(text, /rel="icon"[^>]+href="\/icon.png"/u)
    assert.match(text, /name="dsh-desktop-product-mark" content="\/mark.gif"/u)
    assert.doesNotMatch(text, /old\.svg/u)
    const ordinary = await (await serveWebDocument(request, root)).text()
    assert.match(ordinary, /<title>Original<\/title>/u)
    assert.match(ordinary, /old\.svg/u)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('the desktop serves the bundled animated GIF and the installer uses the selected product name', async () => {
  const assets = fileURLToPath(new URL('../resources/dce-harness/', import.meta.url))
  const response = await serveWebDocument(new Request('dsh-app://app/mark.gif'), assets)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('content-type'), 'image/gif')
  assert.match(Buffer.from(await response.arrayBuffer()).subarray(0, 6).toString(), /^GIF8[79]a$/u)

  const locales = readInstallerLocales()
  assert.match(renderInstallerStrings(locales), /DeepSeek Harness/u)
  const brandedStrings = renderInstallerStrings(locales, 'DCE SUPER HARNESS')
  assert.match(brandedStrings, /DCE SUPER HARNESS/u)
  assert.doesNotMatch(brandedStrings, /DeepSeek Harness/u)
})
