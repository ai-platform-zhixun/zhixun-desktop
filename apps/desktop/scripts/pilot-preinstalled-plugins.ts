import { existsSync, readFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { evaluatePluginCompatibility } from '@deepseek-ai/dsh-app-boot'

export interface ResolvedDesktopPilotPlugin {
  readonly name: string
  readonly version: string
  readonly patch: string
  readonly files: readonly string[]
  readonly source: string
  readonly tarball: string
  readonly dependencyArtifacts?: readonly string[]
}

const DEFAULT_MANIFEST = new URL('../config/windows-packaging/pilot-preinstalled-plugins.json', import.meta.url)
const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/u
const PACKAGE_VERSION = /^[0-9A-Za-z][0-9A-Za-z.+_-]*$/u

function isLocalPath(value: unknown): value is string {
  return typeof value === 'string' && value.split('/').every(
    part => /^[a-zA-Z0-9@._-]+$/u.test(part) && part !== '.' && part !== '..',
  )
}

// Keep old manifests and embedded package archives from reintroducing retired plugins.
export function assertDesktopPackageAllowed(name: unknown): void {
  if (typeof name === 'string' && /^dsh-mnemon(?:-|$)/iu.test(name)) {
    throw new Error('Desktop pilot: retired memory package ' + name)
  }
}

/** A self-contained checkout finds its plugins locally; existing worktrees resolve their sibling plugins. */
export function resolveDesktopPilotPlugins(
  repository: string, env: NodeJS.ProcessEnv = process.env,
): ResolvedDesktopPilotPlugin[] {
  const checkoutParent = dirname(repository)
  const bundledPlugins = join(repository, 'plugin-project')
  const siblingRoot = basename(checkoutParent) === '.worktrees' ? resolve(checkoutParent, '..', '..') : checkoutParent
  const defaultRoot = existsSync(join(bundledPlugins, 'dsh-better-sidebar-original', 'package.json')) ? bundledPlugins : siblingRoot
  const pluginRoot = env.DSH_DESKTOP_PLUGIN_ROOT || defaultRoot
  if (!isAbsolute(pluginRoot)) throw new Error('Desktop pilot: DSH_DESKTOP_PLUGIN_ROOT must be an absolute path')
  const manifestPath = env.DSH_DESKTOP_PLUGINS_MANIFEST
  if (manifestPath !== undefined && !isAbsolute(manifestPath)) {
    throw new Error('Desktop pilot: DSH_DESKTOP_PLUGINS_MANIFEST must be an absolute path')
  }
  const manifest = JSON.parse(readFileSync(manifestPath ?? DEFAULT_MANIFEST, 'utf8')) as {
    schemaVersion?: unknown; plugins?: unknown
  } | null
  if (manifest?.schemaVersion !== 1 || !Array.isArray(manifest.plugins)) {
    throw new Error('Desktop pilot: invalid preinstalled plugin manifest')
  }
  const names = new Set<string>()
  return manifest.plugins.map((value) => {
    const plugin = value as {
      name?: unknown; version?: unknown; directory?: unknown; artifact?: unknown;
      artifactOverride?: unknown; patch?: unknown; files?: unknown; dependencyArtifacts?: unknown
    } | null
    if (typeof plugin?.name !== 'string' || !PACKAGE_NAME.test(plugin.name)
      || typeof plugin.version !== 'string' || !PACKAGE_VERSION.test(plugin.version)
      || !isLocalPath(plugin.directory) || !isLocalPath(plugin.artifact) || !plugin.artifact.endsWith('.tgz')
      || !isLocalPath(plugin.patch) || !Array.isArray(plugin.files) || !plugin.files.every(isLocalPath)
      || (plugin.dependencyArtifacts !== undefined && (!Array.isArray(plugin.dependencyArtifacts)
        || !plugin.dependencyArtifacts.every(path => isLocalPath(path) && String(path).endsWith('.tgz'))))
      || (plugin.artifactOverride !== undefined
        && (typeof plugin.artifactOverride !== 'string' || !/^DSH_DESKTOP_[A-Z0-9_]+$/u.test(plugin.artifactOverride)))) {
      throw new Error('Desktop pilot: invalid preinstalled plugin entry')
    }
    assertDesktopPackageAllowed(plugin.name)
    if (names.has(plugin.name)) throw new Error(`Desktop pilot: duplicate preinstalled plugin ${plugin.name}`)
    names.add(plugin.name)
    const source = resolve(pluginRoot, plugin.directory)
    const override = plugin.artifactOverride === undefined ? undefined : env[plugin.artifactOverride]
    return {
      name: plugin.name,
      version: plugin.version,
      patch: plugin.patch,
      files: [...new Set([plugin.patch, ...plugin.files])],
      source,
      tarball: override ?? resolve(source, plugin.artifact),
      ...(Array.isArray(plugin.dependencyArtifacts) ? {
        dependencyArtifacts: plugin.dependencyArtifacts.map(path => resolve(source, String(path))),
      } : {}),
    }
  })
}

/** Validate a pinned plugin against the selected Host with the same rules as profile boot. */
export function assertDesktopPilotPluginIdentity(
  plugin: ResolvedDesktopPilotPlugin, value: unknown, releaseVersion: unknown,
): void {
  const manifest = value as {
    zhixunHost?: unknown; exports?: Record<string, unknown>
    name?: unknown; version?: unknown; engines?: { dsh?: unknown }; dsh?: { bundle?: { patch?: unknown } }
  } | null | undefined
  const patch = manifest?.dsh?.bundle?.patch
  if (manifest?.name !== plugin.name || manifest.version !== plugin.version
    || (plugin.name === 'zx-office' && (manifest.exports?.['.'] !== './dist/index.js'
      || (manifest.zhixunHost !== undefined && manifest.zhixunHost !== 'desktop')))
    || typeof releaseVersion !== 'string' || typeof manifest.engines?.dsh !== 'string'
    || typeof patch !== 'string' || patch.replace(/^\.\//u, '') !== plugin.patch
    || evaluatePluginCompatibility(manifest, {}, releaseVersion) !== undefined) {
    throw new Error(`Desktop pilot: expected ${plugin.name}@${plugin.version} with its bundle patch and Host version ${String(releaseVersion)}`)
  }
}
