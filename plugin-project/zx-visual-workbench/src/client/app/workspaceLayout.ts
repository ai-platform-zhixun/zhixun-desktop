export type WorkspacePreset = 'create' | 'compose' | 'audit' | 'present'
export type DockPosition = 'right' | 'bottom'
export type DockPlacement = DockPosition | 'overlay'
export type DockPane = 'chat' | 'properties' | 'data'

export interface WorkspaceLayout {
  preset: WorkspacePreset
  position: DockPosition
  width: number
  height: number
}

export const DEFAULT_LAYOUT: WorkspaceLayout = { preset: 'create', position: 'right', width: 380, height: 300 }
export const PRESET_PANES: Record<WorkspacePreset, DockPane | undefined> = {
  create: 'chat', compose: 'properties', audit: 'data', present: undefined,
}
export const WORKSPACE_PRESETS = ['create', 'compose', 'audit', 'present'] as const
export const SIZE_LIMITS = { right: [300, 540], bottom: [200, 560] } as const
export const MIN_CANVAS_WIDTH = 520
export const MIN_CANVAS_HEIGHT = 300
export const DIVIDER_SIZE = 8

export function clampSize(value: number, position: DockPosition, available = Infinity): number {
  const [min, max] = SIZE_LIMITS[position]
  return Math.max(min, Math.min(max, available, value))
}

export function dockPlacement(preference: DockPosition, width: number, height: number): DockPlacement {
  const rightFits = width >= MIN_CANVAS_WIDTH + SIZE_LIMITS.right[0] + DIVIDER_SIZE
  const bottomFits = height >= MIN_CANVAS_HEIGHT + SIZE_LIMITS.bottom[0] + DIVIDER_SIZE
  if (preference === 'right' && rightFits) return 'right'
  if (bottomFits) return 'bottom'
  return rightFits ? 'right' : 'overlay'
}

export function normalizeLayout(value: unknown): WorkspaceLayout {
  if (value === null || typeof value !== 'object') return { ...DEFAULT_LAYOUT }
  const { preset, position, width, height } = value as Partial<WorkspaceLayout>
  return {
    preset: preset && WORKSPACE_PRESETS.includes(preset) ? preset : DEFAULT_LAYOUT.preset,
    position: position === 'bottom' ? position : 'right',
    width: typeof width === 'number' && Number.isFinite(width) ? clampSize(width, 'right') : DEFAULT_LAYOUT.width,
    height: typeof height === 'number' && Number.isFinite(height) ? clampSize(height, 'bottom') : DEFAULT_LAYOUT.height,
  }
}
