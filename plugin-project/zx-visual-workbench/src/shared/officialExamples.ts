import type { EChartsCategory } from './echartsCategories'
import type { LocalText } from './schema'
import snapshot from '../../vendor/echarts-examples/manifest.json'
import { version } from '../../package.json'

export interface OfficialExample {
  id: string
  name: LocalText
  categories: readonly EChartsCategory[]
  source: string
  webgl: boolean
  dark: boolean
}

export const OFFICIAL_EXAMPLE_COMPONENT = 'chart.echarts-example'
export const OFFICIAL_EXAMPLE_FILE = 'echarts-example-file'
export const officialExampleCommit = snapshot.commit
export const officialExamples = snapshot.entries as readonly OfficialExample[]
const examplesById = new Map(officialExamples.map(example => [example.id, example]))

export function getOfficialExample(id: unknown): OfficialExample | undefined {
  return typeof id === 'string' ? examplesById.get(id) : undefined
}

export function officialExampleFilePath(file: string): string {
  return `api/zx-visual-workbench/${OFFICIAL_EXAMPLE_FILE}?rev=${officialExampleCommit}.${version}&file=${encodeURIComponent(file)}`
}

export function officialExampleThumbnail(example: OfficialExample, theme: 'light' | 'dark'): string {
  return `thumbnails/${theme}/${example.id}.webp`
}

export function isOfficialExampleFile(file: unknown): file is string {
  return typeof file === 'string' && /^(?:runtime|examples|thumbnails|data|data-gl|asset|cdn)\/[a-z0-9_@./-]+$/iu.test(file)
    && file.split('/').every(part => part && part !== '.' && part !== '..')
}
