function assertLoopback(url: URL) {
  if (!['127.0.0.1', '[::1]'].includes(url.hostname) || url.username || url.password) {
    throw new Error('Desktop Worktable requires the local Host')
  }
}

/** Web and Desktop share HTTP routes; Desktop exposes its Host URL for streams. */
export function hostWebSocketUrl(
  path: string,
  surface: { href: string; protocol: string; streamBaseUrl?: string } = {
    href: location.href,
    protocol: location.protocol,
    streamBaseUrl: (globalThis as any).__DSH_TRANSPORT__?.streamBaseUrl,
  },
): string {
  const desktop = surface.protocol === 'dsh-app:'
  if (desktop && !surface.streamBaseUrl) throw new Error('Desktop Host stream URL unavailable')
  const url = new URL(path, desktop ? surface.streamBaseUrl : surface.href)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Unsupported Host transport protocol: ' + url.protocol)
  }
  if (desktop) assertLoopback(url)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.href
}

/** Desktop preview assets use the Host HTTP origin with a read-only capability. */
export function hostPreviewUrl(
  path: string,
  surface: { protocol: string; streamBaseUrl?: string } = {
    protocol: location.protocol,
    streamBaseUrl: (globalThis as any).__DSH_TRANSPORT__?.streamBaseUrl,
  },
): string {
  if (!path.startsWith('/api/worktable/preview-static/')) throw new Error('Invalid preview path')
  if (surface.protocol !== 'dsh-app:') return path
  if (!surface.streamBaseUrl) throw new Error('Desktop Host preview URL unavailable')
  const url = new URL(path, surface.streamBaseUrl)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('Unsupported Host preview protocol')
  assertLoopback(url)
  // Opaque sandbox requests cannot pass Desktop's dsh-app Origin fence. This
  // read-only capability needs no Host cookie, so its assets use the Host origin.
  return url.href
}
