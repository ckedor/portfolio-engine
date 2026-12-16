import { Box, Typography } from '@mui/material'
import { type MouseEvent, type ReactNode } from 'react'
import { navRailBackground } from '@/theme/themes'
import type { AppMenuOption } from './AppMenu'
import { TOPBAR_HEIGHT } from './AppTopbar'
import { isPlainClick } from './plain-click'
import { useNavItemStyle } from './navItemStyle'
import { useAppTheme } from './useAppTheme'

/* Coluna de navegação: os destinos de dentro da seção corrente.
 *
 * É a única barra lateral do app — a da carteira, a do admin e a das
 * ferramentas de dev. Já foram duas: o admin tinha a sua, pintada sobre uma
 * cor `sidebar` própria do tema, com outra tipografia e outro realce, e cada
 * área parecia um produto diferente. Duas barras laterais são duas
 * aparências para manter em acordo, e elas não ficaram.
 *
 * Ela acompanha o conteúdo: separada por um fio, e o único peso de cor está
 * no item ativo. Numa tela cheia de gráfico, a navegação não deveria ser a
 * coisa mais escura à vista.
 *
 * Recolhida, ela sai da tela inteira — e não vira uma faixa de ícones. A
 * faixa devolvia pouco: para recuperar a largura ela precisava largar os
 * rótulos, e um destino sem rótulo é um ícone que se aprende de cor ou não se
 * usa. Quem quer a largura quer a largura toda. Quem guarda esse estado, e
 * quem oferece o botão de trazê-la de volta, é a moldura: o controle mora na
 * barra superior, fora da coluna, e por isso continua ali quando ela some.
 *
 * São duas caixas, e não uma, por causa do fio da direita: quem gruda ao
 * rolar é a lista, mas o fio precisa acompanhar a página inteira. Numa caixa
 * só ele terminava onde o último item termina, no meio da tela. */

export const NAV_RAIL_WIDTH = 232
/** Só os ícones: a seção de poucas telas que precisa da janela inteira. */
const COMPACT_WIDTH = 56

export interface AppNavRailItem {
  /** Identifica o item e é o que volta em `onSelect`. */
  id: string
  label: string
  /** Alguns grupos, como os ativos acessados recentemente, são listas de
   *  texto e não precisam reservar espaço para um ícone. */
  icon?: ReactNode
  active?: boolean
  /** Destino do item. Com ele o item é um link de verdade: o botão do meio e
   *  Ctrl+clique o abrem em outra aba. O clique simples continua indo para
   *  `onSelect`. */
  href?: string
  /** Um número curto à direita do rótulo — a variação do dia de um ativo da
   *  watchlist. Para a lista que é dado e não destino fixo, onde o número é
   *  o motivo de olhar a coluna. */
  trailing?: ReactNode
}

export interface AppNavRailGroup {
  title: string
  items: AppNavRailItem[]
}

/** Uma ação do rodapé: algo que se faz, e não um lugar aonde se vai. */
export interface AppNavAction {
  /** Identifica a ação e é o que volta em `onSelect`. */
  id: string
  label: string
  icon?: ReactNode
  /** Mostra um spinner no lugar do ícone e recusa cliques: a ação é longa e
   *  o rodapé fica à vista justamente para mostrar que ela está correndo. */
  loading?: boolean
  disabled?: boolean
  onSelect: () => void
}

/** O seletor no topo do rodapé: o que está aberto, e a lista para trocar. */
export interface AppNavSelector {
  /** Nome acessível do botão — o que se escolhe. */
  label: string
  /** O que está escolhido agora, escrito no botão. */
  value: string
  /** As opções do menu que o botão abre, mais as ações no fim dele. */
  options: AppMenuOption[]
  /** A ação sobre o que está escolhido, em ícone colado ao seletor: editar a
   *  carteira mora ao lado do nome dela, não no meio de "nova negociação". */
  action?: AppNavAction
}

/** O bloco "Carteira": no pé do drawer do celular e no menu da barra de espaço. */
export interface AppNavFooter {
  /** O assunto do bloco, no mesmo desenho do título de um grupo da lista. */
  title?: string
  selector?: AppNavSelector
  /** Uma linha de estado — de quando é o que a tela mostra. */
  note?: string
  /** A ação colada à nota: a que muda o que ela diz. Só o ícone aparece; o
   *  rótulo vira o nome acessível e a dica. */
  noteAction?: AppNavAction
  actions: AppNavAction[]
}

