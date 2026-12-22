import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { c, x } from 'tar'
import type { ResolvedDesktopPilotPlugin } from './pilot-preinstalled-plugins.ts'

const inputs = JSON.parse(readFileSync(new URL('../config/windows-packaging/pilot-inputs.json', import.meta.url), 'utf8')) as {
  sha256: Record<string, string>
  candidates: Record<string, string>
  minimumDevelopmentVersions: Record<string, string>
}

export function frozenPair<T extends { name: string, version: string, artifact: string }>(plugins: T[]): T[] {
  const pending = new Map(Object.entries(inputs.minimumDevelopmentVersions))
  const result = plugins.map(plugin => {
    const id = plugin.name + '@' + plugin.version
    const version = pending.get(id)
    if (!version) return plugin
    pending.delete(id)
    const file = inputs.candidates[plugin.name + '@' + version]
    if (!file || !inputs.sha256[file]) throw new Error('Desktop pilot: missing frozen input for ' + id)
    return { ...plugin, version, artifact: 'release/' + file }
  })
  if (pending.size) throw new Error('Desktop pilot: incomplete frozen development pair')
  return result
}

function verifiedBytes(file: string, approved: string | undefined): Buffer {
  const bytes = readFileSync(file)
  if (!approved || createHash('sha256').update(bytes).digest('hex') !== approved) {
    throw new Error('Desktop pilot: unapproved SHA256 for ' + basename(file))
  }
  return bytes
}

/** Only repackage a reviewed local input. Never modify the original archive or grant runtime exemptions. */
export function buildCandidate(
  plugin: ResolvedDesktopPilotPlugin, scratch: string, approved: string,
): ResolvedDesktopPilotPlugin {
  const bytes = verifiedBytes(plugin.tarball, approved)
  const cwd = mkdtempSync(join(scratch, 'source-'))
  const source = join(cwd, 'original.tgz')
  writeFileSync(source, bytes, { flag: 'wx' })
  x({ cwd, file: source, sync: true, strict: true })
  const path = join(cwd, 'package/package.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  if (manifest.name !== plugin.name || manifest.version !== plugin.version || typeof manifest.engines?.dsh !== 'string') {
    throw new Error('Desktop pilot: inconsistent input ' + plugin.name)
  }
  manifest.engines.dsh = '0.3.0-rc.2'
  manifest.zhixunCandidate = { sourceSha256: approved }
  // The frozen sidebar predates the split of Session definitions and the store. Only the verified
  // desktop build input has this exact import. Never add a Store dependency to the Session package.
  if (plugin.name === 'zhixun_sidebar') {
    const entry = join(cwd, 'package/dist/index.js')
    const js = readFileSync(entry, 'utf8')
    const oldImport = 'import { foldSurface, isSurfaceEligibleType } from "@deepseek-ai/dsh-session/surface";'
    if (js.split(oldImport).length !== 2) throw new Error('Desktop pilot: unexpected sidebar Session import')
    writeFileSync(entry, js.replace(oldImport, [
      'import { foldSurface } from "@deepseek-ai/dsh-session-store";',
      'import { isSurfaceEligibleType } from "@deepseek-ai/dsh-session/types";',
    ].join('\n')))
    manifest.peerDependencies['@deepseek-ai/dsh-session-store'] = manifest.engines.dsh
  }
  writeFileSync(path, JSON.stringify(manifest, null, 2) + '\n')
  const tarball = join(cwd, basename(plugin.tarball))
  c({ cwd, file: tarball, sync: true, strict: true, portable: true, gzip: true, noMtime: true }, ['package'])
  return { ...plugin, tarball }
}

export function withCandidatePlugins(
  plugins: readonly ResolvedDesktopPilotPlugin[], assemble: (prepared: ResolvedDesktopPilotPlugin[]) => void,
  { custom = false } = {},
): void {
  const scratch = mkdtempSync(join(tmpdir(), 'zx-rc2-'))
  try {
    assemble(plugins.map(plugin => {
      const reviewed = inputs.candidates[plugin.name + '@' + plugin.version]
      for (const file of plugin.dependencyArtifacts ?? []) {
        const sha = inputs.sha256[basename(file)]
        if (!custom || sha) verifiedBytes(file, sha)
      }
      if (reviewed) return buildCandidate(plugin, scratch, inputs.sha256[reviewed]!)
      // A development manifest may add native rc.2 plugins. They still pass the Host identity
      // and compatibility checks in prepareDesktopPackageSet, without any engine rewrite.
      const sha = inputs.sha256[basename(plugin.tarball)]
      if (!custom || sha) verifiedBytes(plugin.tarball, sha)
      return plugin
    }))
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}
