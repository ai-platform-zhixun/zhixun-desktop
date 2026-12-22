import type { WorkbenchDoc } from '../../shared/types'
import { VW } from '../runtime/BlockFrame'

export function blankWorkbench(t: (key: string) => string): WorkbenchDoc {
  return {
    id: `wb-${crypto.randomUUID()}`,
    name: t('builder.untitled'),
    description: '',
    version: '1.0.0',
    theme: { mode: 'dark', accent: VW.blue, density: 'compact' },
    pages: [{ id: 'page-1', name: `${t('builder.page')} 1`, layout: 'grid', blocks: [], filters: [] }],
    dataSources: [], interactions: [], dependencies: {}, updatedAt: '',
  }
}
