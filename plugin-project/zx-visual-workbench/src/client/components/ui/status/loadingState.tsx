import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'

type LoadingMode = 'skeleton' | 'spinner' | 'progress'

interface LoadingData {
  mode: LoadingMode
  rows: number
  label: string
  progress: number
}

function clampInt(value: unknown, fallback: number, low: number, high: number): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : fallback
  return Math.min(high, Math.max(low, num))
}

function prepareLoading(_bound: BoundData, config: Record<string, unknown>): LoadingData {
  const rawMode = config['mode']
  const rawProgress = config['progressValue']
  const rawLabel = config['label']
  return {
    mode: rawMode === 'spinner' || rawMode === 'progress' ? rawMode : 'skeleton',
    rows: clampInt(config['rows'], 3, 1, 10),
    label: typeof rawLabel === 'string' && rawLabel !== '' ? rawLabel : '加载中…',
    progress: typeof rawProgress === 'number' && Number.isFinite(rawProgress)
      ? Math.min(100, Math.max(0, rawProgress))
      : 0,
  }
}

/** Deterministic bar widths so the skeleton looks natural without randomness. */
const SKELETON_WIDTHS = [100, 92, 78, 86, 64, 96, 72, 88, 58, 82]

function SkeletonBars({ rows, barColor }: { rows: number; barColor: string }): ReactElement {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
      {Array.from({ length: rows }, (_unused, index) => (
        <div key={index} style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%' }}>
          <div style={{ width: `${SKELETON_WIDTHS[index % SKELETON_WIDTHS.length]}%`, height: 10, borderRadius: 5, background: barColor }} />
          <div style={{ width: `${SKELETON_WIDTHS[(index + 3) % SKELETON_WIDTHS.length] * 0.7}%`, height: 8, borderRadius: 4, background: barColor, opacity: 0.6 }} />
        </div>
      ))}
    </div>
  )
}

function Spinner({ accent }: { accent: string }): ReactElement {
  return (
    <svg width={42} height={42} viewBox="0 0 42 42" style={{ display: 'block', flex: 'none' }}>
      <circle cx="21" cy="21" r="16" fill="none" stroke={THEME.grid} strokeWidth="4" />
      <circle
        cx="21" cy="21" r="16" fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" strokeDasharray="66 100"
      >
        <animateTransform attributeName="transform" type="rotate" from="0 21 21" to="360 21 21" dur="0.9s" repeatCount="indefinite" />
      </circle>
    </svg>
  )
}

export const loadingState = defineComponent<LoadingData>({
  id: 'ui.loading',
  kind: 'ui',
  source: 'self',
  name: { zh: '加载状态', en: 'Loading state' },
  description: {
    zh: '加载占位组件：骨架屏占位条、旋转圈与进度条三种模式，可配占位行数与进度值。',
    en: 'Loading placeholder with skeleton bars, spinner and progress modes, configurable rows and progress value.',
  },
  keywords: ['loading', 'skeleton', 'spinner', 'progress', '加载', '骨架屏', '占位'],
  version: '1.0.0',
  variants: [{ zh: '骨架屏', en: 'Skeleton' }, { zh: '旋转圈', en: 'Spinner' }, { zh: '进度条', en: 'Progress' }],
  fields: [],
  propsSchema: {
    type: 'object',
    properties: {
      mode: {
        type: 'enum',
        title: { zh: '加载模式', en: 'Loading mode' },
        default: 'skeleton',
        options: [
          { value: 'skeleton', label: { zh: '骨架屏', en: 'Skeleton' } },
          { value: 'spinner', label: { zh: '旋转圈', en: 'Spinner' } },
          { value: 'progress', label: { zh: '进度条', en: 'Progress' } },
        ],
      },
      rows: { type: 'number', title: { zh: '骨架占位行数', en: 'Skeleton rows' }, default: 3, min: 1, max: 10, step: 1 },
      label: { type: 'string', title: { zh: '加载文案', en: 'Loading label' }, default: '加载中…' },
      progressValue: { type: 'number', title: { zh: '进度值（0-100）', en: 'Progress value (0-100)' }, default: 60, min: 0, max: 100 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      skeletonColor: { type: 'color', title: { zh: '骨架条颜色', en: 'Skeleton bar color' }, default: '#232a34' },
      textColor: { type: 'color', title: { zh: '文案颜色', en: 'Label color' }, default: THEME.textDim },
    },
  },
  events: [],
  sample: () => ({ rows: [{ placeholder: 1 }], mapping: {} }),
  prepare: prepareLoading,
  render: ({ data, style }) => {
    const accentRaw = style['accent']
    const barRaw = style['skeletonColor']
    const textRaw = style['textColor']
    const accent = typeof accentRaw === 'string' ? accentRaw : THEME.accent
    const barColor = typeof barRaw === 'string' ? barRaw : '#232a34'
    const textColor = typeof textRaw === 'string' ? textRaw : THEME.textDim
    const shell = {
      width: '100%', height: '100%', boxSizing: 'border-box' as const, padding: 12,
      display: 'flex', flexDirection: 'column' as const, gap: 10, overflow: 'auto' as const,
    }
    if (data.mode === 'skeleton') {
      return (
        <div style={shell}>
          <SkeletonBars rows={data.rows} barColor={barColor} />
          <span style={{ color: textColor, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{data.label}</span>
        </div>
      )
    }
    if (data.mode === 'spinner') {
      return (
        <div style={{ ...shell, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <Spinner accent={accent} />
          <span style={{ color: textColor, fontSize: 12, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{data.label}</span>
        </div>
      )
    }
    return (
      <div style={{ ...shell, justifyContent: 'center', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
          <span style={{ color: textColor, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{data.label}</span>
          <span style={{ color: accent, fontSize: 12, whiteSpace: 'nowrap' }}>{data.progress}%</span>
        </div>
        <div style={{ width: '100%', height: 6, borderRadius: 3, background: barColor, overflow: 'hidden' }}>
          <div style={{ width: `${data.progress}%`, height: '100%', background: accent, borderRadius: 3 }} />
        </div>
      </div>
    )
  },
})
