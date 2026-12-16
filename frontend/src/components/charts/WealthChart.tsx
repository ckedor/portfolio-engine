import type { SeriesPoint } from '@/api'
import { AppChartArea, AppColorSwatch, AppStack, AppText, useAppTheme } from '@/components/ui'
import { formatMoney, LOCALE } from '@/lib/format'
import dayjs from 'dayjs'
import { Area, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

interface Props {
  /** With `invested`, a second line shows what was put in. */
  series: (SeriesPoint & { invested?: number })[]
  height: number
}

export default function WealthChart({ series, height }: Props) {
  const theme = useAppTheme()
  const color = theme.palette.primary.main
  const investedColor = theme.palette.secondary.main
  const withInvested = series[0]?.invested != null
  const tick = { fill: theme.palette.chart.label, fontSize: 12 }
  // The first day of each year in the series.
  const years = series.filter((point) => point.date.endsWith('-01-01')).map((point) => point.date)

  return (
    <AppChartArea
      height={height}
      sizing="frame"
      toolbar={
        <AppStack direction="row" gap="lg">
          {[
            { label: 'Wealth', color, shown: true },
            { label: 'Invested', color: investedColor, shown: withInvested },
          ]
            .filter((item) => item.shown)
            .map((item) => (
              <AppStack key={item.label} direction="row" gap="xs" align="center">
                {withInvested && <AppColorSwatch color={item.color} shape="bar" />}
                <AppText variant="bodySmall" tone="secondary">
                  {item.label}
                </AppText>
              </AppStack>
            ))}
        </AppStack>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={series} margin={{ top: 5, right: 5, left: 8, bottom: 5 }}>
          <defs>
            <linearGradient id="wealth" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.12} />
              <stop offset="60%" stopColor={color} stopOpacity={0.04} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="date"
            ticks={years}
            tickFormatter={(day) => day.slice(0, 4)}
            tick={tick}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            orientation="right"
            width={44}
            tick={tick}
            tickFormatter={(value: number) =>
              value.toLocaleString(LOCALE, {
                notation: 'compact',
                maximumFractionDigits: 1,
              })
            }
            axisLine={false}
            tickLine={false}
          />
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
              formatMoney(value),
              key === 'invested' ? 'Invested' : 'Wealth',
            ]}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2.5}
            fill="url(#wealth)"
            dot={false}
          />
          {withInvested && (
            <Line
              type="stepAfter"
              dataKey="invested"
              stroke={investedColor}
              strokeWidth={1.8}
              dot={false}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </AppChartArea>
  )
}
