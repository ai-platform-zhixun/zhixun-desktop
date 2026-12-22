/** Validate the assembled application, including native Office conversion outside ASAR. */
import { isAbsolute, join, parse } from 'node:path'
import { existsSync, mkdtempSync, rmdirSync, symlinkSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { readAsar } from 'app-builder-lib/out/asar/asar.js'
import { desktopArtifactOutput, resolveDesktopBuildTarget, resolveDesktopTargetBuildPaths } from './desktop-build-paths.mjs'
import { readDesktopRuntime, verifyDesktopRuntime } from '../src/runtime-tree.ts'
import { verifyWindowsCode } from './windows-runtime-signature.mjs'
import { smokePreparedRuntime } from './smoke-prepared-runtime.ts'
import { resolveDesktopPackageTarget } from './package-target.ts'
import { resolveDesktopPilotPackage } from './desktop-pilot.mjs'
import { marketDeploymentDigest, marketDeploymentFileName, parseMarketDeployment } from '../src/enterprise-market/deployment.ts'

const paths = resolveDesktopTargetBuildPaths()
const { values } = parseArgs({
  options: {
    unsigned: { type: 'boolean', default: false },
    'skip-notarization': { type: 'boolean', default: false },
    'application-dir': { type: 'string' },
  },
  allowPositionals: false,
})
const target = resolveDesktopBuildTarget()
const windows = target === 'win-x64'
const artifacts = desktopArtifactOutput(paths, { unsigned: values.unsigned, skipNotarization: values['skip-notarization'] }).directory
const installedApplication = values['application-dir']
if (installedApplication !== undefined && !isAbsolute(installedApplication)) throw new Error('desktop smoke: application directory must be absolute')
const application = installedApplication ?? (windows ? join(artifacts, 'win-unpacked')
  : join(artifacts, target === 'mac-arm64' ? 'mac-arm64' : 'mac', 'DeepSeek Harness.app', 'Contents'))
const pilot = resolveDesktopPilotPackage(process.env, windows ? 'win32' : 'darwin', values.unsigned)

async function verifyMarketResource(resources: string): Promise<void> {
  const file = join(resources, marketDeploymentFileName)
  const archive = await readAsar(join(resources, 'app.asar'))
  const manifest: unknown = JSON.parse((await archive.readFile('package.json')).toString('utf8'))
  const digest = typeof manifest === 'object' && manifest !== null && 'dshEnterpriseMarketDeploymentDigest' in manifest
    ? manifest.dshEnterpriseMarketDeploymentDigest : undefined
  const enterprise = process.env.DSH_DESKTOP_ENTERPRISE_UPDATE === '1'
  if (!enterprise) {
    if (digest !== undefined || existsSync(file)) throw new Error('desktop smoke: unexpected enterprise market configuration')
    return
  }
  const content = await readFile(file)
  if (marketDeploymentDigest(content) !== digest) throw new Error('desktop smoke: market configuration digest differs from the installed manifest')
  parseMarketDeployment(JSON.parse(content.toString('utf8')))
}

async function smokeApplication(directory: string): Promise<void> {
  const resources = join(directory, windows ? 'resources' : 'Resources')
  if (pilot !== undefined && (existsSync(join(resources, 'app-update.yml')) !== !values.unsigned || !existsSync(join(resources, 'desktop-pilot.patch.yml')))) {
    throw new Error('desktop enterprise: packaged resources must match the selected update and profile configuration')
  }
  if (pilot !== undefined && !['icon.png', 'tray.ico', 'mark.gif'].every(asset => existsSync(join(resources, asset)))) {
    throw new Error(`desktop pilot: packaged resources are missing ${pilot.productName} brand artwork`)
  }
  if (pilot !== undefined) await verifyMarketResource(resources)
  const executable = windows ? join(directory, `${pilot?.productName ?? 'DeepSeek Harness'}.exe`) : join(directory, 'MacOS', 'DeepSeek Harness')
  const descriptor = await verifyDesktopRuntime(paths.dsh, readDesktopRuntime(paths.dsh).release.version,
    resolveDesktopPackageTarget(target))
  if (windows && !values.unsigned) await verifyWindowsCode(directory)
  await smokePreparedRuntime(join(resources, 'app.asar', 'dsh'), executable, join(resources, 'runtime'), descriptor)
}

if (pilot !== undefined && installedApplication === undefined) {
  // Native Python DLL loading can still hit MAX_PATH in a deep checkout.
  // A short junction exercises the same files on the drive used for installation.
  const staging = mkdtempSync(join(parse(pilot.defaultInstallDirectory).root, 'dce-smoke-'))
  const shortApplication = join(staging, 'app')
  try {
    symlinkSync(application, shortApplication, 'junction')
    await smokeApplication(shortApplication)
  } finally {
    if (existsSync(shortApplication)) rmdirSync(shortApplication)
    rmdirSync(staging)
  }
} else {
  await smokeApplication(application)
}
