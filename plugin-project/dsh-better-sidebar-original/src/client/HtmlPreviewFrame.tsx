import { useEffect, useState, type ReactNode } from 'react'
import { hostHttpBase } from './desktop-env.ts'
import { inlineableUrl, inlineHtmlDocument } from './html-preview-inline.ts'

/** One preview frame; `src` is the route URL of the saved HTML file. */
export interface HtmlPreviewFrameProps {
  /** Absolute (or page-relative) `/sidebar/html/...` URL. */
  src: string
  title: string
  className?: string
  /** Accepted for callers shared with older builds. Preview always stays sandboxed. */
  sandboxed: boolean
  /** The page base; injected for tests. Defaults to `hostHttpBase()`. */
  baseUrl?: string
}

/** Fetch one same-origin resource for the inliner. */
async function fetchInlineResource(url: string, signal: AbortSignal): Promise<{ bytes: Uint8Array; mediaType: string } | undefined> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-cache', redirect: 'error', signal })
  if (!response.ok) return undefined
  const mediaType = (response.headers.get('content-type') ?? '').split(';')[0]?.trim() || 'application/octet-stream'
  return { bytes: new Uint8Array(await response.arrayBuffer()), mediaType }
}

/** Render local HTML and its inlined workspace assets in an opaque, static frame. */
export function HtmlPreviewFrame(props: HtmlPreviewFrameProps): ReactNode {
  const { src, title, className } = props
  const baseUrl = props.baseUrl ?? hostHttpBase()
  const [blobUrl, setBlobUrl] = useState<string | undefined>(undefined)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (src === '') {
      setBlobUrl(undefined)
      setFailed(false)
      return
    }
    const controller = new AbortController()
    let cancelled = false
    let objectUrl: string | undefined
    setBlobUrl(undefined)
    setFailed(false)
    void (async () => {
      try {
        const target = inlineableUrl(src, baseUrl)
        if (target === undefined || !/\/sidebar\/html(?:\/|$)/u.test(target.pathname)) throw new Error('Invalid local preview URL')
        const documentUrl = target.href
        const response = await fetch(documentUrl, {
          credentials: 'same-origin',
          cache: 'no-cache',
          redirect: 'error',
          signal: controller.signal,
        })
        if (!response.ok) throw new Error(`html preview fetch failed: ${response.status}`)
        const source = await response.text()
        const inlined = await inlineHtmlDocument(source, documentUrl, (url) => fetchInlineResource(url, controller.signal))
        if (cancelled || controller.signal.aborted) return
        objectUrl = URL.createObjectURL(new Blob([inlined], { type: 'text/html;charset=utf-8' }))
        setBlobUrl(objectUrl)
      } catch {
        if (cancelled || controller.signal.aborted) return
        setFailed(true)
      }
    })()
    return () => {
      cancelled = true
      controller.abort()
      if (objectUrl !== undefined) URL.revokeObjectURL(objectUrl)
    }
  }, [src, baseUrl])

  return (
    <iframe
      className={className}
      src={blobUrl}
      srcDoc={failed ? '<!doctype html><title>HTML</title>' : undefined}
      sandbox=""
      referrerPolicy="no-referrer"
      allow=""
      title={title}
    />
  )
}
