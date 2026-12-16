import { useAssets, type Trade, type TradeChange } from '@/api'
import {
  AppAlert,
  AppButton,
  AppDayField,
  AppDialog,
  AppNumberField,
  AppSelect,
  AppStack,
  AppToggleGroup,
} from '@/components/ui'
import { useState } from 'react'

const SIDES = [
  { value: 'buy', label: 'Buy' },
  { value: 'sell', label: 'Sell' },
] as const

interface Props {
  /** The trade being edited; without it, a new one. */
  trade?: Trade
  /** The day a new trade starts with: the last one the prices reach. */
  today: string
  saving: boolean
  error: string | null
  onSave: (change: TradeChange) => void
  onClose: () => void
}

export default function TradeDialog({ trade, today, saving, error, onSave, onClose }: Props) {
  const { data: assets = [] } = useAssets()
  const [assetId, setAssetId] = useState<number | null>(trade?.asset_id ?? null)
  const [side, setSide] = useState(trade?.side ?? 'buy')
  const [day, setDay] = useState(trade?.day ?? today)
  const [quantity, setQuantity] = useState<number | null>(trade?.quantity ?? null)
  const [price, setPrice] = useState<number | null>(trade?.price ?? null)
  const [fees, setFees] = useState(trade?.fees ?? 0)

  const asset = assets.find((item) => item.id === (assetId ?? assets[0]?.id))
  const symbol = asset?.currency === 'USD' ? 'US$' : 'R$'

  return (
    <AppDialog
      open
      title={trade ? `Edit ${trade.ticker}` : 'New trade'}
      width="xs"
      onClose={onClose}
      closeLabel="Cancel"
      actions={
        <AppButton
          loading={saving}
          disabled={!asset || !day || !quantity || !price}
          onClick={() =>
            onSave({
              type: 'save',
              id: trade?.id,
              data: {
                asset_id: asset!.id,
                side,
                day,
                quantity: quantity!,
                price: price!,
                fees,
              },
            })
          }
        >
          Save
        </AppButton>
      }
    >
      <AppStack gap="md">
        {error && <AppAlert tone="danger">{error}</AppAlert>}
        <AppToggleGroup label="Side" options={SIDES} value={side} onChange={setSide} />
        <AppSelect
          label="Asset"
          size="full"
          options={assets.map((item) => ({ value: String(item.id), label: item.ticker }))}
          value={asset ? String(asset.id) : ''}
          onChange={(value) => setAssetId(Number(value))}
        />
        <AppDayField label="Date" value={day} onChange={setDay} />
        <AppNumberField
          label="Quantity"
          size="full"
          allowEmpty
          value={quantity}
          onChange={setQuantity}
        />
        <AppNumberField
          label="Price"
          size="full"
          prefix={symbol}
          step={0.01}
          allowEmpty
          value={price}
          onChange={setPrice}
        />
        <AppNumberField
          label="Fees"
          size="full"
          prefix="R$"
          step={0.01}
          value={fees}
          onChange={setFees}
        />
      </AppStack>
    </AppDialog>
  )
}
