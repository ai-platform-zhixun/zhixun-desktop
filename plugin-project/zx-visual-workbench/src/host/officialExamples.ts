import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { extname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isOfficialExampleFile } from '../shared/officialExamples'

const exampleRoot = new URL('./assets/echarts-examples/', import.meta.url)
const require = createRequire(import.meta.url)
const gpsPrefix = 'data/asset/data/gps/'
const mediaTypes: Record<string, string> = {
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.bin': 'application/octet-stream',
  '.hdr': 'application/octet-stream',
}
const noContent = { 'content-security-policy': "default-src 'none'; sandbox", 'x-content-type-options': 'nosniff' }

async function readExampleBytes(file: string, signal: AbortSignal): Promise<Buffer> {
  try {
    return await readFile(new URL(file, exampleRoot), { signal })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT' || !file.startsWith(gpsPrefix)
      || !/^gps_\d+\.bin$/.test(file.slice(gpsPrefix.length))) throw error
    const packageEntry = require.resolve('zx-visual-workbench-echarts-samples/package.json')
    return readFile(new URL(file.slice(gpsPrefix.length), pathToFileURL(packageEntry)), { signal })
  }
}

export async function readOfficialExampleFile(request: Request): Promise<Response> {
  const file = new URL(request.url).searchParams.get('file')
  // These are immutable packaged files. Resolve only names inside the dedicated asset tree.
  if (!isOfficialExampleFile(file) || !mediaTypes[extname(file)]) {
    return new Response(null, { status: 404, headers: noContent })
  }
  try {
    const data = await readExampleBytes(file, request.signal)
    return new Response(new Uint8Array(data), { headers: {
      ...noContent,
      'content-type': mediaTypes[extname(file)],
      'cache-control': 'public, max-age=31536000, immutable',
    } })
  } catch (error) {
    if (['ENOENT', 'MODULE_NOT_FOUND'].includes((error as NodeJS.ErrnoException).code ?? '')) {
      return new Response(null, { status: 404, headers: noContent })
    }
    throw error
  }
}
