
import { formatMoney } from '@/lib/format'
import { Box } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import OuterLabel from './OuterLabel'
import PercentageLabel from './PercentageLabel'

type AppPieChartProps = {
  data: { label: string; value: number }[]
  height: number
  isCurrency?: boolean
  /** Como o valor de uma fatia se escreve no balão, quando não é dinheiro —
   *  um tamanho em bytes. Tem precedência sobre `isCurrency`. */
  formatValue?: (value: number) => string
  /** Cor da porcentagem dentro da fatia. O padrão é escuro, para fatia viva;
   *  quem esmaece as cores passa a do texto da página. */
  percentageColor?: string
  colors?: string[]
  onItemClick?: (label: string) => void
  minOuterLabelPercentage?: number
}

export default function AppPieChart({
  data,
  height,
  isCurrency = false,
  formatValue,
  percentageColor,
  colors,
  onItemClick,
  minOuterLabelPercentage = 0,
}: AppPieChartProps) {
  const theme = useTheme()
  const fallbackColors = theme.palette.chart.colors
  const activeColors = colors?.length ? colors : fallbackColors
  const bgPage   = theme.palette.background.default
  const textMain = theme.palette.text.primary

  const total = data.reduce((sum, item) => sum + item.value, 0)
  const labels = data.map((item) => item.label)

  return (
    <Box
      sx={{
        height,
        '& .recharts-sector:focus': { outline: 'none' },
        '& .recharts-text:focus': { outline: 'none' },
        '& .recharts-pie-label-text:focus': { outline: 'none' },
        '& .recharts-tooltip-wrapper:focus': { outline: 'none' },
        '& .recharts-text tspan': { fill: textMain },
      }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="label"
            innerRadius="40%"
            outerRadius="68%"
            isAnimationActive={false}
            labelLine={false}
            label={(props) => (
              <PercentageLabel
                {...props}
                minPercentage={minOuterLabelPercentage}
                color={percentageColor}
              />
            )}
            startAngle={90}
            endAngle={-270}
            stroke={bgPage}
            strokeWidth={0}
            onClick={(entry) => onItemClick?.(entry.label)}
            style={{ cursor: onItemClick ? 'pointer' : 'default' }}
          >
            {data.map((_, index) => (
              <Cell key={`cell-${index}`} fill={activeColors[index % activeColors.length]} />
            ))}
          </Pie>

          <Pie
            data={data}
            dataKey="value"
            nameKey="label"
            outerRadius="72%"
            fill="none"
            stroke="none"
            isAnimationActive={false}
            labelLine={false}
            label={(props) => (
              <OuterLabel
                {...props}
                labels={labels}
                minPercentage={minOuterLabelPercentage}
              />
            )}
            startAngle={90}
            endAngle={-270}
            tooltipType="none"
          />

          <Tooltip
            contentStyle={{
              borderRadius: 8,
              border: 'none',
              boxShadow: '0 2px 12px rgba(0,0,0,0.12)',
              fontSize: 13,
            }}
            formatter={(value: number, name: string) => {
              const percentage = total > 0 ? (Number(value) / total) * 100 : 0
              const formattedValue = formatValue
                ? formatValue(value)
                : isCurrency
                  ? formatMoney(value)
                  : value
              return [`${formattedValue} (${percentage.toFixed(1)}%)`, name]
            }}
          />
        </PieChart>
      </ResponsiveContainer>
    </Box>
  )
}
