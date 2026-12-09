const staticElements = new Set([
  'article', 'aside', 'b', 'blockquote', 'br', 'caption', 'code', 'col', 'colgroup', 'dd',
  'details', 'div', 'dl', 'dt', 'em', 'figcaption', 'figure', 'footer', 'h1', 'h2', 'h3',
  'h4', 'h5', 'h6', 'header', 'hr', 'i', 'img', 'kbd', 'li', 'link', 'main', 'mark',
  'nav', 'ol', 'p', 'pre', 's', 'section', 'small', 'span', 'strong', 'style', 'sub',
  'summary', 'sup', 'table', 'tbody', 'td', 'th', 'thead', 'tfoot', 'tr', 'u', 'ul',
])
const dropContents = new Set(['applet', 'audio', 'embed', 'iframe', 'math', 'object', 'script', 'svg', 'template', 'video'])
const staticAttributes = new Set([
  'alt', 'class', 'colspan', 'dir', 'height', 'id', 'lang', 'open', 'role', 'rowspan',
  'scope', 'style', 'title', 'width',
])

function localResource(input: string, page: URL, directory: URL, allowedStylesheet?: URL) {
  try {
    const resource = new URL(input, page)
    if (resource.origin === directory.origin && !resource.username && !resource.password
        && (resource.pathname.startsWith(directory.pathname) || resource.href === allowedStylesheet?.href)) {
      return resource.href
    }
  } catch {
    // Invalid URLs have no representation in a static preview.
  }
}

/** Render the local page as inert markup. Only assets in the mounted directory can load. */
export function staticPreviewDocument(html: string, source: string, directory: string): string {
  const page = new URL(source)
  const root = new URL(directory)
  const skin = new URL('/api/worktable/template/dshell.css', root)
  const template = document.createElement('template')
  template.innerHTML = html
  for (const element of template.content.querySelectorAll('*')) {
    const tag = element.localName
    if (dropContents.has(tag) || element.namespaceURI !== 'http://www.w3.org/1999/xhtml') {
      element.remove()
      continue
    }
    if (!staticElements.has(tag)) {
      element.replaceWith(...element.childNodes)
      continue
    }
    const input = element.getAttribute(tag === 'link' ? 'href' : 'src') ?? ''
    const stylesheet = tag === 'link' && element.getAttribute('rel')?.toLowerCase() === 'stylesheet'
    for (const attribute of Array.from(element.attributes)) {
      if (!staticAttributes.has(attribute.name)) element.removeAttribute(attribute.name)
    }
    if (tag === 'link' || tag === 'img') {
      const url = input && localResource(input, page, root, stylesheet ? skin : undefined)
      if (!url || (tag === 'link' && !stylesheet)) {
        if (tag === 'img') element.replaceWith(element.getAttribute('alt') ?? '')
        else element.remove()
        continue
      }
      if (stylesheet) {
        element.setAttribute('rel', 'stylesheet')
        element.setAttribute('href', url)
      } else {
        element.setAttribute('src', url)
      }
    }
  }

  const csp = document.createElement('meta')
  csp.httpEquiv = 'Content-Security-Policy'
  csp.content = [
    "default-src 'none'", "connect-src 'none'", "form-action 'none'",
    'base-uri ' + root.href,
    "style-src 'unsafe-inline' " + root.href + ' ' + skin.href,
    'img-src ' + root.href + ' data:',
    'font-src ' + root.href + ' data:',
  ].join('; ')
  const base = document.createElement('base')
  base.href = new URL('.', page).href
  return '<!doctype html><html><head><meta charset="utf-8">' + csp.outerHTML + base.outerHTML
    + '</head><body>' + template.innerHTML + '</body></html>'
}
