/** Select the Windows enterprise identity for development and signed update releases. */
export function resolveDesktopPilotPackage(environment, platform, unsigned) {
  if (environment.DSH_DESKTOP_PILOT !== '1') return undefined
  if (platform !== 'win32' || (!unsigned && environment.DSH_DESKTOP_ENTERPRISE_UPDATE !== '1')) {
    throw new Error('desktop pilot: requires an unsigned Windows build or an explicit signed enterprise update release')
  }

  const localHr = environment.DSH_DESKTOP_HR_LOCAL_PAYLOAD !== undefined
  const appId = localHr ? 'com.dceharness.desktop.offlinehr' : 'com.dceharness.desktop'
  const name = 'dce-harness'
  const productName = 'DCE SUPER HARNESS'
  return {
    appId,
    productName,
    metadata: { name, productName, dshDesktopAppId: appId, dshDesktopPilot: true, dshDesktopReleasePreviewData: true,
      ...(localHr ? { dshDesktopLocalHr: true } : {}) },
    protocols: [],
    installerName: `${productName}.exe`,
    defaultInstallDirectory: `D:\\${productName}${localHr ? ' HR Offline' : ''}`,
  }
}
