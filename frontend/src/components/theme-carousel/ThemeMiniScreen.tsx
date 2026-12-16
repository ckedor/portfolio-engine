import { navRailBackground, type ThemeDefinition } from '@/theme/themes'

/* O resumo da carteira, redesenhado do zero num SVG só e pintado com um tema:
 * a barra, a lateral, o patrimônio, o gráfico de rentabilidade e dois
 * cartões. Não é a tela de verdade — é um elemento por tema, sem React nem
 * MUI por dentro, para o carrossel da página pública girar leve. */

export const MINI_WIDTH = 640
export const MINI_HEIGHT = 400

const NAV = ['Overview', 'Trades', 'Taxes']
const CATEGORIES = [
  { label: 'Stocks', value: 'R$ 215,249', share: 0.34 },
  { label: 'Fixed Income', value: 'R$ 192,388', share: 0.3 },
  { label: 'Real Estate', value: 'R$ 118,904', share: 0.19 },
]
const BARS = [0.35, 0.5, 0.42, 0.68, 0.55, 0.8, 0.62, 0.9, 0.74, 1]
const LINE = 'M0 96 L30 88 L52 92 L80 74 L104 80 L132 62 L158 70 L188 48 L214 56 L244 36 L270 42 L300 26 L328 32 L356 18 L380 22 L410 10 L440 14'
const BENCH = 'M0 98 L440 40'

export default function ThemeMiniScreen({ theme }: { theme: ThemeDefinition['theme'] }) {
  const { palette, typography } = theme
  const font = typography.fontFamily
  const display = typography.h1.fontFamily ?? font
  const r = theme.radius.md
  const colors = palette.chart.colors
  const muted = palette.text.secondary

  return (
    <svg viewBox={`0 0 ${MINI_WIDTH} ${MINI_HEIGHT}`} width="100%" height="100%" aria-hidden="true" fontFamily={font}>
      <rect width={MINI_WIDTH} height={MINI_HEIGHT} fill={palette.background.default} />

      {/* Barra do topo */}
      <rect width={MINI_WIDTH} height={40} fill={palette.topbar.background} />
      <line x1={0} x2={MINI_WIDTH} y1={40} y2={40} stroke={palette.divider} />
      <text x={18} y={26} fontFamily={display} fontSize={15} fontWeight={600} fill={palette.topbar.text}>
        Folio
      </text>

      {/* Lateral */}
      <rect x={0} y={41} width={120} height={MINI_HEIGHT - 41} fill={navRailBackground(palette)} />
      <line x1={120} x2={120} y1={41} y2={MINI_HEIGHT} stroke={palette.divider} />
      {NAV.map((item, i) => {
        const y = 68 + i * 24
        const active = i === 0
        return (
          <g key={item}>
            {active && <rect x={8} y={y - 12} width={104} height={20} rx={Math.min(r, 6)} fill={palette.primary.main} opacity={0.14} />}
            <rect x={16} y={y - 6} width={8} height={8} rx={2} fill={active ? palette.primary.main : muted} opacity={active ? 1 : 0.5} />
            <text x={32} y={y + 1} fontSize={9} fill={active ? palette.primary.main : muted} fontWeight={active ? 600 : 400}>
              {item}
            </text>
          </g>
        )
      })}

      {/* Patrimônio */}
      <text x={144} y={70} fontSize={9} fill={muted}>
        Wealth
      </text>
      <text x={144} y={96} fontFamily={display} fontSize={24} fontWeight={600} fill={palette.text.primary}>
        R$ 638,797.56
      </text>
      <text x={144} y={112} fontSize={9} fill={palette.success.main}>
        CAGR +13.84%
      </text>

      {/* Rentabilidade */}
      <rect x={144} y={126} width={476} height={146} rx={r} fill={palette.background.paper} stroke={palette.divider} />
      <text x={158} y={146} fontSize={10} fontWeight={600} fill={palette.text.primary}>
        Returns
      </text>
      <g transform="translate(160 156)">
        <path d={`${LINE} L440 104 L0 104 Z`} fill={palette.primary.main} opacity={0.12} />
        <path d={BENCH} fill="none" stroke={palette.secondary.main} strokeWidth={1.25} strokeDasharray="4 3" />
        <path d={LINE} fill="none" stroke={palette.primary.main} strokeWidth={2} strokeLinejoin="round" />
        <circle cx={440} cy={14} r={3} fill={palette.primary.main} />
      </g>

      {/* Categorias */}
      <rect x={144} y={284} width={286} height={100} rx={r} fill={palette.background.paper} stroke={palette.divider} />
      {CATEGORIES.map((category, i) => {
        const y = 310 + i * 26
        const c = 2 * Math.PI * 7
        return (
          <g key={category.label}>
            <circle cx={166} cy={y - 3} r={7} fill="none" stroke={palette.divider} strokeWidth={2.5} />
            <circle
              cx={166}
              cy={y - 3}
              r={7}
              fill="none"
              stroke={colors[i]}
              strokeWidth={2.5}
              strokeDasharray={`${c * category.share} ${c}`}
              transform={`rotate(-90 166 ${y - 3})`}
            />
            <text x={182} y={y} fontSize={9} fontWeight={600} fill={palette.text.primary}>
              {category.label}
            </text>
            <text x={416} y={y} fontSize={9} textAnchor="end" fill={palette.text.primary}>
              {category.value}
            </text>
          </g>
        )
      })}

      {/* Proventos */}
      <rect x={442} y={284} width={178} height={100} rx={r} fill={palette.background.paper} stroke={palette.divider} />
      <text x={456} y={302} fontSize={9} fontWeight={600} fill={palette.text.primary}>
        Dividends
      </text>
      {BARS.map((h, i) => (
        <rect key={i} x={458 + i * 15} y={372 - h * 56} width={9} height={h * 56} rx={1.5} fill={colors[i % 2]} />
      ))}
    </svg>
  )
}
