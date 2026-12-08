/** Select the isolated identity used only by unsigned Windows pilot packages. */
export function resolveDesktopPilotPackage(environment, platform, unsigned) {
  if (environment.DSH_DESKTOP_PILOT !== '1') return undefined
  if (platform !== 'win32' || !unsigned) throw new Error('desktop pilot: requires an unsigned Windows build')

  const appId = 'com.dceharness.desktop'
  const name = 'dce-harness'
  const productName = 'DCE SUPER HARNESS'
  return {
    appId,
    productName,
    metadata: { name, productName, dshDesktopAppId: appId, dshDesktopPilot: true, dshDesktopReleasePreviewData: true },
    protocols: [],
    installerName: `${productName}.exe`,
    defaultInstallDirectory: `D:\\${productName}`,
  }
}
