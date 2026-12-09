/**
 * DSH Visual Workbench host plugin entry.
 *
 * Registers the workbench persistence routes on the platform connection and
 * seeds bundled workbench templates. All state lives under the plugin storage
 * directory; nothing runs outside the platform-managed process.
 */

import type { Context } from '@deepseek-ai/cordis'
import type { WorkbenchDoc } from './shared/types'
import { Config, type PluginConfig } from './host/config'
import { storageRootOf, readJson } from './host/storage'
import { ProjectStore } from './host/projects'
import { mountRoutes } from './host/routes'
import { registerBundledSkills } from './host/skills'
import { bundledTemplates, loadBundledTemplates } from './host/templates'
import { SessionArtifactStore } from './host/session-artifacts'
import { loadCatalog } from './host/session-workbench'
import { registerVisualWorkbenchTools } from './host/session-tools'
import { ProjectConversationStore } from './host/project-conversations'
import { nativeGalleryConversations, nativeProjectConversations, registerProjectConversationScope } from './host/project-conversation-native'
import { GalleryWorkspaceStore } from './host/gallery-workspace'

interface ConnectionFace {
  fetch?: {
    register?(route: {
      path: string
      methods: readonly string[]
      requestBody: 'buffered'
      fetch: (request: Request) => Response | Promise<Response>
    }): () => void | Promise<void>
  }
}

export { Config }

export function apply(ctx: Context, config: PluginConfig): void {
  const storage = storageRootOf(config.storageDir)
  const limits = {
    maxRevisions: config.maxRevisions,
    maxDocumentBytes: config.maxDocumentBytes,
  }
  const store = new ProjectStore(storage, limits)
  const sessions = new SessionArtifactStore(storage, limits)
  const projectConversations = new ProjectConversationStore(storage, store, nativeProjectConversations(ctx))
  const galleryWorkspace = new GalleryWorkspaceStore(storage, nativeGalleryConversations(ctx))
  registerProjectConversationScope(ctx, projectConversations, galleryWorkspace)
  ctx.effect(() => () => sessions.close(), 'zx-visual-workbench session store')
  const templates = (): WorkbenchDoc[] => bundledTemplates()
  ctx.inject(['skills'], (c) => {
    registerBundledSkills(c)
  })
  ctx.inject(['tools'], (c) => {
    registerVisualWorkbenchTools(c, sessions, projectConversations, galleryWorkspace)
  })
  let catalogIds: Promise<ReadonlySet<string>> | undefined
  const componentIds = () => catalogIds ??= loadCatalog().then(catalog => new Set(catalog.map(item => item.id)))
  ctx.inject(['connection'], (c) => {
    const connection = c.get('connection') as ConnectionFace | undefined
    const mounted = mountRoutes(c, connection, { store, storage, templates, sessions, projectConversations, galleryWorkspace, componentIds, maxDocumentBytes: config.maxDocumentBytes })
    if (!mounted) ctx.logger.warn('[zx-visual-workbench] connection.fetch.register unavailable; persistence routes not mounted')
    void (async () => {
      await loadBundledTemplates()
      await seedTemplates(store, templates)
    })()
  })
}

async function seedTemplates(store: ProjectStore, templates: () => WorkbenchDoc[]): Promise<void> {
  try {
    for (const doc of templates()) await store.seedTemplate(doc)
  } catch {
    // Template seeding is best-effort; projects remain creatable from scratch.
  }
}

export async function loadTemplateDocs(): Promise<WorkbenchDoc[]> {
  return bundledTemplates()
}

export async function readTemplate(storagePath: string): Promise<WorkbenchDoc | undefined> {
  const storage = storageRootOf('')
  return readJson<WorkbenchDoc>(storage, storagePath)
}
