/** Models settings plugin configuration shared by the Host and Client faces; types only. */
import type { Volatile } from '@deepseek-ai/cordis'

/** Credential-onboarding choice; the browser receives it through its synced Config. */
export interface ModelsConfig {
  /** Offer the browser API-key step automatically when no native shell owns credential onboarding. */
  /** Follow the deployment model catalog and keep personal credentials unavailable. */
  managedSelection: Volatile<boolean>
  credentialOnboarding: Volatile<boolean>
}
