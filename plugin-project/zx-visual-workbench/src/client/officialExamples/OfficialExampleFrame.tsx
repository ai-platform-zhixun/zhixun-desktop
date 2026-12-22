import { useEffect, useRef, useState } from 'react'
import type { OfficialExample } from '../../shared/officialExamples'
import type { Lang } from '../i18n'
import { useHostFontFamily } from '../runtime/useHostFontFamily'
import { connectOfficialExample, officialExampleDocument } from './sandbox'

const themeAttribute = 'data-ds-dark-theme'

export function OfficialExampleFrame({ example, lang, theme, thumbnail }: {
  example: OfficialExample
  lang?: Lang
  theme?: 'light' | 'dark'
  thumbnail?: boolean
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const fontFamily = useHostFontFamily()
  const disconnect = useRef<() => void>()
  const [canvasTheme, setCanvasTheme] = useState<'dark' | 'light'>('light')
  useEffect(() => {
    if (theme || !frame.current) return
    const compact = frame.current.closest('.zx-compact')
    const readTheme = () => setCanvasTheme(compact
      ? compact.classList.contains('zx-compact-light') ? 'light' : 'dark'
      : document.body.hasAttribute(themeAttribute) ? 'dark' : 'light')
    readTheme()
    const observer = new MutationObserver(readTheme)
    observer.observe(compact ?? document.body, { attributes: true, attributeFilter: ['class', themeAttribute] })
    return () => observer.disconnect()
  }, [theme])
  useEffect(() => () => disconnect.current?.(), [])
  const language = lang ?? (typeof document !== 'undefined' && document.documentElement.lang.startsWith('en') ? 'en' : 'zh')
  return <iframe ref={frame} sandbox="allow-scripts" referrerPolicy="no-referrer"
    title={example.name[language]} srcDoc={officialExampleDocument(example, theme ?? canvasTheme, language, thumbnail, fontFamily)}
    tabIndex={thumbnail ? -1 : undefined}
    onLoad={event => {
      disconnect.current?.()
      disconnect.current = connectOfficialExample(event.currentTarget)
    }}
    data-official-example-frame={example.id}
    style={{ display: 'block', width: '100%', height: '100%', border: 0 }} />
}
