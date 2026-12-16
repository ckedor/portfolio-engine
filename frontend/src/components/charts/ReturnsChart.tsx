import type { Overview, SeriesPoint } from '@/api'
import {
  AppChartArea,
  AppColorSwatch,
  AppSelect,
  AppStack,
  AppText,
  useAppTheme,
} from '@/components/ui'
import { formatPercent } from '@/lib/format'
import dayjs from 'dayjs'
import { useMemo, useState } from 'react'
import { Area, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const RANGES = [
  { value: 'ytd', label: 'This year' },
  { value: '6', label: '6 months' },
  { value: '12', label: '1 year' },
  { value: '24', label: '2 years' },
  { value: '36', label: '3 years' },
  { value: 'max', label: 'Since the start' },
]

interface Props {
  name: string
  series: SeriesPoint[]
  cdi: Overview['cdi']
  height: number
  /** One of the period options. Default: a year. */
  defaultRange?: string
}

export default function ReturnsChart({ name, series, cdi, height, defaultRange = '12' }: Props) {
  const theme = useAppTheme()
  const color = theme.palette.primary.main
  const benchmark = theme.palette.secondary.main
  const [range, setRange] = useState(defaultRange)

  const data = useMemo(() => {
    const last = dayjs(series.at(-1)!.date)
    const from =
      range === 'max'
        ? series[0].date
        : (range === 'ytd' ? last.startOf('year') : last.subtract(Number(range), 'month')).format(
            'YYYY-MM-DD'
          )
    const cdiByDay = new Map(cdi.map((point) => [point.date, point.acc_return]))
    const shown = series.filter((point) => point.date >= from)
    // Both lines start from zero on the first day shown.
    const base = 1 + shown[0].acc_return
    const cdiBase = 1 + (cdiByDay.get(shown[0].date) ?? 0)
    return shown.map((point) => ({
      date: point.date,
      portfolio: (1 + point.acc_return) / base - 1,
      cdi: (1 + (cdiByDay.get(point.date) ?? 0)) / cdiBase - 1,
    }))
  }, [series, cdi, range])
  const last = data.at(-1)!

  return (
    <AppChartArea
      height={height}
      sizing="frame"
      toolbar={
        <AppStack direction="row" justify="between" align="start" gap="md" wrap>
          <AppStack direction="row" gap="lg" align="baseline">
            <Legend name={name} color={color} value={last.portfolio} />
            <Legend name="CDI" color={benchmark} value={last.cdi} />
          </AppStack>
          <AppSelect
            label="Period"
            hideLabel
            size="auto"
            options={RANGES}
            value={range}
            onChange={setRange}
          />
        </AppStack>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
          <defs>
            <linearGradient id="returns" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.12} />
              <stop offset="60%" stopColor={color} stopOpacity={0.04} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis dataKey="date" hide height={0} />
          <YAxis hide width={0} domain={['dataMin', 'dataMax']} />
          <Tooltip
            contentStyle={{
              borderRadius: 8,
              border: 'none',
              background: theme.palette.background.paper,
              boxShadow: '0 2px 12px rgba(0,0,0,0.12)',
              fontSize: 13,
            }}
            labelFormatter={(day) => dayjs(day).format('MMM D, YYYY')}
            formatter={(value: number, key: string) => [
              formatPercent(value),
              key === 'cdi' ? 'CDI' : name,
            ]}
          />
          <Area
            type="monotone"
            dataKey="portfolio"
            stroke={color}
            strokeWidth={2.5}
            fill="url(#returns)"
            dot={false}
          />
          <Line type="monotone" dataKey="cdi" stroke={benchmark} strokeWidth={1.8} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </AppChartArea>
  )
}

function Legend({ name, color, value }: { name: string; color: string; value: number }) {
  return (
    <AppStack gap="none">
      <AppStack direction="row" gap="xs" align="center">
        <AppColorSwatch color={color} shape="bar" />
        <AppText variant="bodySmall" tone="secondary">
          {name}
        </AppText>
      </AppStack>
      <AppText variant="bodySmall" weight="strong" tone={value >= 0 ? 'success' : 'danger'}>
        {formatPercent(value, 1)}
      </AppText>
    </AppStack>
  )
}
