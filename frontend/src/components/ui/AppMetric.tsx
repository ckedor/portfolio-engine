import { Box, Typography } from '@mui/material'
import { useContext, type ReactNode } from 'react'
import AppTooltip from './AppTooltip'
import { MetricRowContext } from './metric-row'

/* Um número com o nome dele em cima.
 *
 * O rótulo é pequeno e apagado, o valor é o que se lê — a ordem inversa da
 * lista de `rótulo: valor`, que dá ao nome o mesmo peso do número e faz a
 * faixa inteira ler como formulário.
 *
 * `lg` é o número principal da tela, `sm` são os que o qualificam ao lado. */

type Tone = 'default' | 'secondary' | 'success' | 'danger'

const TONE: Record<Tone, string | undefined> = {
  default: undefined,
  secondary: 'text.secondary',
  success: 'success.main',
  danger: 'error.main',
}

/** A caixa da linha do valor `lg`: é a altura que um valor `sm` reserva
 *  numa `AppMetricRow` para assentar na mesma linha de base. */
const LARGE_VALUE_LINE_HEIGHT = 1.15

/** Largura mínima no mobile: sem ela os itens de uma linha que quebra
 *  encolhem até o rótulo virar duas linhas. */
const MIN_WIDTH_XS = 128

export interface AppMetricProps {
  label: string
  value: string
  /** Padrão: `sm`. */
  size?: 'sm' | 'lg'
  /** Padrão: `default`. */
  tone?: Tone
  /** Colado ao lado do valor, na mesma linha de base — a taxa que qualifica
   *  o número sem virar uma métrica própria. Numa `AppMetricRow` desce para
   *  a linha de baixo: lado a lado com o valor, cada métrica da fileira
   *  ficava de uma largura e a faixa lia bagunçada. */
  suffix?: ReactNode
  /** Uma linha pequena sob o valor: a comparação, a média, a data. */
  sub?: ReactNode
  /** `center` para a fileira de números que legenda um gráfico, onde o
   *  alinhamento à esquerda deixa os rótulos desencontrados dos valores.
   *  Padrão: `start`. */
  align?: 'start' | 'center'
  /** O que o número responde, em uma frase, para o rótulo que é jargão —
   *  "P/VP" não diz nada a quem não conhece a sigla. Aparece ao passar o
   *  mouse no rótulo, sem marca nele. */
  hint?: string
}

export default function AppMetric({
  label,
  value,
  size = 'sm',
  tone = 'default',
  suffix,
  sub,
  align = 'start',
  hint,
}: AppMetricProps) {
  const inRow = useContext(MetricRowContext)
  // Na fileira todo valor tem o mesmo corpo: o `lg` solto é o número da
  // tela; numa faixa de quatro, um grande entre três pequenos desalinhava.
  const valueVariant = inRow ? 'h6' : size === 'lg' ? 'h5' : 'body1'
  const below = inRow ? [suffix, sub] : [sub]
  // O rótulo com dica não ganha marca: o sublinhado pontilhado que avisava
  // dela poluía toda tela cheia de métricas. A dica aparece ao passar o mouse.
  const heading = (
    <Typography
      variant={size === 'lg' && !inRow ? 'body2' : 'caption'}
      color="text.secondary"
      sx={{ display: 'block', lineHeight: 1.2 }}
    >
      {label}
    </Typography>
  )

  return (
    <Box sx={{ minWidth: { xs: MIN_WIDTH_XS, sm: 'auto' }, textAlign: align }}>
      {hint ? <AppTooltip title={hint}>{heading}</AppTooltip> : heading}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: align === 'center' ? 'center' : 'flex-start',
          gap: 1,
        }}
      >
        <Typography
          variant={valueVariant}
          sx={{
            fontWeight: 700,
            color: TONE[tone],
            lineHeight: valueVariant === 'body1' ? 1.35 : LARGE_VALUE_LINE_HEIGHT,
            whiteSpace: 'nowrap',
          }}
        >
          {value}
        </Typography>
        {!inRow && suffix}
      </Box>
      {below.some(Boolean) && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: align === 'center' ? 'center' : 'flex-start',
            gap: 1,
            minHeight: '1.4em',
            fontSize: (theme) => theme.typography.caption.fontSize,
            color: 'text.secondary',
            '& .MuiTypography-root': { fontSize: 'inherit' },
          }}
        >
          {below}
        </Box>
      )}
    </Box>
  )
}
