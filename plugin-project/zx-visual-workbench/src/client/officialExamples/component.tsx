import { OFFICIAL_EXAMPLE_COMPONENT, getOfficialExample, officialExamples, type OfficialExample } from '../../shared/officialExamples'
import { defineComponent, type ComponentRenderProps } from '../registry/types'
import { OfficialExampleFrame } from './OfficialExampleFrame'

const name = { zh: 'ECharts 官网示例', en: 'Official ECharts example' }

function RenderOfficialExample({ data: example }: ComponentRenderProps<OfficialExample | null>) {
  return example ? <OfficialExampleFrame example={example} />
    : <div role="status">{name.zh}不存在 / Example not found</div>
}

export const officialExampleComponent = defineComponent({
  id: OFFICIAL_EXAMPLE_COMPONENT,
  kind: 'chart',
  source: 'self',
  name,
  description: { zh: '使用官网的示例数据与交互。', en: 'Uses the original sample data and interactions.' },
  keywords: ['Apache ECharts', '官网示例'],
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
