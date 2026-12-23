import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { c, x } from 'tar'
import { DESKTOP_PILOT_REACT } from '../src/core-package-set.ts'
import { adaptOfficeTitle, adaptOfficeBrand, adaptOfficeEngine, adaptOfficeHome, adaptOfficeHost } from './pilot-candidate-office.ts'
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

function unpackVerified(file: string, scratch: string, approved: string): string {
  const bytes = verifiedBytes(file, approved)
  const cwd = mkdtempSync(join(scratch, 'source-'))
  const source = join(cwd, 'original.tgz')
  writeFileSync(source, bytes, { flag: 'wx' })
  x({ cwd, file: source, sync: true, strict: true })
  return cwd
}

function packDirectory(cwd: string, original: string): string {
  const file = join(cwd, basename(original))
  c({ cwd, file, sync: true, strict: true, portable: true, gzip: true, noMtime: true }, ['package'])
  return file
}

function prepareDependency(file: string, custom: boolean): string {
  const sha = inputs.sha256[basename(file)]
  if (!custom || sha) verifiedBytes(file, sha)
  return file
}

/** Only repackage a reviewed local input. Never modify the original archive or grant runtime exemptions. */
export function buildCandidate(
  plugin: ResolvedDesktopPilotPlugin, scratch: string, approved: string,
): ResolvedDesktopPilotPlugin {
  const cwd = unpackVerified(plugin.tarball, scratch, approved)
  const path = join(cwd, 'package/package.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  if (manifest.name !== plugin.name || manifest.version !== plugin.version || typeof manifest.engines?.dsh !== 'string') {
    throw new Error('Desktop pilot: inconsistent input ' + plugin.name)
  }
  manifest.engines.dsh = '0.3.0-rc.2'
  // Keep the source constraints for provenance. Only digest-approved candidate copies
  // target this exact desktop Host and renderer. Leave unrelated peer ranges intact.
  const originalPeers = { ...manifest.peerDependencies }
  for (const name of Object.keys(originalPeers)) {
    if (name.startsWith('@deepseek-ai/dsh-')) manifest.peerDependencies[name] = manifest.engines.dsh
    if (name === 'react' || name === 'react-dom') manifest.peerDependencies[name] = DESKTOP_PILOT_REACT
  }
  manifest.zhixunCandidate = { sourceSha256: approved, originalPeers }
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
  if (plugin.name === 'zx-office') {
    const shell = join(cwd, 'package/dist/engine/shell/out/main/index.js')
    writeFileSync(shell, adaptOfficeEngine(readFileSync(shell, 'utf8')))
    if (plugin.version === '0.21.8') {
      const home = join(cwd, 'package/dist/client.js')
      writeFileSync(home, adaptOfficeHome(readFileSync(home, 'utf8')))
    } else if (plugin.version === '0.30.0') {
      const home = join(cwd, 'package/dist/client.js')
      writeFileSync(home, adaptOfficeBrand(readFileSync(home, 'utf8')))
      for (const editor of ['sheets', 'slides'] as const) {
        const file = join(cwd, 'package/dist/engine', editor, 'out/renderer/index.html')
        writeFileSync(file, adaptOfficeTitle(readFileSync(file, 'utf8'), editor))
      }
      const host = join(cwd, 'package/dist/index.js')
      writeFileSync(host, adaptOfficeHost(readFileSync(host, 'utf8')))
    }
  }
  writeFileSync(path, JSON.stringify(manifest, null, 2) + '\n')
  return { ...plugin, tarball: packDirectory(cwd, plugin.tarball) }
}

export function withCandidatePlugins(
  plugins: readonly ResolvedDesktopPilotPlugin[], assemble: (prepared: ResolvedDesktopPilotPlugin[]) => void,
  { custom = false } = {},
): void {
  const scratch = mkdtempSync(join(tmpdir(), 'zx-rc2-'))
  try {
    assemble(plugins.map(plugin => {
      const reviewed = inputs.candidates[plugin.name + '@' + plugin.version]
      const candidate = plugin.dependencyArtifacts ? {
        ...plugin, dependencyArtifacts: plugin.dependencyArtifacts.map(file => prepareDependency(file, custom)),
      } : plugin
      if (reviewed) return buildCandidate(candidate, scratch, inputs.sha256[reviewed]!)
      // A development manifest may add native rc.2 plugins. They still pass the Host identity
      // and compatibility checks in prepareDesktopPackageSet, without any engine rewrite.
      const sha = inputs.sha256[basename(plugin.tarball)]
      if (!custom || sha) verifiedBytes(plugin.tarball, sha)
      return candidate
    }))
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}
