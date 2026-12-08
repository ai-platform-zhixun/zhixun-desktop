import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { fileURLToPath } from 'node:url'

const root = realpathSync(fileURLToPath(new URL('..', import.meta.url)))
const output = resolve(root, 'dist')
const installedDiagnostic = 'check-profile-host-tree.mjs'
const { values } = parseArgs({ options: { clean: { type: 'boolean' } } })

function cleanOutput() {
  mkdirSync(output, { recursive: true })
  if (realpathSync(output) !== output) throw new Error('dist must be a local build directory')
  // Older release tarballs can still be in dist while other builds use them.
  for (const name of readdirSync(output)) {
    if (name === 'types' || name === 'assets' || name === installedDiagnostic
      || /^(?:index|client(?:-[a-z-]+)?)\.js(?:\.map)?$/u.test(name)) {
      rmSync(resolve(output, name), { recursive: true, force: true })
    }
  }
}

function runNode(script, ...args) {
  execFileSync(process.execPath, [resolve(root, script), ...args], { cwd: root, stdio: 'inherit' })
}

if (values.clean) {
  cleanOutput()
} else {
  const stage = mkdtempSync(resolve(root, '.sidebar-build-'))
  try {
    runNode('scripts/build-mermaid-frame-asset.mjs')
    runNode('node_modules/typescript/bin/tsc', '-p', 'tsconfig.build.json', '--outDir', resolve(stage, 'types'))
    runNode('node_modules/tsdown/dist/run.mjs', '--out-dir', stage)

    cpSync(resolve(root, 'scripts', installedDiagnostic), resolve(stage, installedDiagnostic))
    const assets = resolve(stage, 'assets')
    cpSync(resolve(root, 'src/assets'), assets, { recursive: true })
    const licenses = resolve(assets, 'licenses')
    mkdirSync(licenses)
    for (const name of ['ws', 'yaml']) {
      cpSync(resolve(root, 'node_modules', name, 'LICENSE'), resolve(licenses, name + '.txt'))
    }

    cleanOutput()
    cpSync(stage, output, { recursive: true })
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}
