import type { SignInAttemptId } from '@deepseek-ai/dsh-deepseek-account/types'
/** Native welcome window and its presentation-only renderer. */

import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { app, BrowserWindow, ipcMain, type BrowserWindowConstructorOptions, type IpcMainInvokeEvent } from 'electron'
import { employeeWelcomeLocale, type DesktopLocale } from './locale.ts'
import { WELCOME_IPC, type WelcomeOperations } from './welcome-api.ts'
import type { DesktopUpdateOverlay, DesktopUpdateOverlays } from './update-overlay.ts'

const welcomePreload = fileURLToPath(new URL('./preload-welcome.cjs', import.meta.url))

interface WelcomeWindowMode {
  readonly employeeKey?: boolean
  readonly previewSkip?: boolean
  readonly researchEdition?: boolean
  readonly icon?: string | undefined
}

/**
 * Prepare the read-only loading page inside the main window without showing the native window.
 * @param owner - Native workspace window behind the loading page.
 * @param overlays - Application-owned overlay factory.
 * @param locale - Locale already selected by the Host.
 * @param backgroundColor - Opaque fill matched to the workspace theme.
 * @returns Loaded surface, with no credential or sign-in operations registered.
 */
export async function openWorkspaceLoading(owner: BrowserWindow, overlays: Pick<DesktopUpdateOverlays, 'create'>,
  locale: DesktopLocale, backgroundColor: string): Promise<DesktopUpdateOverlay> {
  const surface = overlays.create(owner, welcomePreload, { backgroundColor, additionalArguments: [
    `--dsh-welcome-locale=${locale.id}`, '--dsh-welcome-employee-key', '--dsh-welcome-workspace-loading', '--dsh-welcome-embedded',
  ] })
  surface.webContents.on('will-navigate', (event) => { event.preventDefault() })
  try {
    await surface.webContents.loadFile(join(app.getAppPath(), 'renderer', 'welcome.html'))
    return surface
  } catch (error) {
    surface.destroy()
    throw error
  }
}

/**
 * Resolve the fixed-size welcome window's native material and controls.
 * @param platform - operating system hosting Electron.
 * @param locale - shell-owned localized copy.
 * @param mode - employee entry permissions.
 * @returns sandboxed window options with the locale and available sign-in method.
 */
export function welcomeWindowOptions(platform: NodeJS.Platform, locale: DesktopLocale, mode: WelcomeWindowMode = {}): BrowserWindowConstructorOptions {
  return {
    width: 600,
    height: 700,
    useContentSize: true,
    center: true,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    show: false,
    title: (mode.employeeKey ? employeeWelcomeLocale(locale) : locale).messages.welcomeTitle,
    backgroundColor: platform === 'darwin' || platform === 'win32' ? '#00000000' : '#FFFFFF',
    ...(platform === 'darwin' ? {
      titleBarStyle: 'hidden',
      trafficLightPosition: { x: 21, y: 21 },
      vibrancy: 'menu',
      visualEffectState: 'active',
    } as const : {}),
    ...(platform === 'win32' ? {
      ...(mode.icon === undefined ? {} : { icon: mode.icon }),
      titleBarStyle: 'hidden',
      titleBarOverlay: { color: '#00000000', symbolColor: '#0F1115', height: 42 },
      backgroundMaterial: 'acrylic',
    } as const : {}),
    webPreferences: {
      preload: welcomePreload,
      additionalArguments: [
        `--dsh-welcome-locale=${locale.id}`,
        ...mode.employeeKey ? ['--dsh-welcome-employee-key'] : [],
        ...mode.researchEdition ? ['--dsh-research-edition'] : [],
        ...mode.employeeKey && mode.previewSkip ? ['--dsh-welcome-preview-skip'] : [],
      ],
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
    },
  }
}

let disposeActiveHandlers: (() => void) | undefined

/**
 * Open the process's sole welcome window with desktop-owned operations.
 * Replaces IPC ownership immediately; the caller closes the previous native window.
 * @param locale - shell-owned localized copy.
 * @param operations - credential write and this-launch-only skip actions.
 * @param mode - employee entry permissions.
 * @returns the visible window; a failed load destroys it before rejecting.
 */
