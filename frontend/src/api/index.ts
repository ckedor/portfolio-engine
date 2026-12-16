import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

export interface SeriesPoint {
  date: string
  value: number
  acc_return: number
}

export interface Position {
  asset_id: number
  ticker: string
  name: string
  category: string
  quantity: number
  average_price: number
  price: number
  value: number
  /** Buys minus sales, at the traded prices: what is still put in. */
  total_invested: number
  /** Everything the asset has paid. */
  dividends: number
  acc_return: number
  twelve_months_return: number
  cagr: number
}

export interface Category {
  name: string
  cagr: number
  series: SeriesPoint[]
}

export interface Overview {
  as_of: string
  calculation_ms: number
  value: number
  cagr: number
  cdi_cagr: number
  positions: Position[]
  portfolio: (SeriesPoint & { invested: number })[]
  /** Net money put in each month (sales count negative), as YYYY-MM. */
  contributions: { month: string; amount: number }[]
  cdi: Pick<SeriesPoint, 'date' | 'acc_return'>[]
  categories: Category[]
}

export interface Asset {
  id: number
  ticker: string
  name: string
  currency: 'BRL' | 'USD'
}

export type Side = 'buy' | 'sell'

export interface TradeInput {
  asset_id: number
  day: string
  side: Side
  quantity: number
  /** In the asset's own currency. */
  price: number
  fees: number
}

export interface Trade extends TradeInput {
  id: number
  ticker: string
  category: string
  currency: 'BRL' | 'USD'
  total_brl: number
}

async function request<T>(path: string, init?: { method: string; body?: unknown }): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method: init?.method,
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
  })
  if (!response.ok) {
    const detail = (await response.json().catch(() => null))?.detail
    throw new Error(typeof detail === 'string' ? detail : `The request failed (${response.status})`)
  }
  return response.json()
}

export const useOverview = () =>
  useQuery({ queryKey: ['overview'], queryFn: () => request<Overview>('/overview') })

export const useAssets = () =>
  useQuery({ queryKey: ['assets'], queryFn: () => request<Asset[]>('/assets') })

export const useTrades = () =>
  useQuery({ queryKey: ['trades'], queryFn: () => request<{ trades: Trade[] }>('/trades') })

export type TradeChange =
  | { type: 'save'; id?: number; data: TradeInput }
  | { type: 'delete'; id: number }

/** Every change recalculates the portfolio on the server, so everything read
 *  from it is stale afterwards. */
export function useChangeTrade() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (change: TradeChange) => {
      const path = change.id == null ? '/trades' : `/trades/${change.id}`
      return request<{ id: number; calculation_ms: number }>(
        path,
        change.type === 'delete'
          ? { method: 'DELETE' }
          : { method: change.id == null ? 'POST' : 'PUT', body: change.data }
      )
    },
    onSuccess: () => client.invalidateQueries(),
  })
}
