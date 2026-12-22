// @vitest-environment jsdom
import { Context } from '@deepseek-ai/cordis'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import { apply, inject } from '../src/client/index.ts'
import { OfficialBrandMark, OfficialBrandName } from '../src/client/Brand.tsx'
import { DesktopBrandMark, DesktopBrandName, DesktopHeroMark, DesktopHeroTitle } from '../src/client/DesktopBrand.tsx'
import { apply as hostApply } from '../src/index.ts'

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const HOLES = [
  'sidebar.brand.mark',
  'sidebar.brand.name',
  'conversation.hero.frame',
] as const

const HERO_HOLE = 'conversation.hero.brand.mark'
const TITLE_HOLE = 'conversation.hero.brand.title'

async function bench(declare = true) {
  const ctx = new Context()
  await ctx.plugin(SlotRegistry).await()
  // The plugin injects `theme` because the whale reads the `useTheme` standard prop that service's owner publishes.
  ctx.provide('theme', {} as never)
  const slots = ctx.get('slots') as SlotRegistry
  const declareHoles = () => slots.register({
    name: 'root',
    children: Object.fromEntries([...HOLES, HERO_HOLE, TITLE_HOLE].map(name => [name, {
      kind: name === 'conversation.hero.frame' ? 'hoc' : 'single',
      scope: 'root',
    }])),
  } as never, () => null)
  const disposeHoles = declare ? declareHoles() : undefined
  return { ctx, slots, declareHoles, disposeHoles }
}

