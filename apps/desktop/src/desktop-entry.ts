/** Start the normal desktop or its packaged, local-only Office child. */
import { app } from 'electron'
import { createRequire } from 'node:module'
import { join } from 'node:path'

if (app.isPackaged && process.argv.includes('--zhixun-office-engine')) {
  // Only the sealed preinstalled package is executable here. No module path from
  // argv, a document, an environment variable or a working directory is loaded.
  if (process.env.ZX_OWNER_PID !== String(process.ppid) || !process.env.GENOFFICE_USER_DATA
    || !process.env.ZX_MODEL_SECRET || !process.env.GENOFFICE_WEB_TOKEN
    || process.env.ZX_ALLOW_MCP !== '0' || !process.argv.includes('--web-only')) {
    throw new Error('Invalid Office engine invocation')
  }
  const root = join(app.getAppPath(), 'dsh', 'node_modules', 'zx-office')
  const load = createRequire(import.meta.url)
  const manifest = load(join(root, 'package.json')) as { name: string; version: string }
  if (manifest.name !== 'zx-office' || manifest.version !== process.env.ZX_OFFICE_VERSION) {
    throw new Error('Incompatible Office runtime')
  }
  load(join(root, 'dist', 'engine', 'shell', 'out', 'main', 'local-only.cjs'))
} else {
  void import('./main.ts')
}
