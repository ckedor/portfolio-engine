import { Box, Typography } from '@mui/material'
import AppColorSwatch from './AppColorSwatch'
import { useAppTheme } from './useAppTheme'

/* Um resultado por linha, do maior para o menor, com a barra saindo do zero.
 *
 * Irmão do `AppDivergingBars`, para poucas linhas com identidade própria: cada
 * uma traz a cor da série e um segundo dado embaixo do nome, e o valor mora na
 * ponta da barra. Trocando a métrica, as linhas deslizam para o novo lugar —
 * por isso são posicionadas, e não empilhadas. */

export interface AppRankedBar {
  key: string
  label: string
  /** O segundo dado, embaixo do nome. */
  detail: string
  /** A cor da série nos gráficos vizinhos. */
  color: string
  /** Nulo, a linha vai para o fim, sem barra. */
  value: number | null
  /** O que se lê na ponta da barra, já formatado. */
  display: string
  /** Ressalva ao valor, embaixo dele. */
  note?: string
}

export interface AppRankedBarsProps {
  bars: AppRankedBar[]
  selectedKey?: string
  onSelect: (key: string) => void
  /** A altura a repartir entre as linhas. Quando elas não cabem, rolam. */
  height: number
}

const MIN_ROW = 46
/** Com poucas linhas elas crescem até aqui; o que ainda sobrar fica dividido
 *  entre em cima e embaixo. */
const MAX_ROW = 104
/** Espaço na ponta de cada lado para o maior valor escrito. */
const TIP_WIDTH = 76
/** A marca de cor e os respiros da coluna dos nomes. */
const LABEL_CHROME = 28
const TRANSITION = '300ms ease-out'

export default function AppRankedBars({ bars, selectedKey, onSelect, height }: AppRankedBarsProps) {
  const theme = useAppTheme()
  const ranked = [...bars].sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity))
  const values = bars.map((bar) => bar.value ?? 0)
  const min = Math.min(0, ...values)
  const range = Math.max(0, ...values) - min || 1
  const at = (value: number) => ((value - min) / range) * 100
  const rowHeight = Math.min(Math.max(height / (bars.length || 1), MIN_ROW), MAX_ROW)
  const contentHeight = rowHeight * bars.length
  // A barra engrossa com a linha, para não virar um fio no meio do espaço.
  const barHeight = Math.min(Math.max(Math.round(rowHeight * 0.36), 22), 34)
  /* A coluna dos nomes tem a largura do maior texto, e o resto é das barras.
     `ch` é a largura do zero, que sobra um pouco para texto corrido. */
  const longest = Math.max(0, ...bars.flatMap((bar) => [bar.label.length, bar.detail.length]))
  const labelWidth = `min(${longest}ch + ${LABEL_CHROME}px, 34%, 190px)`
  const area = {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: `calc(${labelWidth} + ${min < 0 ? TIP_WIDTH : 8}px)`,
    right: TIP_WIDTH,
    transition: `left ${TRANSITION}`,
  }

  return (
    <Box
      sx={{
        height,
        // A letra dos nomes, para o `ch` da coluna deles.
        fontSize: theme.typography.body2.fontSize,
        overflowX: 'hidden',
        overflowY: 'auto',
        '@media (prefers-reduced-motion: reduce)': { '& *': { transition: 'none !important' } },
      }}
    >
      <Box
        sx={{
          position: 'relative',
          height: contentHeight,
          mt: `${Math.max((height - contentHeight) / 2, 0)}px`,
        }}
      >
        {/* A linha do zero, contínua de uma linha para a outra. */}
        <Box sx={area}>
          <Box
            sx={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: `${at(0)}%`,
              width: '1px',
              bgcolor: 'divider',
              transition: `left ${TRANSITION}`,
            }}
          />
        </Box>
        {bars.map((bar) => {
          const value = bar.value ?? 0
          const positive = value >= 0
          const color =
            bar.value == null
              ? theme.palette.text.secondary
              : positive
                ? theme.palette.success.main
                : theme.palette.error.main
          return (
            <Box
              key={bar.key}
              component="button"
              type="button"
              aria-pressed={bar.key === selectedKey}
              onClick={() => onSelect(bar.key)}
              sx={{
                position: 'absolute',
                top: ranked.indexOf(bar) * rowHeight,
                left: 0,
                width: '100%',
                height: rowHeight,
                p: 0,
                border: 'none',
                borderRadius: `${theme.radius.sm}px`,
                font: 'inherit',
                color: 'inherit',
                textAlign: 'left',
                cursor: 'pointer',
                bgcolor: bar.key === selectedKey ? 'action.selected' : 'transparent',
                transition: `top ${TRANSITION}, background-color 150ms`,
                '&:hover': { bgcolor: bar.key === selectedKey ? 'action.selected' : 'action.hover' },
                '&:focus-visible': {
                  outline: `2px solid ${theme.palette.primary.main}`,
                  outlineOffset: '-2px',
                },
              }}
            >
              <Box
                sx={{
                  width: labelWidth,
                  height: '100%',
                  pl: 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                }}
              >
                <AppColorSwatch color={bar.color} shape="bar" />
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" noWrap sx={{ fontWeight: 600, lineHeight: 1.35 }}>
                    {bar.label}
                  </Typography>
                  <Typography
                    variant="caption"
                    noWrap
                    sx={{
                      display: 'block',
                      lineHeight: 1.35,
                      color: 'text.secondary',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {bar.detail}
                  </Typography>
                </Box>
              </Box>
              <Box sx={area}>
                {bar.value != null && (
                  <Box
                    sx={{
                      position: 'absolute',
                      top: '50%',
                      height: barHeight,
                      transform: 'translateY(-50%)',
                      left: `${at(Math.min(value, 0))}%`,
                      width: `${(Math.abs(value) / range) * 100}%`,
                      minWidth: '2px',
                      borderRadius: `${theme.radius.sm}px`,
                      bgcolor: color,
                      opacity: 0.8,
                      transition: `left ${TRANSITION}, width ${TRANSITION}`,
                    }}
                  />
                )}
                <Box
                  sx={{
                    position: 'absolute',
                    top: '50%',
                    left: `${at(value)}%`,
                    transform: `translate(${positive ? '0' : '-100%'}, -50%)`,
                    px: 1,
                    whiteSpace: 'nowrap',
                    textAlign: positive ? 'left' : 'right',
                    transition: `left ${TRANSITION}`,
                  }}
                >
                  <Typography
                    variant="body2"
                    sx={{ fontWeight: 600, lineHeight: 1.35, fontVariantNumeric: 'tabular-nums', color }}
                  >
                    {bar.display}
                  </Typography>
                  {bar.note && (
                    <Typography
                      variant="caption"
                      sx={{ display: 'block', lineHeight: 1.2, color: 'text.secondary' }}
                    >
                      {bar.note}
                    </Typography>
                  )}
                </Box>
              </Box>
            </Box>
          )
        })}
      </Box>
    </Box>
  )
}