export async function openWelcomeWindow(locale: DesktopLocale, operations: WelcomeOperations, mode: WelcomeWindowMode = {}): Promise<BrowserWindow> {
  const window = new BrowserWindow(welcomeWindowOptions(process.platform, locale, mode))
  disposeActiveHandlers?.()
  let active = true
  const disposeHandlers = (): void => {
    if (!active) return
    active = false
    for (const channel of [
      WELCOME_IPC.analyticsEnabled, WELCOME_IPC.analytics, WELCOME_IPC.takeNotice, WELCOME_IPC.saveApiKey,
      WELCOME_IPC.skip, WELCOME_IPC.start, WELCOME_IPC.cancel, WELCOME_IPC.copyLink,
    ]) {
      ipcMain.removeHandler(channel)
    }
    disposeActiveHandlers = undefined
  }
  disposeActiveHandlers = disposeHandlers
  const assertSender = (event: IpcMainInvokeEvent): void => {
    if (!active || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame) {
      throw new Error('desktop welcome: rejected action from an unowned frame')
    }
  }
  ipcMain.handle(WELCOME_IPC.analyticsEnabled, (event) => {
    assertSender(event)
    return operations.analyticsEnabled()
  })
  ipcMain.handle(WELCOME_IPC.analytics, async (event, eventName: unknown, attributes: unknown) => {
    assertSender(event)
    if (typeof attributes !== 'object' || attributes === null || Array.isArray(attributes)) throw new Error('desktop welcome: invalid analytics attributes')
    if (eventName === 'auth_page_click' && 'button_name' in attributes && Object.keys(attributes).length === 1
      && (attributes.button_name === 'sign_in' || attributes.button_name === 'api-key')) {
      await operations.analytics?.(eventName, { button_name: attributes.button_name })
    } else if ((eventName === 'auth_page_view' || eventName === 'api_key_save_click') && Object.keys(attributes).length === 0) {
      await operations.analytics?.(eventName, {})
    } else throw new Error('desktop welcome: invalid analytics event')
  })
  ipcMain.handle(WELCOME_IPC.takeNotice, async (event) => { assertSender(event); return operations.takeNotice() })
  ipcMain.handle(WELCOME_IPC.saveApiKey, async (event, value: unknown) => {
    assertSender(event)
    if (typeof value !== 'string' || !/^[\x21-\x7e]+$/.test(value)) return { ok: false }
    return operations.saveApiKey(value)
  })
  if (!mode.employeeKey || mode.previewSkip) {
    ipcMain.handle(WELCOME_IPC.skip, async (event) => {
      assertSender(event)
      await operations.skip()
    })
  }
  ipcMain.handle(WELCOME_IPC.start, async (event) => {
    assertSender(event)
    if (mode.employeeKey) throw new Error('desktop welcome: account sign-in is unavailable')
    return operations.startSignIn()
  })
  ipcMain.handle(WELCOME_IPC.cancel, async (event, id: unknown) => {
    assertSender(event)
    if (typeof id !== 'string') throw new Error('desktop welcome: invalid attempt')
    return operations.cancelSignIn(id as SignInAttemptId)
  })
  ipcMain.handle(WELCOME_IPC.copyLink, async (event, id: unknown) => {
    assertSender(event)
    if (typeof id !== 'string') throw new Error('desktop welcome: invalid attempt')
    return operations.copySignInLink(id as SignInAttemptId)
  })
  window.once('closed', disposeHandlers)
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => { event.preventDefault() })
  try {
    await window.loadFile(join(app.getAppPath(), 'renderer', 'welcome.html'))
  } catch (error) {
    disposeHandlers()
    if (!window.isDestroyed()) window.destroy()
    throw error
  }
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- Another window can replace ownership during loadFile.
  if (active && !window.isDestroyed()) {
    window.show()
    void operations.analytics?.('auth_page_view', {})
  }
  return window
}
