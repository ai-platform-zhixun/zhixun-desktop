import type { ReactElement } from 'react'
import type { Lang } from '../i18n'
import { CHART_COLORS, THEME } from '../registry/toolkit'
import { compactClass } from '../runtime/compactStyle'
import type { GalleryVariantValues } from './galleryComponentCatalog'

const names = {
  box: { zh: '箱体 Q1–Q3', en: 'Box Q1–Q3' },
  whiskers: { zh: '上下须', en: 'Whiskers' },
  median: { zh: '中位数', en: 'Median' },
  mean: { zh: '均值', en: 'Mean' },
  outlier: { zh: '离群点', en: 'Outliers' },
  rise: { zh: '上涨或持平', en: 'Rise or unchanged' },
  fall: { zh: '下跌', en: 'Fall' },
  bubble: { zh: '气泡大小表示数值', en: 'Bubble size represents a value' },
  trend: { zh: '趋势线', en: 'Trend line' },
}

type Mark = keyof typeof names

const symbols: Record<Mark, ReactElement> = {
  box: <rect x="3" y="3" width="12" height="8" rx="1" fill={CHART_COLORS.blue} fillOpacity=".25" stroke={CHART_COLORS.blue} />,
  whiskers: <path d="M 4 4 V 10 M 4 7 H 14 M 14 4 V 10" fill="none" stroke={THEME.text} strokeWidth="1.4" />,
  median: <path d="M 3 7 H 15" fill="none" stroke={THEME.title} strokeWidth="2" />,
  mean: <path d="M 9 2.5 L 13.5 7 L 9 11.5 L 4.5 7 Z" fill={THEME.card} stroke={THEME.title} strokeWidth="1.5" />,
  outlier: <circle cx="9" cy="7" r="3.5" fill={THEME.card} stroke={CHART_COLORS.orange} strokeWidth="1.6" />,
  rise: <path d="M 9 1 V 13 M 6 4 H 12 V 10 H 6 Z" fill={CHART_COLORS.orange} stroke={CHART_COLORS.orange} />,
  fall: <path d="M 9 1 V 13 M 6 4 H 12 V 10 H 6 Z" fill={CHART_COLORS.green} stroke={CHART_COLORS.green} />,
  bubble: <g fill={CHART_COLORS.blue}><circle cx="4" cy="9" r="2" /><circle cx="12" cy="7" r="4.5" /></g>,
  trend: <path d="M 2 11 L 16 3" fill="none" stroke={THEME.accent} strokeWidth="1.6" strokeDasharray="5 4" />,
}

/** Explains marks that the plot's series legend cannot distinguish. */
export function GalleryChartKey({ id, values, lang, theme }: {
  id: string
  values: GalleryVariantValues
  lang: Lang
  theme: 'light' | 'dark'
}): ReactElement | null {
  const marks: Mark[] = []
  let note = ''
  if (id === 'chart.boxplot') {
    marks.push('box', 'whiskers', 'median')
    if (values['showMean'] !== false) marks.push('mean')
    if (values['showOutliers'] !== false) marks.push('outlier')
    note = lang === 'zh' ? '须线止于 1.5×IQR 围栏内的最远观测值，围栏外的观测值为离群点。'
      : 'Whiskers end at the farthest observations within the 1.5×IQR fences. Observations beyond them are outliers.'
  } else if (id === 'chart.candlestick') {
    marks.push('rise', 'fall')
    note = lang === 'zh' ? '柱身连接开盘价和收盘价，影线标出最高价和最低价。'
      : 'The body spans the open and close. The wick marks the high and low.'
  } else if (id === 'chart.scatter') {
    if (values['mode'] === 'bubble') marks.push('bubble')
    if (values['showTrend'] === true) marks.push('trend')
  }
  if (marks.length === 0) return null

  return (
    <div className={`vw-gallery-mark-key ${compactClass(theme)}`} role="group" aria-label={lang === 'zh' ? '图形标记' : 'Chart marks'}>
      <ul>
        {marks.map(mark => (
          <li key={mark}>
            <svg width="18" height="14" viewBox="0 0 18 14" aria-hidden="true">{symbols[mark]}</svg>
            {names[mark][lang]}
          </li>
        ))}
      </ul>
      {note && <p>{note}</p>}
    </div>
  )
}
