import { useTheme } from '@mui/material'
import { PieLabelRenderProps } from 'recharts'

/** Abaixo disto a fatia é fina demais para o nome caber ao lado das vizinhas:
 *  os rótulos de duas fatias de 1% e 2% se escrevem um por cima do outro, e
 *  nenhum dos dois se lê. O piso é do gráfico, e não de quem o usa — antes
 *  cada tela escolhia o seu (1%, 2%, 4%), e a visão por categoria, a mais
 *  apertada, escolhia justamente o menor. O que a fatia vale continua no
 *  percentual dentro dela e no tooltip. */
export const MIN_NAME_PERCENTAGE = 5

const FONT_SIZE = 14

type OuterLabelProps = PieLabelRenderProps & {
  labels: string[]
  /** Um piso mais alto que o do gráfico, para a tela que quer menos nomes.
   *  Um mais baixo não vale: o `MIN_NAME_PERCENTAGE` ganha. */
  minPercentage: number
}

export default function OuterLabel({
  cx,
  cy,
  midAngle,
  outerRadius,
  percent,
  index,
  labels,
  minPercentage,
}: OuterLabelProps) {
  const theme = useTheme()
  /* Quando a pizza passa a ter menos fatias, o gráfico ainda desenha uma vez
     os rótulos das antigas, com um índice que a lista nova não tem. */
  const name = typeof index === 'number' ? labels[index] : undefined

  if (
    !name ||
    typeof cx !== 'number' ||
    typeof cy !== 'number' ||
    typeof midAngle !== 'number' ||
    typeof outerRadius !== 'number' ||
    Number(percent) * 100 < Math.max(minPercentage, MIN_NAME_PERCENTAGE)
  ) {
    return null
  }

  const RADIAN = Math.PI / 180
  const radius = outerRadius + 16
  const y = cy + radius * Math.sin(-midAngle * RADIAN)
  /* O nome é centrado no ponto, e um comprido ("Ações/ETFs BR") entraria pela
     fatia: ele é empurrado para fora até a borda da pizza naquela altura, sem
     passar do limite do gráfico. */
  const halfWidth = name.length * FONT_SIZE * 0.27
  const pieEdge = Math.sqrt(Math.max(0, outerRadius ** 2 - (y - cy) ** 2))
  const side = Math.cos(-midAngle * RADIAN) < 0 ? -1 : 1
  const distance = Math.max(
    Math.abs(radius * Math.cos(-midAngle * RADIAN)),
    pieEdge > 0 ? pieEdge + halfWidth : 0
  )
  const x = cx + side * Math.min(distance, Math.max(0, cx - halfWidth))

  return (
    <text
      x={x}
      y={y}
      fill={theme.palette.text.primary}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={FONT_SIZE}
      style={{ pointerEvents: 'none' }}
    >
      {name}
    </text>
  )
}
