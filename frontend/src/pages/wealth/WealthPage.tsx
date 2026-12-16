import { useOverview, type Overview } from '@/api'
import WealthChart from '@/components/charts/WealthChart'
import {
  AppAlert,
  AppCard,
  AppChartArea,
  AppMetric,
  AppPageHeader,
  AppSkeleton,
  AppStack,
  AppToggleGroup,
  SectionTitle,
  useAppTheme,
} from '@/components/ui'
import { formatMoney, LOCALE } from '@/lib/format'
import dayjs from 'dayjs'
import { useState } from 'react'
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const CHART_HEIGHT = 440
const BARS_HEIGHT = 320

const GROUPINGS = [
  { value: 'month', label: 'Monthly' },
  { value: 'year', label: 'Yearly' },
] as const

/** How much the portfolio is worth, how much of it was put in, and when. */
export default function WealthPage() {
  const { data, error } = useOverview()
  const [grouping, setGrouping] = useState<'month' | 'year'>('month')

  if (error) return <AppAlert tone="danger">{error.message}</AppAlert>
  if (!data) {
    return (
      <AppStack gap="lg">
        <AppPageHeader title="Wealth" />
        <AppSkeleton height={CHART_HEIGHT} />
      </AppStack>
    )
  }

  const last = data.portfolio.at(-1)!
  const profit = last.value - last.invested
  // The last twelve months, this one included.
  const from = dayjs(data.as_of).subtract(11, 'month').format('YYYY-MM')
  const yearly = data.contributions
    .filter((item) => item.month >= from)
    .reduce((sum, item) => sum + item.amount, 0)

  return (
    <AppStack gap="lg">
      <AppPageHeader
        title="Wealth"
        metrics={
          <>
            <AppMetric label="Wealth" value={formatMoney(last.value)} size="lg" />
            <AppMetric label="Net invested" value={formatMoney(last.invested)} />
            <AppMetric
              label="Profit"
              value={formatMoney(profit)}
              tone={profit >= 0 ? 'success' : 'danger'}
            />
            <AppMetric
              label="Monthly contribution, last 12 months"
              value={formatMoney(yearly / 12)}
            />
          </>
        }
      />
      <AppCard>
        <WealthChart series={data.portfolio} height={CHART_HEIGHT} />
      </AppCard>
      <AppStack gap="sm">
        <AppStack direction="row" justify="between" align="center">
          <SectionTitle>Contributions</SectionTitle>
          <AppToggleGroup
            label="Group by"
            options={GROUPINGS}
            value={grouping}
            onChange={setGrouping}
          />
        </AppStack>
        <AppCard>
          <ContributionBars contributions={data.contributions} grouping={grouping} />
        </AppCard>
      </AppStack>
    </AppStack>
  )
}

function ContributionBars({
  contributions,
  grouping,
}: {
  contributions: Overview['contributions']
  grouping: 'month' | 'year'
}) {
  const theme = useAppTheme()
  const tick = { fill: theme.palette.chart.label, fontSize: 12 }
  const totals = new Map<string, number>()
  for (const { month, amount } of contributions) {
    const key = grouping === 'year' ? month.slice(0, 4) : month
    totals.set(key, (totals.get(key) ?? 0) + amount)
  }
  const bars = [...totals].map(([period, amount]) => ({ period, amount }))
  const label = (period: string) =>
    grouping === 'year' ? period : dayjs(`${period}-01`).format('MMM YY')

  return (
    <AppChartArea height={BARS_HEIGHT}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={bars} margin={{ top: 5, right: 5, left: 8, bottom: 5 }}>
          <XAxis
            dataKey="period"
            tickFormatter={label}
            tick={tick}
            axisLine={false}
            tickLine={false}
            minTickGap={16}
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
            cursor={{ fill: theme.palette.action.hover }}
            contentStyle={{
              borderRadius: 8,
              border: 'none',
              background: theme.palette.background.paper,
              boxShadow: '0 2px 12px rgba(0,0,0,0.12)',
              fontSize: 13,
            }}
            labelFormatter={label}
            formatter={(value: number) => [formatMoney(value), 'Net contribution']}
          />
          <Bar dataKey="amount" radius={[3, 3, 0, 0]}>
            {bars.map((bar) => (
              <Cell
                key={bar.period}
                fill={bar.amount >= 0 ? theme.palette.primary.main : theme.palette.error.main}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </AppChartArea>
  )
}
