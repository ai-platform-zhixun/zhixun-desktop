import { describe, expect, it } from 'vitest'
import { parseDesktopPackageInvocation } from '../scripts/package-target.ts'
import { resolveDesktopPilotPackage } from '../scripts/desktop-pilot.mjs'
import { resolveDesktopBuildVersion } from '../scripts/desktop-build-version.mjs'
import { resolveEnterpriseDesktopUpdateFeed } from '@deepseek-ai/dsh-desktop-publisher/desktop-auto-update-environment.mjs'

describe('desktop auto-update environment', () => {
  it('keeps the existing Windows enterprise identity and requires signed packaging for the update release', () => {
    expect(parseDesktopPackageInvocation(['win-x64', '--enterprise-update'], 'win32', 'x64')).toMatchObject({ enterpriseUpdate: true, unsigned: false })
    expect(() => parseDesktopPackageInvocation(['win-x64', '--enterprise-update', '--unsigned'], 'win32', 'x64')).toThrow(/signed Windows/u)
    expect(resolveDesktopPilotPackage({ DSH_DESKTOP_PILOT: '1', DSH_DESKTOP_ENTERPRISE_UPDATE: '1' }, 'win32', false)?.appId)
      .toBe(resolveDesktopPilotPackage({ DSH_DESKTOP_PILOT: '1' }, 'win32', true)?.appId)
  })
  it('uses the independent HTTPS enterprise feed only for its Windows target', () => {
    const environment = { DSH_DESKTOP_ENTERPRISE_UPDATE_ORIGIN: 'https://zhixun.example.com' }
    expect(resolveEnterpriseDesktopUpdateFeed(environment, 'win32', 'x64')).toEqual({
      channel: 'stable', origin: 'https://zhixun.example.com', publicUrl: 'https://zhixun.example.com/desktop-updates/win-x64/',
    })
    expect(() => resolveEnterpriseDesktopUpdateFeed(environment, 'darwin', 'x64')).toThrow(/Windows x64/u)
    expect(() => resolveEnterpriseDesktopUpdateFeed({ DSH_DESKTOP_ENTERPRISE_UPDATE_ORIGIN: 'http://zhixun.example.com' }, 'win32', 'x64')).toThrow(/HTTPS/u)
    expect(() => resolveEnterpriseDesktopUpdateFeed({ ...environment, DSH_DESKTOP_UPDATE_CHANNEL: 'nightly' }, 'win32', 'x64')).toThrow(/only the production/u)
    expect(resolveDesktopBuildVersion({ DSH_DESKTOP_ENTERPRISE_UPDATE: '1', DSH_DESKTOP_BUILD_VERSION: '1.2.4' }, '0.2.2-rc.5')).toBe('1.2.4')
    expect(() => resolveDesktopBuildVersion({ DSH_DESKTOP_ENTERPRISE_UPDATE: '1', DSH_DESKTOP_BUILD_VERSION: '1.2.4-rc.1' }, '0.2.2-rc.5')).toThrow(/X.Y.Z/u)
  })
})
