import { useConsolidate, useIngest, useOperations, type IngestionRun } from '@/api'
import {
  AppAlert,
  AppButton,
  AppCard,
  AppMetric,
  AppPageHeader,
  AppSimpleTable,
  AppSkeleton,
  AppSnackbar,
  AppStack,
  AppText,
  SectionTitle,
  type AppSimpleTableColumn,
} from '@/components/ui'
import CloudDownloadOutlinedIcon from '@mui/icons-material/CloudDownloadOutlined'
import RefreshIcon from '@mui/icons-material/Refresh'
import dayjs from 'dayjs'
import { useState } from 'react'

const when = (moment: string) => dayjs(moment).format('MMM D, YYYY HH:mm:ss')

const columns: AppSimpleTableColumn<IngestionRun>[] = [
  { label: 'Started', render: (run) => when(run.started_at), sortValue: (run) => run.started_at },
  { label: 'Source', render: (run) => run.source, sortValue: (run) => run.source },
  {
    label: 'Status',
    sortValue: (run) => run.status,
    render: (run) => (
      <AppText variant="bodySmall" tone={run.status === 'ok' ? 'success' : 'danger'}>
        {run.status === 'ok' ? 'OK' : 'Failed'}
      </AppText>
    ),
  },
  { label: 'Rows', align: 'right', render: (run) => run.rows.toLocaleString('en-US') },
  { label: 'Detail', width: 'clamped', render: (run) => run.detail ?? '' },
]

export default function OperationsPage() {
  const { data, error } = useOperations()
  const consolidate = useConsolidate()
  const ingest = useIngest()
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)
  const failed = (failure: Error) => setNotice({ tone: 'danger', message: failure.message })

  const recalculate = () =>
    consolidate.mutate(undefined, {
      onSuccess: ({ trades, calculation_ms }) =>
        setNotice({
          tone: 'success',
          message: `${trades} trades recalculated in ${Math.round(calculation_ms)} ms`,
        }),
      onError: failed,
    })
  const bringMarket = () =>
    ingest.mutate(undefined, {
      onSuccess: ({ runs, calculation_ms }) => {
        const rows = runs.reduce((sum, run) => sum + (run.source === 'catalog' ? 0 : run.rows), 0)
        const failures = runs.filter((run) => run.status === 'failed').length
        setNotice({
          tone: failures ? 'danger' : 'success',
          message:
            (failures ? `${failures} sources failed. ` : '') +
            (rows
              ? `${rows} rows ingested, recalculated in ${Math.round(calculation_ms ?? 0)} ms`
              : 'Nothing new from the providers'),
        })
      },
      onError: failed,
    })

  if (error) return <AppAlert tone="danger">{error.message}</AppAlert>
  const busy = consolidate.isPending || ingest.isPending
  const stamp = data?.consolidation

  return (
    <AppStack gap="lg">
      <AppPageHeader
        title="Operations"
        actions={
          <>
            <AppButton
              emphasis="outline"
              icon={<CloudDownloadOutlinedIcon />}
              loading={ingest.isPending}
              disabled={busy}
              onClick={bringMarket}
            >
              Ingest market data
            </AppButton>
            <AppButton
              icon={<RefreshIcon />}
              loading={consolidate.isPending}
              disabled={busy}
              onClick={recalculate}
            >
              Recalculate
            </AppButton>
          </>
        }
        metrics={
          data && (
            <>
              <AppMetric
                label="Consolidation"
                value={stamp ? (data.current ? 'Current' : 'Behind') : 'Never ran'}
                tone={data.current ? 'success' : 'danger'}
                size="lg"
              />
              <AppMetric
                label="Up to"
                value={stamp ? dayjs(stamp.as_of).format('MMM D, YYYY') : '—'}
              />
              <AppMetric label="Last run" value={stamp ? when(stamp.finished_at) : '—'} />
              <AppMetric label="Trades" value={stamp ? String(stamp.trades) : '—'} />
              <AppMetric
                label="Took"
                value={stamp ? `${Math.round(stamp.duration_ms).toLocaleString('en-US')} ms` : '—'}
              />
              <AppMetric
                label="Market source"
                value={data.market_source === 'live' ? 'Providers (live)' : 'Snapshot files'}
              />
            </>
          )
        }
      />
      <SectionTitle>Ingestion runs</SectionTitle>
      {data ? (
        <AppCard noPadding>
          <AppSimpleTable
            rows={data.runs}
            columns={columns}
            getRowKey={(run) => run.id}
            pageSize={20}
          />
        </AppCard>
      ) : (
        <AppSkeleton height={400} />
      )}
      <AppSnackbar
        open={notice !== null}
        tone={notice?.tone ?? 'success'}
        message={notice?.message ?? ''}
        onClose={() => setNotice(null)}
      />
    </AppStack>
  )
}
