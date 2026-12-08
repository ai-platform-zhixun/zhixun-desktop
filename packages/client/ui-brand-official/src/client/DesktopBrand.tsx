import type { SidebarBrandMarkOwnerProps } from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type { HeroBrandMarkOwnerProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import css from './DesktopBrand.module.css'

function desktopAnimatedMarkSrc(): string | undefined {
  return document.querySelector<HTMLMetaElement>('meta[name="dsh-desktop-product-mark"]')?.content
}

/** Render the desktop animation at the sidebar's requested size. */
export function DesktopBrandMark({ size }: SidebarBrandMarkOwnerProps) {
  const src = desktopAnimatedMarkSrc()
  return src ? <img data-dce-brand-mark src={src} width={size} height={size} alt="" style={{ objectFit: 'contain' }} /> : null
}

/** Play the desktop logo's frame animation inside the greeting.
 * @param props Mark size from the conversation.
 * @returns The decorative animated logo.
 */
export function DesktopHeroMark({ size }: HeroBrandMarkOwnerProps) {
  return (
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet="/icon.png" />
      <img data-dce-hero-mark className={css.heroMark} src={desktopAnimatedMarkSrc() ?? '/icon.png'}
        width={size} height={size} alt="" />
    </picture>
  )
}

/** Render the fixed Chinese greeting for a new desktop conversation.
 * @returns The greeting text with its language.
 */
export function DesktopHeroTitle() {
  return <span className={css.heroTitle} lang="zh-CN">让我们一起拥抱智能时代</span>
}

/** Render the desktop names using the sidebar's wordmark typography. */
export function DesktopBrandName() {
  const name = document.querySelector<HTMLMetaElement>('meta[name="dsh-desktop-product"]')?.content
  const localName = document.querySelector<HTMLMetaElement>('meta[name="dsh-desktop-product-local-name"]')?.content
  if (!localName) return <span>{name}</span>
  return <span className={css.wordmark} data-dce-wordmark>
    <span lang="zh-CN">{localName}</span>
    <span className={css.englishName} lang="en">{name}</span>
  </span>
}
