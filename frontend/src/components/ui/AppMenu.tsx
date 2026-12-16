import { Box, Divider, Menu, MenuItem, Typography } from '@mui/material'
import type { ReactNode } from 'react'

/* Menu suspenso ancorado a um gatilho.
 *
 * `anchorEl` é um elemento do DOM, não um tipo do MUI, então a tela que usa
 * continua sem importar nada da biblioteca.
 *
 * Um item, um jeito de desenhar: ícone colado ao rótulo, com o mesmo
 * respiro em qualquer menu do app. Antes disso havia três recuos de ícone
 * diferentes em três menus da mesma barra — o tipo de divergência que só
 * aparece quando alguém abre os dois seguidos.
 *
 * Os itens chegam ao `Menu` numa lista plana, régua e item lado a lado, e
 * nunca dentro de um `Fragment`. O `MenuList` lê `disabled` e `selected` nos
 * próprios filhos para decidir quem recebe o foco ao abrir; com um
 * `Fragment` no meio ele só via o embrulho, e o foco caía no painel, nem no
 * item escolhido nem no primeiro que se pode clicar. Mesmo motivo do
 * comentário no `AppSelect`. */

const ICON_GAP = 1

export interface AppMenuOption {
  label: string
  onSelect?: () => void
  /** Ação indisponível agora: o item fica apagado, para ler-se como algo que
   *  existe mas não se pode usar. */
  disabled?: boolean
  /** Texto informativo, sem ação — o e-mail no topo do menu da conta. Não
   *  recebe foco nem clique, mas também não é apagado: `disabled` diz "não
   *  dá para usar", e aqui não há nada para usar, só para ler. */
  info?: boolean
  /** Ícone à esquerda do rótulo. */
  icon?: ReactNode
  /** Marca o item que corresponde ao estado atual. */
  selected?: boolean
  /** `accent` destaca a ação que cria ou edita algo. */
  tone?: 'default' | 'accent'
  /** Régua acima do item, separando grupos de ações. */
  separatorBefore?: boolean
  /** Uma linha menor sob o rótulo, dizendo para que serve a opção. */
  description?: string
}

export interface AppMenuProps {
  anchorEl: HTMLElement | null
  open: boolean
  onClose: () => void
  options: AppMenuOption[]
  /** Rótulo acessível e id do menu. */
  id: string
  /** Largura mínima do painel, quando os rótulos são curtos demais para
   *  sustentar a coluna sozinhos. */
  minWidth?: number
  /** Onde o painel abre em relação ao gatilho. `below` é o menu de barra —
   *  cai sob o botão, alinhado à direita. `beside` é o submenu de uma coluna
   *  de navegação: sai pelo lado, alinhado ao topo do item, para não cobrir
   *  os destinos logo abaixo dele. `above` sobe a partir do gatilho, para o
   *  que mora no pé da tela (o campo do chat). Padrão: `below`. */
  placement?: 'below' | 'beside' | 'above'
  /** Abre num ponto da tela, em px da janela, e não num gatilho — o menu de
   *  contexto que aparece onde o botão direito foi clicado num gráfico. Com
   *  ela, `anchorEl` e `placement` não valem. */
  anchorPosition?: { top: number; left: number }
}

export default function AppMenu({
  anchorEl,
  open,
  onClose,
  options,
  id,
  minWidth,
  placement = 'below',
  anchorPosition,
}: AppMenuProps) {
  const beside = placement === 'beside'
  const above = placement === 'above'

  return (
    <Menu
      id={id}
      anchorEl={anchorEl}
      anchorReference={anchorPosition ? 'anchorPosition' : 'anchorEl'}
      anchorPosition={anchorPosition}
      anchorOrigin={
        beside || above
          ? { vertical: 'top', horizontal: 'right' }
          : { vertical: 'bottom', horizontal: 'right' }
      }
      keepMounted
      /* Num ponto da tela o menu abre como um menu de contexto: o canto de
         cima à esquerda no ponto do clique, e não pendurado à esquerda dele
         como o menu de barra. */
      transformOrigin={
        above
          ? { vertical: 'bottom', horizontal: 'right' }
          : beside || anchorPosition
            ? { vertical: 'top', horizontal: 'left' }
            : { vertical: 'top', horizontal: 'right' }
      }
      open={open}
      onClose={onClose}
      slotProps={minWidth ? { paper: { sx: { minWidth } } } : undefined}
    >
      {options.flatMap((option) => {
        const color = option.tone === 'accent' ? 'primary.main' : undefined
        const item = (
          <MenuItem
            key={option.label}
            disabled={option.disabled || option.info}
            selected={option.selected}
            onClick={option.onSelect}
            sx={{
              gap: option.icon ? ICON_GAP : 0,
              color,
              ...(option.info ? { '&.Mui-disabled': { opacity: 1 } } : null),
            }}
          >
            {option.icon && <Box sx={{ display: 'flex' }}>{option.icon}</Box>}
            {option.disabled || option.info ? (
              <Typography variant="body2">{option.label}</Typography>
            ) : option.description ? (
              <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                {option.label}
                <Typography variant="caption" color="text.secondary">
                  {option.description}
                </Typography>
              </Box>
            ) : (
              option.label
            )}
          </MenuItem>
        )

        return option.separatorBefore
          ? [<Divider key={`${option.label}-separador`} />, item]
          : [item]
      })}
    </Menu>
  )
}
