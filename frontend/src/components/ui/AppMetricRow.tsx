import { Box } from '@mui/material'
import type { ReactNode } from 'react'
import { space, type SpaceToken } from '@/theme/tokens'
import { MetricRowContext } from './metric-row'

export interface AppMetricRowProps {
  children: ReactNode
  /** Padrão: `lg`. */
  gap?: SpaceToken
}

/* Uma fileira de `AppMetric`, alinhada.
 *
 * Solta, uma métrica `lg` tem rótulo maior e valor bem mais alto que uma `sm`.
 * Lado a lado e presas pelo topo, isso desalinhava a fileira inteira: os
 * rótulos em alturas diferentes e os números em linhas de base diferentes — o
 * "cabeçalho torto" que aparecia em toda faixa que abre com o número grande.
 *
 * Dentro da fileira todo rótulo tem o mesmo tamanho, e o valor pequeno
 * reserva a altura do grande, assentado embaixo: rótulos numa linha, números
 * noutra. */
export default function AppMetricRow({ children, gap = 'lg' }: AppMetricRowProps) {
  return (
    <MetricRowContext.Provider value>
      {/* Uma régua entre vizinhas: sem ela, quatro métricas de larguras
          diferentes liam como uma frase corrida. A régua é do primeiro
          filho em diante e some quando a fileira quebra de linha, porque o
          recuo negativo do container esconde a dela. */}
      <Box
        sx={(theme) => ({
          display: 'flex',
          flexWrap: 'wrap',
          rowGap: theme.spacing(space[gap]),
          marginLeft: `calc(-1 * ${theme.spacing(space[gap])})`,
          '& > *': {
            paddingLeft: theme.spacing(space[gap]),
            paddingRight: theme.spacing(space[gap]),
            borderLeft: '1px solid',
            borderColor: 'divider',
          },
          '& > *:first-of-type': { borderLeftColor: 'transparent' },
        })}
      >
        {children}
      </Box>
    </MetricRowContext.Provider>
  )
}
