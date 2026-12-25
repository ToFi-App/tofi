/** A chart value with its unit: "$" goes in front, "%" straight after, a word after a space. */
export function formatChartValue(value: number, unit?: string): string {
  const number = Math.abs(value).toLocaleString('en-US', { maximumFractionDigits: 2 })
  const sign = value < 0 ? '-' : ''
  if (!unit) return sign + number
  if (/^[$€£¥]$/.test(unit)) return `${sign}${unit}${number}`
  return unit === '%' ? `${sign}${number}%` : `${sign}${number} ${unit}`
}

/** Labels and values paired up, dropping whatever hasn't streamed in yet or isn't a number. */
export function chartPoints(labels: unknown, values: unknown): { label: string; value: number }[] {
  if (!Array.isArray(labels) || !Array.isArray(values)) return []
  return labels
    .slice(0, values.length)
    .map((label, i) => ({ label: String(label ?? ''), value: values[i] as number }))
    .filter((point) => typeof point.value === 'number' && Number.isFinite(point.value))
}
