import type { SxProps, Theme } from '@mui/material'
import { radius } from '@/theme/tokens'
import { useAppTheme, withOpacity } from './useAppTheme'

/* O desenho dos botões da navegação: destino, ação e o seletor da carteira.
 *
 * Mora fora do `AppNavRail` porque o bloco da carteira também se desenha
 * fora dele — no menu da barra de espaço —, e os dois têm de ser o mesmo
 * desenho, não duas cópias que se afastam.
 *
 * `onRail` é a superfície: na coluna, nos temas claros, os textos vêm da barra
 * superior, que a coluna veste; sobre o papel de uma janela, vêm da página. */

const ITEM_HEIGHT = 38
/* Meia altura do item, para a marca do ativo ficar centrada nele. */
const MARKER_HEIGHT = 18

export function useNavItemStyle({
  onRail,
  compact = false,
}: {
  onRail: boolean
  compact?: boolean
}) {
  const theme = useAppTheme()

  /* Nos temas claros a coluna veste a cor da barra superior, e não a da
     página: as duas se encontram no canto, e uma faixa clara encostada numa
     barra escura lia-se como duas molduras concorrentes em vez de uma só. No
     escuro isso não acontece — barra e página já são vizinhas próximas — e a
     coluna continua acompanhando o conteúdo. Vestindo a barra, os textos vêm
     dela também: sobre esse fundo, `text.secondary` da página some. */
  const wearsTopbar = onRail && theme.palette.mode === 'light'
  const bar = theme.palette.topbar
  const idleText = wearsTopbar ? withOpacity(bar.text, 0.72) : theme.palette.text.secondary
  const strongText = wearsTopbar ? bar.activeText : theme.palette.text.primary
  const hoverBg = wearsTopbar ? withOpacity(bar.activeBg, 0.55) : theme.palette.action.hover
  /* O ativo não pode ser o `primary` da página: ele foi escolhido para
     contrastar com o papel claro e, sobre o fundo da barra, apaga. Vestindo a
     barra, o destaque também vem dela — fundo do item ativo e o texto mais
     claro que ela tem. */
  const activeText = wearsTopbar ? bar.activeText : theme.palette.primary.main
  const activeBg = wearsTopbar ? bar.activeBg : withOpacity(theme.palette.primary.main, 0.12)
  const activeHoverBg = wearsTopbar ? bar.activeBg : withOpacity(theme.palette.primary.main, 0.16)

  const groupTitleSx: SxProps<Theme> = {
    display: 'block',
    px: 1.5,
    pb: 0.5,
    color: idleText,
    fontWeight: 700,
    fontSize: '0.68rem',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    whiteSpace: 'nowrap',
  }

  /* O desenho de um botão da coluna, o mesmo para destino e ação: a diferença
     entre os dois é o que acontece no clique, não como parecem. O foco do
     teclado pinta como o ponteiro: no menu da barra de espaço as setas andam
     pelas linhas, e um anel grosso em volta da linha da vez brigava com a
     borda do seletor. */
  const itemSx = (active: boolean): SxProps<Theme> => ({
    position: 'relative',
    appearance: 'none',
    border: 0,
    width: '100%',
    minHeight: ITEM_HEIGHT,
    display: 'flex',
    alignItems: 'center',
    justifyContent: compact ? 'center' : 'flex-start',
    gap: 1.5,
    px: compact ? 0 : 1.5,
    borderRadius: `${radius.lg}px`,
    cursor: 'pointer',
    font: 'inherit',
    fontSize: '0.875rem',
    lineHeight: 1.3,
    textAlign: 'left',
    textDecoration: 'none',
    fontWeight: active ? 600 : 400,
    color: active ? activeText : idleText,
    bgcolor: active ? activeBg : 'transparent',
    transition: theme.transitions.create(['background-color', 'color'], {
      duration: theme.transitions.duration.shortest,
    }),
    '&:hover': {
      bgcolor: active ? activeHoverBg : hoverBg,
      color: active ? activeText : strongText,
    },
    '&:focus-visible': {
      outline: 'none',
      bgcolor: active ? activeHoverBg : hoverBg,
      color: active ? activeText : strongText,
    },
    /* A marca do ativo: um traço curto na borda esquerda. É o
             que dá a leitura à distância quando a faixa está
             recolhida e o fundo tingido some sob o ícone. */
    '&::before': active
      ? {
          content: '""',
          position: 'absolute',
          left: 0,
          top: `calc(50% - ${MARKER_HEIGHT / 2}px)`,
          height: MARKER_HEIGHT,
          width: '3px',
          borderRadius: `${radius.pill}px`,
          bgcolor: activeText,
        }
      : undefined,
  })

  return { idleText, activeText, groupTitleSx, itemSx }
}
