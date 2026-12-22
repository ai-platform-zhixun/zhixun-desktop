export interface ProjectConversationBinding {
  projectId: string
  workspaceId: string
  sessionId: string
}

export interface ProjectCanvasContext {
  pageId?: string
  pageName?: string
  selectedComponentId?: string
  componentIds?: string[]
  selectedBlockIds?: string[]
  blocks?: { id: string; componentId: string; title?: string }[]
  sources: { id: string; name: string; fields: string[] }[]
}

export interface SessionCanvasContext {
  artifactId: string
  revisionId: string
  pageId: string
  selectedBlockIds: string[]
  blocks: { id: string; componentId: string; title?: string; sourceId: string; mapping: Record<string, string | undefined> }[]
  sources: ProjectCanvasContext['sources']
}
