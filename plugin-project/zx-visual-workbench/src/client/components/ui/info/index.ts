import type { ComponentDefinition } from '../../../registry/types'
import { infoCard } from './infoCard'
import { summaryCard } from './summaryCard'
import { tag } from './tag'
import { icon } from './icon'
import { avatar } from './avatar'
import { numberDisplay } from './numberDisplay'
import { progressBar } from './progressBar'
import { ratingBar } from './ratingBar'
import { statusIndicator } from './statusIndicator'
import { annotationBlock, imageBlock, textBlock } from './contentBlocks'

/** Info displays and freeform report content. */
export const uiInfoBatch: ComponentDefinition[] = [
  infoCard,
  summaryCard,
  tag,
  icon,
  avatar,
  numberDisplay,
  progressBar,
  ratingBar,
  statusIndicator,
  textBlock,
  imageBlock,
  annotationBlock,
]
