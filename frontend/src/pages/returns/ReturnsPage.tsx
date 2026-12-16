import { useOverview } from '@/api'
import ReturnsChart from '@/components/charts/ReturnsChart'
import {
  AppAlert,
  AppCard,
  AppMetric,
  AppPageHeader,
  AppSelect,
  AppSkeleton,
  AppStack,
  SectionTitle,
} from '@/components/ui'
import { formatPercent } from '@/lib/format'
import { trailingReturn } from '@/lib/series'
import { useState } from 'react'
import MonthlyHeatmap from './MonthlyHeatmap'

const CHART_HEIGHT = 480
const PORTFOLIO = 'Portfolio'

const tone = (value: number) => (value >= 0 ? 'success' : 'danger')

/** How much the portfolio, or one category, returned: against the CDI, and
 *  month by month. */
export default function ReturnsPage() {
  const { data, error } = useOverview()
  const [selected, setSelected] = useState(PORTFOLIO)

  if (error) return <AppAlert tone="danger">{error.message}</AppAlert>
  if (!data) {
    return (
      <AppStack gap="lg">
        <AppPageHeader title="Returns" />
        <AppSkeleton height={CHART_HEIGHT} />
      </AppStack>
    )
  }

  // A category can leave the portfolio while it is the selected one.
  const category = data.categories.find((item) => item.name === selected)
  const series = category?.series ?? data.portfolio
  const cagr = category?.cagr ?? data.cagr
  const total = series.at(-1)!.acc_return
  const recent = trailingReturn(series).value

  return (
    <AppStack gap="lg">
      <AppPageHeader
        title="Returns"
        actions={
          <AppSelect
            label="Series"
            hideLabel
            size="auto"
            options={[PORTFOLIO, ...data.categories.map((item) => item.name)].map((name) => ({
              value: name,
              label: name,
            }))}
            value={category ? selected : PORTFOLIO}
            onChange={setSelected}
          />
        }
        metrics={
          <>
            <AppMetric
              label="Since the start"
              value={formatPercent(total)}
              size="lg"
              tone={tone(total)}
            />
            <AppMetric label="CAGR" value={`${formatPercent(cagr)} p.a.`} tone={tone(cagr)} />
            <AppMetric label="CDI" value={`${formatPercent(data.cdi_cagr)} p.a.`} />
            <AppMetric label="Last 12 months" value={formatPercent(recent)} tone={tone(recent)} />
          </>
        }
      />
      <AppCard>
        <ReturnsChart
          name={category?.name ?? PORTFOLIO}
          series={series}
          cdi={data.cdi}
          height={CHART_HEIGHT}
          defaultRange="max"
        />
      </AppCard>
      <AppStack gap="sm">
        <SectionTitle>Monthly returns</SectionTitle>
        <AppCard>
          <MonthlyHeatmap series={series} />
        </AppCard>
      </AppStack>
    </AppStack>
  )
}
