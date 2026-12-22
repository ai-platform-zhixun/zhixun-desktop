/** Desktop resource locations and signing-aware verification for the shared runtime builder. */

import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { preparePrimaryRuntime as preparePayload, primaryRuntimePayloadDigest, smokePrimaryRuntime as smokePayload } from '../../../scripts/primary-runtime/prepare.ts'
import { copyPrimaryRuntime, parsePrimaryRuntime, readPrimaryRuntime, workspaceDependencyPaths } from '../../../packages/skill/tool-workspace-dependencies/src/index.ts'
import { resolveDesktopBuildTarget, resolveDesktopTargetBuildPaths } from './desktop-build-paths.mjs'
import { scrubWindowsSigningEnvironment } from './windows-sign.mjs'

/**
 * Prepare Desktop resources for its selected packaging target.
 * @param options - Signed Windows packaging defers execution until its supervised signing stage.
 * @returns Resolves after preparation and, unless deferred, native-target execution checks.
 */
export async function preparePrimaryRuntime(options: { deferSmoke?: boolean } = {}): Promise<void> {
  const paths = resolveDesktopTargetBuildPaths()
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string }
  const target = resolveDesktopBuildTarget()
  const destination = join(paths.runtime, 'primary-runtime')
  const source = process.env.DSH_DESKTOP_PILOT_PRIMARY_RUNTIME_DIR
  if (source === undefined) {
    await preparePayload({ target, output: paths.runtime, cache: paths.downloads, version })
  } else {
    if (process.env.DSH_DESKTOP_PILOT !== '1' || process.env.DSH_DESKTOP_UNSIGNED !== '1' || target !== 'win-x64' || !isAbsolute(source)) {
      throw new Error('desktop pilot: a local primary runtime directory requires an unsigned Windows x64 pilot build and an absolute path')
    }
    const manifest = await readPrimaryRuntime(source)
    const lock = JSON.parse(readFileSync(new URL('../../../scripts/primary-runtime/lock.json', import.meta.url), 'utf8')) as Parameters<typeof primaryRuntimePayloadDigest>[1]
    const { packageManager } = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')) as { packageManager: string }
    const pnpmVersion = packageManager.slice('pnpm@'.length)
    if (manifest.desktopVersion !== version || manifest.platform !== 'win32' || manifest.arch !== 'x64'
      || manifest.node !== lock.nodeVersion || manifest.pnpm !== pnpmVersion || manifest.python !== lock.pythonVersion
      || manifest.payloadDigest !== primaryRuntimePayloadDigest(target, lock, pnpmVersion)) {
      throw new Error('desktop pilot: the local primary runtime does not match the locked Windows payload')
    }
    if (existsSync(destination)) throw new Error('desktop pilot: the primary runtime output directory already exists')
    await copyPrimaryRuntime(source, destination, manifest)
  }
  if (!options.deferSmoke) smokePrimaryRuntime(destination)
}

/**
 * Verify Desktop's complete payload after preparation or platform signing.
 * @param root - Final payload directory, including any platform signatures.
 */
export function smokePrimaryRuntime(root: string): void {
  const manifest = parsePrimaryRuntime(JSON.parse(readFileSync(join(root, 'runtime.json'), 'utf8')))
  if (manifest.platform !== process.platform || manifest.arch !== process.arch) return
  if (Object.keys(manifest.pythonPackages).length === 0) throw new Error('primary runtime: missing Python distribution versions; prepare the payload before running its smoke checks.')
  const entries = workspaceDependencyPaths(root, manifest)
  if (entries.node === undefined || entries.pnpm === undefined) throw new Error('primary runtime: the Desktop payload must declare node and pnpm components.')
  smokePayload(root, scrubWindowsSigningEnvironment(process.env))
}

if (import.meta.main) await preparePrimaryRuntime()
