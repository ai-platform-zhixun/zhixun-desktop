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
  sources: { id: string; name: string; fields: string[] }[]
}
