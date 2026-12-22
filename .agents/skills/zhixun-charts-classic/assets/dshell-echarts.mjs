export function makeDshellTheme(style) {
  const token = (name, fallback) => style?.getPropertyValue(name).trim() || fallback
  const foreground = token('--dsw-alias-label-primary', '#e6e8eb')
  const muted = token('--dsw-alias-label-secondary', '#9aa4b2')
  const border = token('--dsw-alias-border-l1', '#262b36')
  const surface = token('--dsw-alias-bg-base', '#0b0e14')
  const accent = token('--dsw-alias-state-accent-primary', '#4f8ef7')
  const axis = {
    axisLine: { show: true, lineStyle: { color: border } },
    axisTick: { show: false },
    axisLabel: { color: muted, fontSize: 11 },
    splitLine: { show: true, lineStyle: { color: border } },
  }
  return {
    backgroundColor: 'transparent',
    color: [accent, '#3fb950', '#d29922', '#a78bfa', muted],
    textStyle: { color: foreground, fontFamily: 'Segoe UI, Microsoft YaHei, sans-serif', fontSize: 12 },
    categoryAxis: { ...axis, splitLine: { show: false } },
    valueAxis: axis,
    legend: { textStyle: { color: muted } },
    tooltip: { backgroundColor: surface, borderColor: border, textStyle: { color: foreground, fontSize: 12 } },
  }
}

