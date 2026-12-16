import { createServer } from 'node:http'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const pluginRoot = resolve(import.meta.dirname, '..')
export const workspaceModules = resolve(pluginRoot, '../../node_modules/.pnpm')
export const requireWorkspace = createRequire(import.meta.url)
export const chartSamples = JSON.parse(await readFile(join(pluginRoot, 'vendor/echarts-examples/manifest.json'), 'utf8')).entries

export async function startSamplePreview({ executablePath, viewport }) {
  const { build } = requireWorkspace(join(workspaceModules, 'esbuild@0.28.2/node_modules/esbuild'))
  const { chromium } = requireWorkspace(join(workspaceModules, 'playwright@1.61.1/node_modules/playwright'))
  const temp = await mkdtemp(join(tmpdir(), 'zx-sample-preview-'))
  let server
  let browser
  const close = async () => {
    await browser?.close()
    if (server?.listening) await new Promise(resolve => server.close(resolve))
    await rm(temp, { recursive: true, force: true })
  }
  try {
    const output = join(temp, 'example-routes.mjs')
    await build({
      entryPoints: [join(pluginRoot, 'src/host/officialExamples.ts')],
      outfile: output, bundle: true, format: 'esm', platform: 'node',
      define: { 'import.meta.url': JSON.stringify(pathToFileURL(join(pluginRoot, 'dist/index.js')).href) },
    })
    const { readOfficialExampleFile } = await import(pathToFileURL(output))
    const fixture = (await build({
      stdin: {
        resolveDir: pluginRoot,
        contents: `
          import { connectOfficialExample, officialExampleDocument } from './src/client/officialExamples/sandbox'
          import { getOfficialExample } from './src/shared/officialExamples'
          const params = new URLSearchParams(location.search)
          const sample = getOfficialExample(params.get('id'))
          const frame = document.createElement('iframe')
          frame.style.cssText = 'display:block;border:0;width:100vw;height:100vh'
          frame.sandbox = 'allow-scripts'
          frame.srcdoc = officialExampleDocument(sample, params.get('theme') === 'dark' ? 'dark' : 'light', 'zh', params.has('thumbnail'))
          frame.onload = () => {
            const disconnect = connectOfficialExample(frame)
            window.addEventListener('pagehide', disconnect, { once: true })
          }
          document.body.append(frame)
        `,
      },
      bundle: true, platform: 'browser', write: false,
    })).outputFiles[0].text
    server = createServer(async (incoming, outgoing) => {
      try {
        const url = new URL(incoming.url, `http://${incoming.headers.host}`)
        const request = new Request(url)
        const result = url.pathname === '/api/zx-visual-workbench/echarts-example-file' ? await readOfficialExampleFile(request)
          : url.pathname === '/fixture.js' ? new Response(fixture, { headers: { 'content-type': 'text/javascript; charset=utf-8' } })
          : new Response('<!doctype html><style>body{margin:0;overflow:hidden}</style><body><script defer src="/fixture.js"></script></body>',
            { headers: { 'content-type': 'text/html; charset=utf-8' } })
        outgoing.writeHead(result.status, Object.fromEntries(result.headers))
        outgoing.end(Buffer.from(await result.arrayBuffer()))
      } catch (error) {
        outgoing.writeHead(500)
        outgoing.end(String(error))
      }
    })
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
    const origin = `http://127.0.0.1:${server.address().port}`
    browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] })
    const context = await browser.newContext({ viewport })
    await context.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort())
    return { close, context, origin }
  } catch (error) {
    await close()
    throw error
  }
}
