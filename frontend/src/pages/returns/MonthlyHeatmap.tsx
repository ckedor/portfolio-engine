import type { SeriesPoint } from '@/api'
import { AppHeatmapTable, useAppTheme } from '@/components/ui'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** The return of each month, a row per year, and the year compounded at the end. */
export default function MonthlyHeatmap({ series }: { series: SeriesPoint[] }) {
  const theme = useAppTheme()

  // The last point of each month; a month's return is its close over the one
  // before it, the first month's over the first day.
  const closes = new Map<string, number>()
  for (const point of series) closes.set(point.date.slice(0, 7), point.acc_return)
  const months = new Map<string, number>()
  let previous = series[0].acc_return
  for (const [month, acc] of closes) {
    months.set(month, (1 + acc) / (1 + previous) - 1)
    previous = acc
  }

  const cell = (value: number | undefined) => {
    if (value == null) return {}
    const strong = Math.abs(value) > 0.04
    const palette = value >= 0 ? theme.palette.success : theme.palette.error
    return {
      text: `${(value * 100).toFixed(1)}%`,
      background: strong ? palette.main : palette.light,
      color: theme.palette.common.black,
    }
  }

  const years = [...new Set([...months.keys()].map((month) => month.slice(0, 4)))].reverse()
  return (
    <AppHeatmapTable
      rowHeader="Year"
      columns={[...MONTHS, 'Year']}
      borderColor={theme.palette.divider}
      rows={years.map((year) => {
        const values = MONTHS.map((_, index) =>
          months.get(`${year}-${String(index + 1).padStart(2, '0')}`)
        )
        const annual = values.reduce<number>((acc, value) => acc * (1 + (value ?? 0)), 1) - 1
        return { label: year, cells: [...values.map(cell), cell(annual)] }
      })}
    />
  )
}
