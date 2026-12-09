/**
 * Status and helper UI component batch: loading, empty, error states plus
 * data-source, updated-at, evidence and attachment helpers. Every component
 * follows docs/COMPONENT-SPEC.md: dark THEME visuals, pure `prepare`, real
 * events, and empty-data fallbacks.
 */

import type { ComponentDefinition } from '../../../registry/types'
import { loadingState } from './loadingState'
import { emptyState } from './emptyState'
import { errorState } from './errorState'
import { dataSourceBadge } from './dataSourceBadge'
import { updatedAt } from './updatedAt'
import { evidenceSource } from './evidenceSource'
import { fileAttachment } from './fileAttachment'

export const uiStatusBatch: ComponentDefinition[] = [
  loadingState,
  emptyState,
  errorState,
  dataSourceBadge,
  updatedAt,
  evidenceSource,
  fileAttachment,
]
