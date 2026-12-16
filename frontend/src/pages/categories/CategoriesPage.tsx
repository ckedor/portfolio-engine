import { useOverview } from '@/api'
import {
  AppAlert,
  AppCard,
  AppColorSwatch,
  AppGrid,
  AppGridItem,
  AppPageHeader,
  AppPieChart,
  AppSkeleton,
  AppStack,
  AppText,
  Sparkline,
  useAppTheme,
} from '@/components/ui'
import { formatMoney, formatPercent } from '@/lib/format'
import { trailingReturn, useCategoryColor } from '@/lib/series'

const PIE_HEIGHT = 320
const CURVE_HEIGHT = 72

const tone = (value: number) => (value === 0 ? 'default' : value > 0 ? 'success' : 'danger')

/** The portfolio split into categories: the pie with the weight of each one
 *  and, beside it, a card per category, the largest first. */
export default function CategoriesPage() {
  const { data, error } = useOverview()
  const theme = useAppTheme()
  const colorOf = useCategoryColor(data?.categories ?? [])

  if (error) return <AppAlert tone="danger">{error.message}</AppAlert>
  if (!data) {
    return (
      <AppStack gap="lg">
        <AppPageHeader title="Categories" />
        <AppSkeleton height={PIE_HEIGHT} />
      </AppStack>
    )
  }

  const cards = data.categories
    .map((category) => {
      const positions = data.positions.filter((p) => p.category === category.name)
      return {
        name: category.name,
        color: colorOf(category.name),
        value: category.series.at(-1)!.value,
        profit: positions.reduce((sum, p) => sum + p.value - p.total_invested, 0),
        cagr: category.cagr,
        recent: trailingReturn(category.series),
      }
    })
    .sort((a, b) => b.value - a.value)

  return (
    <AppStack gap="lg">
      <AppPageHeader title="Categories" />
      <AppGrid cols={{ xs: 1, lg: 5 }} gap="md" align="start">
        <AppGridItem span={{ xs: 1, lg: 2 }}>
          <AppCard>
            <AppPieChart
              data={cards.map((card) => ({
                label: card.name,
                value: card.value,
              }))}
              colors={cards.map((card) => card.color)}
              height={PIE_HEIGHT}
              isCurrency
              minOuterLabelPercentage={4}
            />
          </AppCard>
        </AppGridItem>
        <AppGridItem span={{ xs: 1, lg: 3 }}>
          <AppGrid cols={{ xs: 1, sm: 2 }} gap="md">
            {cards.map((card) => (
              <AppCard key={card.name} accentColor={card.color}>
                <AppStack gap="md">
                  <AppStack direction="row" align="center" justify="between" gap="sm">
                    <AppStack direction="row" align="center" gap="xs">
                      <AppColorSwatch color={card.color} shape="bar" />
                      <AppText weight="strong" noWrap>
                        {card.name}
                      </AppText>
                    </AppStack>
                    <AppText variant="bodySmall" tone="secondary" noWrap>
                      {formatPercent(card.value / data.value, 1).replace('+', '')}
                    </AppText>
                  </AppStack>
                  <AppText variant="cardValue">{formatMoney(card.value)}</AppText>
                  <Sparkline
                    values={card.recent.curve.filter(
                      (_, i, all) => i % 5 === 0 || i === all.length - 1
                    )}
                    color={
                      card.recent.value >= 0 ? theme.palette.success.main : theme.palette.error.main
                    }
                    width={320}
                    height={CURVE_HEIGHT}
                    fullWidth
                  />
                  <AppStack direction="row" justify="between" gap="sm">
                    {[
                      {
                        label: '12m',
                        value: card.recent.value,
                        text: formatPercent(card.recent.value, 1),
                      },
                      {
                        label: 'CAGR',
                        value: card.cagr,
                        text: formatPercent(card.cagr, 1),
                      },
                      {
                        label: 'Profit',
                        value: card.profit,
                        text: formatMoney(card.profit),
                      },
                    ].map((metric) => (
                      <AppStack key={metric.label}>
                        <AppText variant="caption" tone="secondary" noWrap>
                          {metric.label}
                        </AppText>
                        <AppText variant="bodySmall" weight="strong" tone={tone(metric.value)}>
                          {metric.text}
                        </AppText>
                      </AppStack>
                    ))}
                  </AppStack>
                </AppStack>
              </AppCard>
            ))}
          </AppGrid>
        </AppGridItem>
      </AppGrid>
    </AppStack>
  )
}
