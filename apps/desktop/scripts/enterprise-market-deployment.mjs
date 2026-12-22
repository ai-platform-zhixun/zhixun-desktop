/** Build only the public market settings into a signed enterprise Windows package. */
import { readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import { marketDeploymentFileName, parseMarketDeployment, serializeMarketDeployment } from '../src/enterprise-market/deployment.ts'

/**
 * Read deployment settings from the selected packaging environment.
 * @param {NodeJS.ProcessEnv} environment File-owned Windows release settings.
 * @returns {import('../src/enterprise-market/deployment.ts').MarketDeployment} Public configuration for the installer.
 */
export function readEnterpriseMarketPackageSettings(environment) {
  const file = environment.ZHIXUN_MARKET_PUBLIC_KEY_FILE
  if (!file || !isAbsolute(file)) throw new Error('Desktop enterprise market requires ZHIXUN_MARKET_PUBLIC_KEY_FILE.')
  const publicKey = readFileSync(file, 'utf8')
  return parseMarketDeployment({
    schemaVersion: 1,
    origin: environment.ZHIXUN_MARKET_URL,
    organizationId: environment.ZHIXUN_MARKET_ORGANIZATION_ID,
    publicKey,
  })
}

/**
 * Write the packaged market resource beside the application archive.
 * @param {string} resourcesDirectory Resources directory of the prepared application.
 * @param {import('../src/enterprise-market/deployment.ts').MarketDeployment} deployment Validated public settings.
 * @returns {Promise<void>} Completion of the resource write before installer assembly.
 */
export function writeEnterpriseMarketResource(resourcesDirectory, deployment) {
  return writeFile(join(resourcesDirectory, marketDeploymentFileName), serializeMarketDeployment(deployment), 'utf8')
}
