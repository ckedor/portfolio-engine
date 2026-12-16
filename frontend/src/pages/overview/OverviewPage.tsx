import { useOverview } from '@/api'
import ReturnsChart from '@/components/charts/ReturnsChart'
import WealthChart from '@/components/charts/WealthChart'
import {
  AppAlert,
  AppCard,
  AppGrid,
  AppGridItem,
  AppPieChart,
  AppRankedBars,
  AppSkeleton,
  AppStack,
  AppText,
  AppToggleGroup,
} from '@/components/ui'
import { formatCompactMoney, formatMoney, formatPercent } from '@/lib/format'
import { trailingReturn, useCategoryColor } from '@/lib/series'
import { useEffect, useState } from 'react'

const CHART_HEIGHT = 320
const PIE_HEIGHT = 360
/** The toggle row above the pie: the bars beside it take the same height. */
const TOGGLE_ROW = 44

const GROUPINGS = [
  { value: 'category', label: 'Category' },
  { value: 'asset', label: 'Asset' },
] as const

export default function OverviewPage() {
  const { data, error } = useOverview()
  const colorOf = useCategoryColor(data?.categories ?? [])
  const [selected, setSelected] = useState<string | null>(null)
  const [grouping, setGrouping] = useState<'category' | 'asset'>('category')

  // Esc goes back to the whole portfolio.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelected(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (error) return <AppAlert tone="danger">{error.message}</AppAlert>
  if (!data) {
    return (
      <AppStack gap="lg">
        <AppSkeleton shape="text" width={220} height={42} />
        <AppGrid cols={{ xs: 1, lg: 2 }} gap="md">
          <AppSkeleton height={CHART_HEIGHT} />
          <AppSkeleton height={CHART_HEIGHT} />
        </AppGrid>
        <AppSkeleton height={PIE_HEIGHT} />
      </AppStack>
    )
  }

  const categories = [...data.categories].sort(
    (a, b) => b.series.at(-1)!.value - a.series.at(-1)!.value
  )

  // A category can leave the portfolio while it is the selected one.
  const category = categories.find((item) => item.name === selected)
  const series = category?.series ?? data.portfolio
  const positions = category
    ? data.positions.filter((position) => position.category === category.name)
    : data.positions
  const byCategory = !category && grouping === 'category'
  const slices = byCategory
    ? categories.map((item) => ({
        label: item.name,
        value: item.series.at(-1)!.value,
      }))
    : positions.map((position) => ({
        label: position.ticker,
        value: position.value,
      }))
  const toggle = (name: string) => setSelected(name === selected ? null : name)

  return (
    <AppStack gap="lg">
      <AppStack gap="xs">
        <AppText variant="pageHeading">{formatMoney(data.value)}</AppText>
        <AppStack direction="row" gap="sm" align="baseline" wrap>
          <AppText variant="bodySmall" weight="strong" tone={data.cagr >= 0 ? 'success' : 'danger'}>
            {formatPercent(data.cagr)} p.a.
          </AppText>
          <AppText variant="bodySmall" tone="secondary">
            (CDI {formatPercent(data.cdi_cagr)})
          </AppText>
        </AppStack>
      </AppStack>

      <AppGrid cols={{ xs: 1, lg: 12 }} gap="md">
        <AppGridItem span={{ xs: 1, lg: 7 }}>
          <AppCard>
            <ReturnsChart
              name={category?.name ?? 'Portfolio'}
              series={series}
              cdi={data.cdi}
              height={CHART_HEIGHT}
            />
          </AppCard>
        </AppGridItem>
        <AppGridItem span={{ xs: 1, lg: 5 }}>
          <AppCard>
            <WealthChart series={series} height={CHART_HEIGHT} />
          </AppCard>
        </AppGridItem>
        <AppGridItem span={{ xs: 1, lg: 5 }}>
          <AppCard height="100%">
            <AppStack gap="sm">
              {category ? (
                <AppText variant="bodySmall" weight="strong">
                  {category.name}
                </AppText>
              ) : (
                <AppToggleGroup
                  label="Group by"
                  options={GROUPINGS}
                  value={grouping}
                  onChange={setGrouping}
                />
              )}
              <AppPieChart
                data={slices}
                colors={byCategory ? slices.map((slice) => colorOf(slice.label)) : undefined}
                isCurrency
                height={PIE_HEIGHT}
                minOuterLabelPercentage={4}
                onItemClick={byCategory ? toggle : undefined}
              />
            </AppStack>
          </AppCard>
        </AppGridItem>
        <AppGridItem span={{ xs: 1, lg: 7 }}>
          {/* How much each category returned in the last 12 months. */}
          <AppCard height="100%">
            <AppRankedBars
              bars={categories.map((item) => {
                const { value } = trailingReturn(item.series)
                return {
                  key: item.name,
                  label: item.name,
                  detail: formatCompactMoney(item.series.at(-1)!.value),
                  color: colorOf(item.name),
                  value,
                  display: formatPercent(value),
                }
              })}
              height={PIE_HEIGHT + TOGGLE_ROW}
              selectedKey={category?.name}
              onSelect={toggle}
            />
          </AppCard>
        </AppGridItem>
      </AppGrid>
    </AppStack>
  )
}
