import { Suspense, useEffect, useState, type ReactNode } from 'react'
import type { GlobalStandardProps, OwnerOf, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import { Button, FileTypeIcon, IconCloseOutlineRegular, classifyFileType } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { FontNotice } from './office/FontNotice.tsx'
import { TextPages } from './text/TextBody.tsx'
import { LoadedImage } from './image/ImageBody.tsx'
import { ZoomViewport, zoomSurfaceClass } from './zoom/ZoomViewport.tsx'
import { FIT_WIDTH, type ZoomPreference } from './zoom/types.ts'
import { LoadingIndicator } from './LoadingIndicator.tsx'
import { LazyPdfReader } from './pdf/LazyPdfBody.tsx'
import css from './PanelDocumentPreview.module.css'

type Props = Pick<GlobalStandardProps, 'useDocumentPortal'> & OwnerOf<'rightbar.document'> & PropsLocale<'sidebarPdf'> & {
  readonly imageText: PropsLocale<'sidebarImage'>['t']
  readonly officeText: PropsLocale<'sidebarOffice'>['t']
}
type Content = Awaited<ReturnType<Props['preview']['read']>>
const scrollport = (): void => {}

/** One foreground document, without Session navigation, drag-out or editing. */
export function PanelDocumentPreview(props: Props): ReactNode {
  return <Document key={props.preview.id} {...props} />
}

function Document({ preview, closeLabel, imageText, officeText, t, useDocumentPortal }: Props): ReactNode {
  const Portal = useDocumentPortal()
  const { name, signal, close, read } = preview
  const [content, setContent] = useState<Content | null>()
  const [zoom, setZoom] = useState<ZoomPreference>(FIT_WIDTH)
  const [page, setPage] = useState(1)
  useEffect(() => {
    if (signal.aborted) return
    let mounted = true
    void read(signal).then(
      result => { if (mounted && !signal.aborted) setContent(result) },
      () => { if (mounted && !signal.aborted) setContent(null) },
    )
    return () => { mounted = false }
  }, [read, signal])
  const loading = <LoadingIndicator label={t('loading')} />
  return <section className={css.panel} data-panel-document aria-label={name}
    onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); close() } }}>
    <header className={css.header}>
      <FileTypeIcon kind={classifyFileType(name)} size={18} />
      <strong title={name}>{name}</strong>
      {content?.kind === 'pdf' && content.missingFonts && <FontNotice Portal={Portal} fonts={content.missingFonts} t={officeText} />}
      <Button variant="outline" className={css.close} icon={<IconCloseOutlineRegular />} onClick={close}>{closeLabel}</Button>
    </header>
    <div className={css.body}>
      {content === undefined ? loading : content === null ?
        <p role="alert" className={css.error}>{officeText('invalid')}</p> :
        content.kind === 'unavailable' ? <p role="alert" className={css.error}>{content.message}</p> :
        content.kind === 'pdf' ? <Suspense fallback={loading}>
          <LazyPdfReader data={content.data} view={{ page, zoom }} pageVisible={setPage} setPreference={setZoom}
            signal={signal} scrollportRef={scrollport} ZoomViewport={ZoomViewport} zoomSurfaceClass={zoomSurfaceClass}
            t={t} loading={loading} />
        </Suspense> : content.kind === 'image' ?
          <LoadedImage url={content.url} name={name} preference={zoom} onPreference={setZoom} t={imageText}
            signal={signal} scrollportRef={scrollport} labels={{
              controls: t('zoomControls'), menu: t('zoomMenu'), out: t('zoomOut'), into: t('zoomIn'),
              fitWidth: t('zoomFitWidth'), value: percent => t('zoomValue', { percent }),
            }} /> :
          <TextPages pages={[{ offset: 1, text: content.text, lines: content.text.split('\n').length }]} />}
    </div>
  </section>
}
