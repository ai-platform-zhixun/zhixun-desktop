import { isOfficialExampleFile, officialExampleFilePath, type OfficialExample } from '../../shared/officialExamples'
import type { Lang } from '../i18n'
import { COMPACT_CSS, compactClass } from '../runtime/compactStyle'
import { DEFAULT_FONT_STACK, FONT_STACK, THEME } from '../registry/toolkit'

/** This function runs inside the opaque iframe and has no references to the parent bundle. */
function bootstrapSandbox() {
  window.addEventListener('message', function connect(event) {
    if (event.source !== window.parent || event.data !== 'zx-echarts-demo' || !event.ports[0]) return
    window.removeEventListener('message', connect)
    const port = event.ports[0]
    let seq = 0
    const waiting = new Map()
    port.onmessage = ({ data }) => {
      const waiter = waiting.get(data.id)
      if (!waiter) return
      waiting.delete(data.id)
      if (data.bytes instanceof ArrayBuffer) waiter.resolve(new Blob([data.bytes], { type: data.type }))
      else waiter.reject(new Error(data.error))
    }
    const fetchAsset = (file: string): Promise<Blob> => new Promise((resolve, reject) => {
      const id = ++seq
      waiting.set(id, { resolve, reject })
      port.postMessage({ id, file })
    })
    const load = async (file: string) => {
      const src = URL.createObjectURL(await fetchAsset(file))
      try {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script')
          script.src = src
          script.onload = () => resolve()
          script.onerror = () => reject(new Error(file))
          document.head.append(script)
        })
      } finally {
        URL.revokeObjectURL(src)
      }
    }
    const page = document.documentElement
    page.style.setProperty('--dsw-font-family', page.dataset.fontFamily ?? '')
    Object.assign(window, { zxExampleAsset: fetchAsset, zxExampleScript: load })
    window.addEventListener('pagehide', () => port.close(), { once: true })
    void (async () => {
      await load('runtime/echarts.js')
      if (page.dataset.webgl === 'true') await load('runtime/echarts-gl.js')
      await load('cdn/jquery@3.7.1/dist/jquery.min.js')
      await load('runtime/runner.js')
      await load('examples/' + page.dataset.example + '.js')
    })().catch(error => {
      page.dataset.state = 'error'
      document.getElementById('state')!.textContent = String(error)
      console.error(error)
    })
  })
}

export function officialExampleDocument(example: OfficialExample, theme: 'light' | 'dark', lang: Lang, thumbnail = false,
  fontFamily = DEFAULT_FONT_STACK): string {
  const csp = `default-src 'none'; script-src 'unsafe-inline' blob:${example.webgl ? " 'unsafe-eval'" : ''}; style-src 'unsafe-inline'; img-src data: blob:; connect-src blob:; base-uri 'none'; form-action 'none'`
  const frameTheme = example.dark ? 'dark' : theme
  const encodedFont = fontFamily.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
  return `<!doctype html><html lang="${lang}" class="${compactClass(frameTheme)}" data-theme="${frameTheme}"
    data-webgl="${example.webgl}" data-example="${example.id}" data-state="loading" data-thumbnail="${thumbnail}" data-font-family="${encodedFont}">
    <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="${csp}">
    <style>
      ${COMPACT_CSS}
      html,body,#chart{margin:0;width:100%;height:100%;overflow:hidden}
      body{font:13px/1.4 ${FONT_STACK};color:${THEME.title};background:${THEME.card}}
      button,input,select,textarea{font-family:inherit}
      #state{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none}
      [data-state=ready] #state{display:none}#controls{position:absolute;top:8px;right:8px;max-width:45%;z-index:3}
      [data-thumbnail=true] #controls{display:none}
      #controls summary{cursor:pointer}#controls div{display:grid;gap:6px;padding:6px}
      #controls label{display:grid;gap:3px}#controls input,#controls select{max-width:100%}
      #controls details{padding:6px;border:1px solid ${THEME.cardBorder};border-radius:5px;background:${THEME.card}}
    </style>
    <body><div id="chart"></div><div id="state" role="status">${lang === 'zh' ? '正在加载示例' : 'Loading example'}</div>
    <div id="controls"></div><script>(${bootstrapSandbox.toString()})()</script></body></html>`
}

export function connectOfficialExample(frame: HTMLIFrameElement): () => void {
  const client = frame.contentWindow
  if (!client) return () => {}
  const controller = new AbortController()
  const channel = new MessageChannel()
  channel.port1.onmessage = ({ data }) => {
    if (!Number.isSafeInteger(data?.id) || !isOfficialExampleFile(data?.file)) return
    const { id, file } = data
    void (async () => {
      const response = await fetch(officialExampleFilePath(file), { signal: controller.signal })
      if (!response.ok) throw new Error(`Missing packaged asset: ${file}`)
      const bytes = await response.arrayBuffer()
      channel.port1.postMessage({ id, bytes, type: response.headers.get('content-type') ?? '' }, [bytes])
    })().catch(error => {
      if (!controller.signal.aborted) channel.port1.postMessage({ id, error: String(error) })
    })
  }
  client.postMessage('zx-echarts-demo', '*', [channel.port2])
  return () => {
    controller.abort()
    channel.port1.close()
  }
}
