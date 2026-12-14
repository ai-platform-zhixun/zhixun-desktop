import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PROFILE_TEMPLATES, type ProfileTemplate } from '@deepseek-ai/dsh-official-bundles'
import type { DesktopRuntimeDescriptor } from './runtime-tree.ts'

/** Read the product bundles carried in the final packaged profile, excluding the core Web profile. */
export function readDesktopProductBundles(runtimeDir: string, runtime: DesktopRuntimeDescriptor): { packageName: string; version: string }[] {
  const manifest = JSON.parse(readFileSync(join(runtimeDir, 'package.json'), 'utf8')) as {
    dsh?: { profile?: { bundles?: unknown } }
  } | null
  const bundles = manifest?.dsh?.profile?.bundles
  if (!Array.isArray(bundles) || !bundles.every(name => typeof name === 'string')) {
    throw new Error('desktop runtime: invalid packaged bundle list')
  }
  const web = PROFILE_TEMPLATES.web as ProfileTemplate
  const selected = new Set(bundles.filter(name => !web.bundles.includes(name)))
  return runtime.sharedPackages.filter(item => selected.has(item.name)).map(item => ({ packageName: item.name, version: item.version }))
}