describe('official browser-brand plugin', () => {
  it('keeps the host Loader entry inert', () => {
    expect(hostApply).not.toThrow()
  })

  it('declares the slot registry and the theme owner of the useTheme prop', () => {
    expect(inject).toEqual(['slots', 'theme'])
  })

  it('keeps local sidebar branding and provides the same blank-home feedback', async () => {
    vi.stubEnv('DSH_CLIENT_BUILD_PROFILE', 'local')
    const subject = await bench()
    await subject.ctx.plugin({ inject: [...inject], apply }).await()
    expect(subject.slots.entries('sidebar.brand.mark')).toHaveLength(0)
    expect(subject.slots.entries('sidebar.brand.name')).toHaveLength(0)
    expect(subject.slots.entries('conversation.hero.frame')).toHaveLength(1)
  })

  it('fills declarations before or after apply and removes every occupant on teardown', async () => {
    vi.stubEnv('DSH_CLIENT_BUILD_PROFILE', 'official')
    const before = await bench()
    const fiber = before.ctx.plugin({ inject: [...inject], apply })
    await fiber.await()
    for (const hole of HOLES) expect(before.slots.entries(hole)).toHaveLength(1)

    before.disposeHoles?.()
    for (const hole of HOLES) expect(before.slots.entries(hole)).toHaveLength(0)
    before.declareHoles()
    await Promise.resolve()
    for (const hole of HOLES) expect(before.slots.entries(hole)).toHaveLength(1)

    await fiber.dispose()
    for (const hole of HOLES) expect(before.slots.entries(hole)).toHaveLength(0)

    const after = await bench(false)
    await after.ctx.plugin({ inject: [...inject], apply }).await()
    for (const hole of HOLES) expect(after.slots.entries(hole)).toHaveLength(0)
    after.declareHoles()
    await Promise.resolve()
    for (const hole of HOLES) expect(after.slots.entries(hole)).toHaveLength(1)
  })

  it('leaves the conversation hero on its declaring fallback even in official builds', async () => {
    vi.stubEnv('DSH_CLIENT_BUILD_PROFILE', 'official')
    const subject = await bench()
    await subject.ctx.plugin({ inject: [...inject], apply }).await()
    expect(subject.slots.entries(HERO_HOLE)).toHaveLength(0)
    expect(subject.slots.entries(TITLE_HOLE)).toHaveLength(0)
  })

  it('registers the whale as a self-contained frame layer without replacing the hero mark', async () => {
    vi.stubEnv('DSH_CLIENT_BUILD_PROFILE', 'official')
    const subject = await bench()
    const fiber = subject.ctx.plugin({ inject: [...inject], apply })
    try {
      await fiber.await()
      const [entry] = subject.slots.entries('conversation.hero.frame')
      expect(entry?.options.id).toBe('pixel-whale')
      expect(entry?.inject).toBeUndefined()
      expect(subject.slots.entries(HERO_HOLE)).toHaveLength(0)
    } finally {
      await fiber.dispose()
    }
  })

  it('uses the desktop sidebar brand and leaves the new conversation background empty', async () => {
    const metadata = Object.assign(document.createElement('meta'), { name: 'dsh-desktop-product', content: 'DCE SUPER HARNESS' })
    document.head.append(metadata)
    try {
      const subject = await bench()
      const fiber = subject.ctx.plugin({ inject: [...inject], apply })
      try {
        await fiber.await()
        expect(subject.slots.entries('sidebar.brand.mark')).toHaveLength(1)
        expect(subject.slots.entries('sidebar.brand.name')).toHaveLength(1)
        expect(subject.slots.entries('conversation.hero.frame')).toHaveLength(0)
        expect(subject.slots.entries(HERO_HOLE)).toHaveLength(1)
        expect(subject.slots.entries(TITLE_HOLE)).toHaveLength(1)
      } finally { await fiber.dispose() }
      expect(subject.slots.entries(HERO_HOLE)).toHaveLength(0)
      expect(subject.slots.entries(TITLE_HOLE)).toHaveLength(0)
    } finally { metadata.remove() }
  })

  it('renders the official name independently from both requested mark sizes', () => {
    const name = render(<OfficialBrandName />)
    expect(name.container.querySelector('svg')?.getAttribute('viewBox')).toBe('26 0 156 24')
    name.unmount()

    const mark = render(<OfficialBrandMark size={34} />)
    expect(mark.container.querySelector('svg')?.getAttribute('width')).toBe('34')
    mark.rerender(<OfficialBrandMark size={24} />)
    expect(mark.container.querySelector('svg')?.getAttribute('width')).toBe('24')
  })

  it('uses the desktop bilingual wordmark and keeps the inherited size for the animated mark', () => {
    const metadata = Object.entries({
      'dsh-desktop-product': 'DCE SUPER HARNESS',
      'dsh-desktop-product-local-name': '智询',
      'dsh-desktop-product-mark': '/mark.gif',
    }).map(([name, content]) => Object.assign(document.createElement('meta'), { name, content }))
    document.head.append(...metadata)
    try {
      const mark = render(<DesktopBrandMark size={24} />)
      const name = render(<DesktopBrandName />)
      expect(mark.container.querySelector('img')).toMatchObject({ width: 24, height: 24 })
      expect(mark.container.querySelector('img')?.getAttribute('src')).toBe('/mark.gif')
      expect(name.getByText('智询')).toBeTruthy()
      expect(name.getByText('DCE SUPER HARNESS')).toBeTruthy()
    } finally {
      for (const entry of metadata) entry.remove()
    }
  })

  it('shares the desktop animation with the sidebar and uses a still image for reduced motion', () => {
    const metadata = Object.assign(document.createElement('meta'), {
      name: 'dsh-desktop-product-mark', content: '/mark.gif',
    })
    document.head.append(metadata)
    try {
      const view = render(<><DesktopBrandMark size={24} /><DesktopHeroMark size={34} /><DesktopHeroTitle /></>)
      const mark = view.container.querySelector('img[data-dce-hero-mark]')
      expect(mark?.getAttribute('src')).toBe('/mark.gif')
      expect(mark?.getAttribute('src')).toBe(view.container.querySelector('img[data-dce-brand-mark]')?.getAttribute('src'))
      expect(mark).toMatchObject({ width: 34, height: 34 })
      expect(mark?.parentElement?.querySelector('source[media="(prefers-reduced-motion: reduce)"]')?.getAttribute('srcset')).toBe('/icon.png')
      expect(view.getByText('让我们一起拥抱智能时代').getAttribute('lang')).toBe('zh-CN')
    } finally { metadata.remove() }
  })
})
