import type { Category, SeriesPoint } from '@/api'
import { useAppTheme } from '@/components/ui'
import dayjs from 'dayjs'

/** The return of the last `months` months, as a curve that starts at zero.
 *  `days` is how much of the window the series covers. */
export function trailingReturn(series: Pick<SeriesPoint, 'date' | 'acc_return'>[], months = 12) {
  const end = dayjs(series.at(-1)!.date)
  const from = end.subtract(months, 'month').format('YYYY-MM-DD')
  const window = series.filter((point) => point.date >= from)
  const base = 1 + window[0].acc_return
  const curve = window.map((point) => (1 + point.acc_return) / base - 1)
  return { curve, value: curve.at(-1)!, days: end.diff(window[0].date, 'day') }
}

/** One colour per category, picked by name, so a category keeps its colour
 *  when its value moves it in a list. */
export function useCategoryColor(categories: Pick<Category, 'name'>[]) {
  const colors = useAppTheme().palette.chart.colors
  const names = categories.map((category) => category.name).sort()
  return (name: string) => colors[names.indexOf(name) % colors.length]
}
