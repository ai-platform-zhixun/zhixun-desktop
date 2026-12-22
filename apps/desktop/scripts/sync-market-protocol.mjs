/** Verify or refresh Electron's build-time market policy sources from the Server protocol. */
import { readFile, writeFile } from 'node:fs/promises'

const [mode, unexpected] = process.argv.slice(2)
if ((mode !== '--write' && mode !== '--check') || unexpected !== undefined) {
  throw new Error('Usage: node apps/desktop/scripts/sync-market-protocol.mjs --check|--write')
}

const source = new URL('../../../../zhixun-server/packages/protocol/src/', import.meta.url)
const desktop = new URL('../src/enterprise-market/protocol/', import.meta.url)
for (const name of ['protocol.ts', 'signing.ts', 'validation.ts']) {
  const current = await readFile(new URL(name, source), 'utf8')
  const output = new URL(name, desktop)
  if (mode === '--write') await writeFile(output, current)
  else {
    const local = await readFile(output, 'utf8')
    if (current.replaceAll('\r\n', '\n') !== local.replaceAll('\r\n', '\n')) throw new Error(`Market protocol changed: ${name}`)
  }
}
console.log(mode === '--check' ? 'Desktop market policy sources match Server.' : 'Desktop market policy sources refreshed.')
