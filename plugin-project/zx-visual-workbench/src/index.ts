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
import { bundledTemplates, loadBundledTemplates, templateForDraftRequest } from './host/templates'
import { SessionArtifactStore } from './host/session-artifacts'
import { draftTargetChoices, executeVisualWorkbench, loadCatalog, progressiveTextReplacement, type CatalogComponent } from './host/session-workbench'
import { registerVisualWorkbenchTools } from './host/session-tools'
import { ProjectConversationStore } from './host/project-conversations'
import { nativeGalleryConversations, nativeProjectConversations, registerProjectConversationScope } from './host/project-conversation-native'
import { GalleryWorkspaceStore } from './host/gallery-workspace'
import { refineGalleryBrief } from './host/draft-refinement'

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

export async function apply(ctx: Context, config: PluginConfig): Promise<void> {
  const storage = storageRootOf(config.storageDir)
  const limits = {
    maxRevisions: config.maxRevisions,
    maxDocumentBytes: config.maxDocumentBytes,
  }
  const store = new ProjectStore(storage, limits)
  const sessions = new SessionArtifactStore(storage, limits)
  await sessions.initialize()
  const projectConversations = new ProjectConversationStore(storage, store, nativeProjectConversations(ctx))
  const galleryWorkspace = new GalleryWorkspaceStore(storage, nativeGalleryConversations(ctx))
  const galleryTitles = new AbortController()
  ctx.effect(() => () => galleryTitles.abort(), 'visual workbench session titles')
  ctx.on('session/event', (session, event) => {
    if (event.type !== 'session/title') return
    void galleryWorkspace.titleChanged(session.id, session.header.cwd, galleryTitles.signal).catch(error => {
      if (!galleryTitles.signal.aborted) ctx.logger.warn('[zx-visual-workbench] Could not reconcile gallery titles: ' + String(error))
    })
  })
  let catalogIds: Promise<ReadonlySet<string>> | undefined
  let draftCatalog: readonly CatalogComponent[] = []
  const componentIds = () => catalogIds ??= loadCatalog().then(catalog => {
    draftCatalog = catalog
    return new Set(catalog.map(item => item.id))
  })
  registerProjectConversationScope(ctx, projectConversations, galleryWorkspace, componentIds, { artifacts: sessions, catalog: loadCatalog,
    templateForRequest: templateForDraftRequest,
    choices: (request, page) => draftTargetChoices(request, page, draftCatalog),
    replacement: (request, page) => progressiveTextReplacement(request, page, draftCatalog),
    run: (input, owner) => executeVisualWorkbench(sessions, input, owner) })
  const templates = (): WorkbenchDoc[] => bundledTemplates()
  ctx.inject(['skills'], (c) => {
    registerBundledSkills(c)
  })
  ctx.inject(['tools'], (c) => {
    registerVisualWorkbenchTools(c, sessions, projectConversations, galleryWorkspace)
  })
  ctx.inject(['connection'], (c) => {
    const connection = c.get('connection') as ConnectionFace | undefined
    const mounted = mountRoutes(c, connection, { store, storage, templates, sessions, projectConversations, galleryWorkspace, componentIds, maxDocumentBytes: config.maxDocumentBytes,
      refineGalleryBrief: (id, input, signal) => refineGalleryBrief(ctx, id, input, signal) })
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
