import { readDesktopProductBundles } from '../src/product-bundles.ts'
import { readDesktopRuntime } from '../src/runtime-tree.ts'
import { readOfficeInventory } from '../src/office-inventory.ts'

/** Carry the packaged profile's update channel and product bundles in the signed PE version resource. */
export function enterpriseInstallerVersionKey(runtimeDirectory, channel) {
  const bundles = readDesktopProductBundles(runtimeDirectory, readDesktopRuntime(runtimeDirectory))
  const skills = readOfficeInventory(runtimeDirectory)?.map(({ name, version, sha256 }) => [name, version, sha256])
  const metadata = 'ZHIXUN-RELEASE-1:' + Buffer.from(JSON.stringify({ channel, bundles, skills })).toString('base64url')
  // Standard NSIS builds limit individual strings to 1024 characters.
  if (metadata.length > 1000 || bundles.length > 64) throw new Error('desktop package: enterprise installer metadata is too large')
  return `!ifndef BUILD_UNINSTALLER\nVIAddVersionKey /LANG=1033 "Comments" "${metadata}"\n!endif\n`
}
