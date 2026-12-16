import { useOverview, type Position } from '@/api'
import {
  AppAlert,
  AppCard,
  AppGroupHeader,
  AppPageHeader,
  AppSimpleTable,
  AppSkeleton,
  AppStack,
  AppText,
  MiniDonut,
  type AppSimpleTableColumn,
} from '@/components/ui'
import { formatMoney, formatPercent, formatQuantity } from '@/lib/format'
import { useCategoryColor } from '@/lib/series'

const tone = (value: number) => (value === 0 ? 'default' : value > 0 ? 'success' : 'danger')

/** The held assets, one table per category, the largest first. */
export default function AssetsPage() {
  const { data, error } = useOverview()
  const colorOf = useCategoryColor(data?.categories ?? [])

  if (error) return <AppAlert tone="danger">{error.message}</AppAlert>
  if (!data) {
    return (
      <AppStack gap="lg">
        <AppPageHeader title="Assets" />
        <AppSkeleton height={240} />
        <AppSkeleton height={240} />
      </AppStack>
    )
  }

  const total = data.value
  const groups = new Map<string, Position[]>()
  for (const position of data.positions) {
    groups.set(position.category, [...(groups.get(position.category) ?? []), position])
  }
  const sum = (positions: Position[]) => positions.reduce((acc, p) => acc + p.value, 0)
  const sorted = [...groups].sort(([, a], [, b]) => sum(b) - sum(a))

  // Fixed shares, so the columns line up from one category's table to the next.
  const columns = (color: string): AppSimpleTableColumn<Position>[] => [
    {
      label: '',
      share: 0.05,
      render: (p) => <MiniDonut value={total ? (p.value / total) * 100 : 0} color={color} />,
    },
    {
      label: 'Asset',
      share: 0.22,
      render: (p) => (
        <AppStack>
          <AppText variant="bodySmall" weight="strong" noWrap>
            {p.name}
          </AppText>
          <AppText variant="caption" tone="secondary" noWrap>
            {p.ticker}
          </AppText>
        </AppStack>
      ),
    },
    {
      label: 'Quantity',
      share: 0.08,
      align: 'right',
      render: (p) => formatQuantity(p.quantity),
    },
    {
      label: 'Price',
      share: 0.11,
      align: 'right',
      render: (p) => (
        <AppStack align="end">
          <AppText variant="bodySmall">{formatMoney(p.price)}</AppText>
          <AppText variant="caption" tone="secondary">
            avg {formatMoney(p.average_price)}
          </AppText>
        </AppStack>
      ),
    },
    {
      label: 'Value',
      share: 0.11,
      align: 'right',
      render: (p) => (
        <AppText variant="bodySmall" weight="strong">
          {formatMoney(p.value)}
        </AppText>
      ),
    },
    {
      label: 'Invested',
      share: 0.11,
      align: 'right',
      hint: 'Buys minus sales, at the traded prices.',
      render: (p) => (
        <AppText variant="bodySmall" tone="secondary">
          {p.total_invested > 0 ? formatMoney(p.total_invested) : '—'}
        </AppText>
      ),
    },
    {
      label: 'Profit',
      share: 0.11,
      align: 'right',
      hint: 'Value minus invested, without dividends.',
      render: (p) => {
        const profit = p.value - p.total_invested
        return (
          <AppStack align="end">
            <AppText variant="bodySmall" weight="strong" tone={tone(profit)}>
              {formatMoney(profit)}
            </AppText>
            {p.total_invested > 0 && (
              <AppText variant="caption" tone={tone(profit)}>
                {formatPercent(profit / p.total_invested)}
              </AppText>
            )}
          </AppStack>
        )
      },
    },
    {
      label: 'Dividends',
      share: 0.09,
      align: 'right',
      render: (p) => (
        <AppText variant="bodySmall" tone="secondary">
          {p.dividends > 0 ? formatMoney(p.dividends) : '—'}
        </AppText>
      ),
    },
    {
      label: 'Return',
      share: 0.12,
      align: 'right',
      hint: 'Time-weighted, with dividends.',
      render: (p) => (
        <AppStack align="end">
          <AppText variant="bodySmall" weight="strong" tone={tone(p.acc_return)}>
            {formatPercent(p.acc_return)}
          </AppText>
          <AppText variant="caption" tone={tone(p.cagr)}>
            {formatPercent(p.cagr)} p.a.
          </AppText>
        </AppStack>
      ),
    },
  ]

  return (
    <AppStack gap="lg">
      <AppPageHeader title="Assets" />
      {sorted.map(([category, positions]) => {
        const value = sum(positions)
        return (
          <AppCard key={category}>
            <AppStack gap="sm">
              <AppGroupHeader
                title={category}
                trailing={
                  <AppStack direction="row" align="baseline" gap="sm">
                    <AppText variant="bodySmall" weight="strong">
                      {formatMoney(value)}
                    </AppText>
                    <AppText variant="caption" tone="secondary">
                      {formatPercent(value / total).replace('+', '')}
                    </AppText>
                  </AppStack>
                }
              />
              <AppSimpleTable
                rows={[...positions].sort((a, b) => b.value - a.value)}
                columns={columns(colorOf(category))}
                getRowKey={(p) => p.asset_id}
              />
            </AppStack>
          </AppCard>
        )
      })}
    </AppStack>
  )
}
