export const LOCALE = 'en-US'

export const formatMoney = (value: number, currency: 'BRL' | 'USD' = 'BRL') =>
  value.toLocaleString(LOCALE, { style: 'currency', currency })

/** A fraction as a signed percentage: 0.1234 is +12.34%. */
export const formatPercent = (value: number, digits = 2) =>
  `${value > 0 ? '+' : ''}${(value * 100).toLocaleString(LOCALE, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}%`

export const formatQuantity = (value: number) =>
  value.toLocaleString(LOCALE, { maximumFractionDigits: 4 })

/** The order of magnitude, with one decimal: R$617.5K. */
export const formatCompactMoney = (value: number) =>
  value.toLocaleString(LOCALE, {
    style: 'currency',
    currency: 'BRL',
    notation: 'compact',
    maximumFractionDigits: 1,
  })
