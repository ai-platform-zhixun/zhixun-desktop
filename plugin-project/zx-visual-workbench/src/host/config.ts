import z from '@deepseek-ai/schemastery'

export interface PluginConfig {
  storageDir: string
  maxRevisions: number
  maxDocumentBytes: number
}

/** Deployment-varying settings of the visual workbench plugin. */
export const Config: z<Partial<PluginConfig>, PluginConfig> = z.object({
  /** Absolute storage directory override; empty uses `$DSH_HOME/zx-visual-workbench`. */
  storageDir: z.string().default(''),
  /** Maximum revisions kept per project before the oldest are dropped. */
  maxRevisions: z.number().min(1).max(500).default(50),
  /** Maximum accepted project document size in bytes. */
  maxDocumentBytes: z.number().min(64 * 1024).max(32 * 1024 * 1024).default(4 * 1024 * 1024),
})