export interface AppNavRailProps {
  /** Rótulo acessível da coluna. */
  navLabel: string
  groups: AppNavRailGroup[]
  /** Recolhida, a coluna não é desenhada. Quem guarda o estado e quem oferece
   *  o controle é a moldura — na barra superior, fora da coluna, para que o
   *  botão continue existindo quando ela não está lá. */
  collapsed: boolean
  /** A moldura está sem a barra superior — uma tela cheia —, e a coluna
   *  ocupa a altura inteira da janela. */
  withoutTopbar?: boolean
  /** Só os ícones, sem os títulos dos grupos: o rótulo vira a dica do item.
   *  Para a seção de poucas telas que precisa da janela inteira. */
  compact?: boolean
  onSelect: (id: string) => void
}

export default function AppNavRail({
  navLabel,
  groups,
  collapsed,
  withoutTopbar = false,
  compact = false,
  onSelect,
}: AppNavRailProps) {
  const top = withoutTopbar ? 0 : TOPBAR_HEIGHT
  const theme = useAppTheme()

  const { groupTitleSx, itemSx } = useNavItemStyle({ onRail: true, compact })

  /* Recolhida é recolhida: nada desenhado e nada no DOM. Deixá-la com largura
     zero guardaria a navegação inteira atrás de um `overflow: hidden`, onde o
     leitor de tela continua achando. */
  if (collapsed) return null

  return (
    <Box
      component="nav"
      aria-label={navLabel}
      sx={{
        width: compact ? COMPACT_WIDTH : NAV_RAIL_WIDTH,
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        borderRight: '1px solid',
        borderColor: 'divider',
        /* Fundo próprio e acima do conteúdo, para nada da página passar por
           cima da navegação. */
        bgcolor: navRailBackground(theme.palette),
        position: 'relative',
        zIndex: 1,
      }}
    >
      <Box
        sx={{
          /* Gruda ao rolar em vez de travar a página em `100vh`: o app rola
             inteiro e a coluna precisa continuar visível sem mudar isso. Começa
             abaixo da barra superior, que também gruda — em `top: 0` os
             primeiros itens passariam por baixo dela.

             Tem altura, e não só um teto: é a altura cheia que empurra o
             rodapé para a borda de baixo da janela, mesmo com poucos itens. */
          position: 'sticky',
          top,
          height: `calc(100vh - ${top}px)`,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Só a lista rola; o rodapé, abaixo, fica onde está. */}
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            overflowX: 'hidden',
            pt: 2,
            pb: 2,
            px: compact ? 1 : 1.5,
            scrollbarWidth: 'thin',
          }}
        >
          {groups.map((group) => (
            <Box key={group.title} sx={{ mb: 1.5 }}>
              {!compact && (
                <Typography variant="caption" sx={groupTitleSx}>
                  {group.title}
                </Typography>
              )}

              {group.items.map((item) => (
                <Box
                  key={item.id}
                  component={item.href ? 'a' : 'button'}
                  {...(item.href ? { href: item.href } : { type: 'button' })}
                  aria-current={item.active ? 'page' : undefined}
                  aria-label={compact ? item.label : undefined}
                  title={compact ? item.label : undefined}
                  onClick={(event: MouseEvent<HTMLElement>) => {
                    if (item.href && !isPlainClick(event)) return
                    event.preventDefault()
                    onSelect(item.id)
                  }}
                  sx={itemSx(Boolean(item.active))}
                >
                  {item.icon != null && (
                    <Box
                      sx={{
                        display: 'flex',
                        flexShrink: 0,
                        color: 'inherit',
                        '& svg': { fontSize: 20 },
                      }}
                    >
                      {item.icon}
                    </Box>
                  )}

                  {!compact && (
                    <Box
                      component="span"
                      sx={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {item.label}
                    </Box>
                  )}

                  {item.trailing != null && (
                    <Box sx={{ display: 'flex', flexShrink: 0, ml: 'auto', pl: 1 }}>
                      {item.trailing}
                    </Box>
                  )}
                </Box>
              ))}
            </Box>
          ))}
        </Box>

      </Box>
    </Box>
  )
}
