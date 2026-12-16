import { useChangeTrade, useOverview, useTrades, type Trade, type TradeChange } from '@/api'
import {
  AppAlert,
  AppButton,
  AppCard,
  AppConfirmDialog,
  AppIconButton,
  AppPageHeader,
  AppSelect,
  AppSimpleTable,
  AppSkeleton,
  AppSnackbar,
  AppStack,
  AppText,
  type AppSimpleTableColumn,
} from '@/components/ui'
import { formatMoney, formatQuantity } from '@/lib/format'
import AddIcon from '@mui/icons-material/Add'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import dayjs from 'dayjs'
import { useState } from 'react'
import TradeDialog from './TradeDialog'

const ALL = 'all'

export default function TradesPage() {
  const { data, error } = useTrades()
  const { data: overview } = useOverview()
  const change = useChangeTrade()
  const [ticker, setTicker] = useState(ALL)
  const [editing, setEditing] = useState<Trade | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Trade | null>(null)
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)

  const run = (request: TradeChange) =>
    change.mutate(request, {
      onSuccess: ({ calculation_ms }) => {
        setEditing(null)
        setNotice({
          tone: 'success',
          message: `Portfolio recalculated in ${Math.round(calculation_ms)} ms`,
        })
      },
      // The dialog shows why a trade was refused; a deletion has no dialog left.
      onError: (failure) => {
        if (request.type === 'delete') setNotice({ tone: 'danger', message: failure.message })
      },
    })
  const open = (trade: Trade | 'new') => {
    change.reset()
    setEditing(trade)
  }

  if (error) return <AppAlert tone="danger">{error.message}</AppAlert>

  const trades = data?.trades ?? []
  const tickers = [...new Set(trades.map((trade) => trade.ticker))].sort()
  const filter = tickers.includes(ticker) ? ticker : ALL

  const columns: AppSimpleTableColumn<Trade>[] = [
    {
      label: 'Date',
      render: (trade) => dayjs(trade.day).format('MMM D, YYYY'),
      sortValue: (trade) => trade.day,
    },
    { label: 'Asset', render: (trade) => trade.ticker, sortValue: (trade) => trade.ticker },
    {
      label: 'Side',
      sortValue: (trade) => trade.side,
      render: (trade) => (
        <AppText variant="bodySmall" tone={trade.side === 'buy' ? 'success' : 'danger'}>
          {trade.side === 'buy' ? 'Buy' : 'Sell'}
        </AppText>
      ),
    },
    { label: 'Quantity', align: 'right', render: (trade) => formatQuantity(trade.quantity) },
    {
      label: 'Price',
      align: 'right',
      render: (trade) => formatMoney(trade.price, trade.currency),
    },
    { label: 'Fees', align: 'right', render: (trade) => formatMoney(trade.fees) },
    {
      label: 'Total (BRL)',
      align: 'right',
      render: (trade) => formatMoney(trade.total_brl),
      sortValue: (trade) => trade.total_brl,
    },
    {
      label: '',
      align: 'right',
      render: (trade) => (
        <AppStack direction="row" gap="none" justify="end">
          <AppIconButton label="Edit" tooltip size="sm" onClick={() => open(trade)}>
            <EditOutlinedIcon fontSize="small" />
          </AppIconButton>
          <AppIconButton label="Delete" tooltip size="sm" onClick={() => setDeleting(trade)}>
            <DeleteOutlineIcon fontSize="small" />
          </AppIconButton>
        </AppStack>
      ),
    },
  ]

  return (
    <AppStack gap="lg">
      <AppPageHeader
        title="Trades"
        actions={
          <>
            <AppSelect
              label="Asset"
              hideLabel
              size="auto"
              options={[
                { value: ALL, label: 'All assets' },
                ...tickers.map((item) => ({ value: item, label: item })),
              ]}
              value={filter}
              onChange={setTicker}
            />
            <AppButton
              icon={<AddIcon />}
              // A new trade starts on the portfolio's last day, which comes with the overview.
              disabled={!overview}
              onClick={() => open('new')}
            >
              New trade
            </AppButton>
          </>
        }
      />
      {data ? (
        <AppCard noPadding>
          <AppSimpleTable
            // Another filter starts again from the first page.
            key={filter}
            rows={trades.filter((trade) => filter === ALL || trade.ticker === filter)}
            columns={columns}
            getRowKey={(trade) => trade.id}
            pageSize={25}
          />
        </AppCard>
      ) : (
        <AppSkeleton height={480} />
      )}

      {editing && overview && (
        <TradeDialog
          trade={editing === 'new' ? undefined : editing}
          today={overview.as_of}
          saving={change.isPending}
          error={change.error?.message ?? null}
          onSave={run}
          onClose={() => setEditing(null)}
        />
      )}
      <AppConfirmDialog
        open={deleting !== null}
        title="Delete trade"
        tone="danger"
        confirmLabel="Delete"
        onConfirm={() => {
          run({ type: 'delete', id: deleting!.id })
          setDeleting(null)
        }}
        onCancel={() => setDeleting(null)}
      >
        {deleting &&
          `${deleting.side === 'buy' ? 'Buy' : 'Sell'} ${formatQuantity(deleting.quantity)} ${deleting.ticker}, ${dayjs(deleting.day).format('MMM D, YYYY')}`}
      </AppConfirmDialog>
      <AppSnackbar
        open={notice !== null}
        tone={notice?.tone ?? 'success'}
        message={notice?.message ?? ''}
        onClose={() => setNotice(null)}
      />
    </AppStack>
  )
}
