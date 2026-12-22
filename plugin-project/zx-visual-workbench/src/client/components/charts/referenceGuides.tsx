import type { SchemaNode } from '../../../shared/schema'
import { THEME, formatNumber } from '../../registry/toolkit'

export const referenceGuideProperties = {
  referenceTarget: { type: 'number', title: { zh: '目标线', en: 'Target line' } },
  referenceBaseline: { type: 'number', title: { zh: '基准线', en: 'Baseline' } },
  referenceLower: { type: 'number', title: { zh: '参考区间下限', en: 'Lower reference' } },
  referenceUpper: { type: 'number', title: { zh: '参考区间上限', en: 'Upper reference' } },
} satisfies Record<string, SchemaNode>

export function referenceGuides(config: Record<string, unknown>) {
  const value = (key: string) => typeof config[key] === 'number' && Number.isFinite(config[key]) ? config[key] as number : undefined
  const target = value('referenceTarget')
  const baseline = value('referenceBaseline')
  const lower = value('referenceLower')
  const upper = value('referenceUpper')
  const band = lower !== undefined && upper !== undefined && lower < upper ? [lower, upper] as const : undefined
  const extent = [target, baseline, ...band ?? []].filter((item): item is number => item !== undefined)
  return { target, baseline, band, extent }
}

export function ReferenceGuides({ guides, position, x0, x1, y0, y1, horizontal = false }: {
  guides: ReturnType<typeof referenceGuides>
  position: (value: number) => number
  x0: number; x1: number; y0: number; y1: number
  horizontal?: boolean
}) {
  const low = horizontal ? x0 : y0
  const high = horizontal ? x1 : y1
  const at = (value: number) => Math.max(low, Math.min(high, position(value)))
  const bandStart = guides.band ? Math.min(...guides.band.map(at)) : 0
  const bandSize = guides.band ? Math.abs(at(guides.band[0]) - at(guides.band[1])) : 0
  return <g data-reference-guides>
    {guides.band && bandSize > 0 && <rect x={horizontal ? bandStart : x0} y={horizontal ? y0 : bandStart}
      width={horizontal ? bandSize : x1 - x0} height={horizontal ? y1 - y0 : bandSize}
      fill={THEME.accent} fillOpacity={0.12}>
      <title>{`参考区间 ${formatNumber(guides.band[0])} – ${formatNumber(guides.band[1])}`}</title>
    </rect>}
    {(['target', 'baseline'] as const).map(kind => {
      const value = guides[kind]
      if (value === undefined || position(value) < low || position(value) > high) return null
      const point = at(value)
      return <line key={kind} x1={horizontal ? point : x0} x2={horizontal ? point : x1}
        y1={horizontal ? y0 : point} y2={horizontal ? y1 : point}
        stroke={kind === 'target' ? THEME.warn : THEME.textDim} strokeWidth={1.5} strokeDasharray={kind === 'target' ? '5 3' : '2 3'}>
        <title>{kind === 'target' ? '目标' : '基准'} {formatNumber(value)}</title>
      </line>
    })}
  </g>
}
