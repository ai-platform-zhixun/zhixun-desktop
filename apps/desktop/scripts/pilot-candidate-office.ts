import { readFileSync } from 'node:fs'

// Only for the two SHA256-pinned Windows archives. Retire once Office ships a native rc.2 bundle.
function rewrite(js: string, from: string, to: string, count = 1): string {
  const parts = js.split(from)
  if (parts.length !== count + 1) throw new Error('Desktop pilot: unexpected Office code at ' + from)
  return parts.join(to)
}

// Match the exact HTML title, never editor content, filenames or model instructions.
export function adaptOfficeTitle(html: string, editor: 'sheets' | 'slides'): string {
  const [from, to] = editor === 'sheets' ? ['GenOffice Sheets', '智询表格'] : ['GenOffice Slides', '智询演示']
  return rewrite(html, `<title>${from}</title>`, `<title>${to}</title>`)
}

/** Use the same employee mark as the Desktop shell in the approved 0.30.0 archive. */
export function adaptOfficeBrand(js: string): string {
  const image = /(\/\/ src\/assets\/icon\.png\nvar icon_default = "data:image\/png;base64,)[A-Za-z0-9+/]+=*";/g
  const matches = Array.from(js.matchAll(image))
  if (matches.length !== 1) throw new Error('Desktop pilot: unexpected Office home brand binding')
  const icon = readFileSync(new URL('../resources/dce-harness/icon.png', import.meta.url)).toString('base64')
  return js.replace(image, (_, prefix: string) => prefix + icon + '";')
}

export function adaptOfficeHome(js: string): string {
  // In 0.21.8 the recent-file lookup sets ready in finally, even if startup failed.
  // Keep Refresh available without letting an unavailable engine accept new files.
  const props = '        drafts,\n        ready,\n        busy,'
  return rewrite(js, props, props.replace('ready,', 'ready: ready && views.docs.state.ready && !views.docs.problem,'))
}

export function adaptOfficeHost(js: string): string {
  const catalog = 'this.host.get("modelController").catalog()'
  js = rewrite(js, 'this.host.get("sessionController").modelCatalog()', catalog)
  js = rewrite(js, 'p.modelCatalog()', catalog)
  const lookup = 'e.get("workspaceRegistry").resolveByPath($(t,"..","workspace"))'
  // The registry canonicalizes an existing directory. A fresh profile has none until
  // the first Office conversation. Never create it on read or swallow access failures.
  return rewrite(js, lookup, lookup + '.catch(err => { if (err.code === "ENOENT") return undefined; throw err })')
}

// This source executes in the Office main process, never the browser. Use Electron 44
// Blob and ClipboardItem, keeping the original marker checks and ownership checks.
export const officeClipboardSource = String.raw`
const zxClipboard = (() => {
  const { clipboard, ClipboardItem, nativeImage } = electronDialog
  const marker = format => 'electron application/osclipboard;format="' + format + '"'
  async function bytes(type) {
    const item = (await clipboard.read()).find(entry => entry.types.includes(type))
    return item ? Buffer.from(await (await item.getType(type)).arrayBuffer()) : Buffer.alloc(0)
  }
  return {
    readBuffer: format => bytes(marker(format)),
    writeBuffer: (format, data) => clipboard.write([new ClipboardItem({ [marker(format)]: new Blob([data]) })]),
    readHTML: async () => (await bytes('text/html')).toString('utf8'),
    readImage: async () => {
      const png = await bytes('image/png')
      return png.length ? nativeImage.createFromBuffer(png) : nativeImage.createEmpty()
    },
    write: ({ image, html }) => clipboard.write([new ClipboardItem({
      'image/png': new Blob([image.toPNG()], { type: 'image/png' }),
      'text/html': html,
    })]),
  }
})()
`

export function adaptOfficeEngine(js: string): string {
  const binding = 'const electronDialog = require("electron");'
  const replace = (from: string, to: string, count = 1) => { js = rewrite(js, from, to, count) }
  for (const event of ['copy-slides', 'clipboard-external', 'clipboard-probe', 'copy-elements', 'copy-elements-image']) {
    const start = 'electronDialog.ipcMain.handle("slides:' + event + '", '
    replace(start + '(', start + 'async (')
  }
  for (const name of ['markerBufferMatches', 'markerHtmlMatches', 'elementClipboardMarkerMatches',
    'canWriteElementClipboardImage', 'writeElementClipboardImage']) {
    replace('function ' + name + '(', 'async function ' + name + '(')
  }
  replace('const clipboardMarker = (', 'const clipboardMarker = async (')
  replace('markerBufferMatches(token) || markerHtmlMatches(token)', 'await markerBufferMatches(token) || await markerHtmlMatches(token)')
  replace('&& elementClipboardMarkerMatches(', '&& await elementClipboardMarkerMatches(', 3)
  replace('!elementClipboardMarkerMatches(', '!await elementClipboardMarkerMatches(')
  replace('!canWriteElementClipboardImage(', '!await canWriteElementClipboardImage(')
  replace('&& clipboardMarker(', '&& await clipboardMarker(', 2)
  for (const key of ['ELEMENT_CLIPBOARD_FORMAT', 'format2']) {
    replace('electronDialog.clipboard.readBuffer(' + key + ')', '(await zxClipboard.readBuffer(' + key + '))')
  }
  replace('electronDialog.clipboard.readHTML()', '(await zxClipboard.readHTML())')
  replace('electronDialog.clipboard.readImage()', 'await zxClipboard.readImage()')
  replace('electronDialog.clipboard.writeBuffer(', 'await zxClipboard.writeBuffer(', 2)
  replace('electronDialog.clipboard.write({', 'await zxClipboard.write({', 2)
  replace('const text = electronDialog.clipboard.readText();', 'const text = await electronDialog.clipboard.readText();')
  // The menu needs only availability. Do not read system clipboard contents on opening Slides.
  replace('if (electronDialog.clipboard.availableFormats().some((f) => f.startsWith("image/"))) return true;',
    'if (await electronDialog.clipboard.has("image/png")) return true;')
  replace('return electronDialog.clipboard.readText().trim().length > 0;', 'return electronDialog.clipboard.has("text/plain");')
  replace('if (typeof text === "string") electronDialog.clipboard.writeText(text);',
    'if (typeof text === "string") return electronDialog.clipboard.writeText(text);')
  return rewrite(js, binding, binding + '\n' + officeClipboardSource + ';\n')
}
