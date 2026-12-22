import { useEffect, useState } from 'react'
import { hostPreviewUrl } from './hostTransport'

import { staticPreviewDocument } from './staticPreview'
const SITE = '/api/worktable/site/'

/** Accept navigations, not executable URL schemes. Keep saved URLs free of capabilities. */
export function previewTarget(input: string, base: string) {
  const url = new URL(input, base)
  const own = new URL(base)
  const sameHost = url.protocol === own.protocol && url.host === own.host
  if (!sameHost || url.username || url.password || !url.pathname.startsWith(SITE)) {
    throw new Error('Unsupported preview URL')
  }
  const segments = url.pathname.slice(SITE.length).split('/')
  const root = decodeURIComponent(segments.shift() ?? '')
  if (!/^(?:[a-z]:[\\/]|\/(?![\\/]))/i.test(root)) throw new Error('Invalid preview directory')
  const relative = segments.map(decodeURIComponent)
  if (relative.some(s => s === '..' || /[\\/\0]/.test(s))) throw new Error('Invalid preview path')
  return { root, relative: relative.map(encodeURIComponent).join('/') }
}

/** Untrusted project pages never share the host's document origin or storage. */
export function SandboxedFrame(props: { url: string; title?: string; reloadKey: number; unavailable: string }) {
  const [markup, setMarkup] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    let token: string | undefined
    const revoke = (value: string) => { void fetch('/api/worktable/preview', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ revoke: value }), keepalive: true,
    }).catch(() => {}) }
    const controller = new AbortController()
    setMarkup('')
    setError('')
    void (async () => {
      if (!props.url) throw new Error('Missing local preview')
      const target = previewTarget(props.url, location.href)
      const response = await fetch('/api/worktable/preview', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ root: target.root }),
      })
      if (!response.ok) throw new Error('Preview HTTP ' + response.status)
      const grant = await response.json()
      if (typeof grant.token !== 'string' || !/^[\w-]{32}$/.test(grant.token) || grant.base !== '/api/worktable/preview-static/' + grant.token + '/') throw new Error('Invalid preview grant')
      token = grant.token
      if (!alive) { revoke(token!); token = undefined; return }
      const directory = new URL(hostPreviewUrl(grant.base), location.href).href
      const source = new URL(target.relative, directory).href
      const result = await fetch(source, { signal: controller.signal, redirect: 'error', credentials: 'omit' })
      if (!result.ok) throw new Error('Preview HTTP ' + result.status)
      const html = await result.text()
      if (alive) setMarkup(staticPreviewDocument(html, source, directory))
    })().catch(() => {
      if (token) { revoke(token); token = undefined }
      if (alive) setError(props.unavailable)
    })
    return () => { alive = false; controller.abort(); if (token) revoke(token) }
  }, [props.url, props.reloadKey, props.unavailable])
  if (error) return <div className="dsh-wt_paneWip"><span className="dsh-wt_paneWipText">{error}</span></div>
  return <iframe key={props.reloadKey} className="dsh-wt_paneFrame" srcDoc={markup}
    data-source-url={props.url} title={props.title ?? ''} sandbox="" referrerPolicy="no-referrer" />
}
