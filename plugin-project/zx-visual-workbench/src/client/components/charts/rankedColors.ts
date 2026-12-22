/** Rank by the actual visible value, independent of display order. */
export function rankedColors(categories: readonly string[], values: readonly number[], config: Record<string, unknown>): Map<number, string> {
  const count = config.highlightTop
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 1) return new Map()
  const color = typeof config.highlightColor === 'string' && /^#[\da-f]{6}$/iu.test(config.highlightColor)
    ? config.highlightColor : '#dc2626'
  const ranked = categories.map((name, index) => ({ index, name, value: values[index] }))
    .filter(row => Number.isFinite(row.value))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, 'zh-CN', { numeric: true }))
  return new Map(ranked.slice(0, count).map(row => [row.index, color]))
}
