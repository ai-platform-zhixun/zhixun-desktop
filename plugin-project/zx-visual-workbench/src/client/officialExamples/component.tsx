import { OFFICIAL_EXAMPLE_COMPONENT, getOfficialExample, officialExamples, type OfficialExample } from '../../shared/officialExamples'
import { defineComponent, type ComponentRenderProps } from '../registry/types'
import { OfficialExampleFrame } from './OfficialExampleFrame'

const name = { zh: '图表样例', en: 'Chart sample' }

function RenderOfficialExample({ data: example }: ComponentRenderProps<OfficialExample | null>) {
  return example ? <OfficialExampleFrame example={example} />
    : <div role="status">图表样例不可用 / Chart sample unavailable</div>
}

export const officialExampleComponent = defineComponent({
  id: OFFICIAL_EXAMPLE_COMPONENT,
  kind: 'chart',
  source: 'self',
  name,
  description: { zh: '使用内置数据预览图表和交互。', en: 'Preview charts and interactions with built-in data.' },
  keywords: ['图表样例', 'chart sample'],
  version: '1.0.0',
  variants: [],
  fields: [],
  events: [],
  dataOptional: true,
  propsSchema: { type: 'object', title: name, properties: {
    exampleId: { type: 'enum', title: name, default: 'line-simple',
      options: officialExamples.map(example => ({ value: example.id, label: example.name })) },
  } },
  styleSchema: { type: 'object', title: { zh: '样式', en: 'Style' }, properties: {} },
  sample: () => ({ rows: [], mapping: {} }),
  prepare: (_bound, config) => getOfficialExample(config.exampleId ?? 'line-simple') ?? null,
  render: RenderOfficialExample,
})
