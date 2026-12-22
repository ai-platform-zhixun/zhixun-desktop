import type { MarketDeployment } from '../src/enterprise-market/deployment.ts'

/** Read the public enterprise market settings from the file-owned packaging environment. */
export function readEnterpriseMarketPackageSettings(environment: NodeJS.ProcessEnv): MarketDeployment

/** Write validated market settings into the assembled application resources. */
export function writeEnterpriseMarketResource(resourcesDirectory: string, deployment: MarketDeployment): Promise<void>
