export function resolveDesktopPilotPackage(
  environment: NodeJS.ProcessEnv,
  platform: NodeJS.Platform,
  unsigned: boolean,
): {
  appId: string
  productName: string
  metadata: { name: string, productName: string, dshDesktopAppId: string, dshDesktopPilot: true }
  protocols: []
  installerName: string
  defaultInstallDirectory: string
} | undefined
