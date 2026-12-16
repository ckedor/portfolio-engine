import { CircularProgress, IconButton, Tooltip } from '@mui/material'
import type { MouseEvent, ReactNode } from 'react'
import { INTENT_COLOR, type Intent } from './intent'

/* Botão de ícone.
 *
 * `label` é obrigatório e não é decorativo: vira o `aria-label` e, quando
 * `tooltip` está ligado, o texto que aparece ao passar o mouse. Um botão que
 * é só um ícone não diz nada a quem usa leitor de tela, e deixar isso
 * opcional é garantir que metade das telas esqueça. */

/* `inherit` pega a cor do texto em volta — o ícone numa barra que já tem a
 * própria cor. */
type Tone = 'default' | 'inherit' | Extract<Intent, 'primary' | 'danger'>

const SIZE = { sm: 'small', md: 'medium', lg: 'large' } as const
const SPINNER_SIZE = { sm: 16, md: 20, lg: 24 } as const

export interface AppIconButtonProps {
  /** Ícone a renderizar. */
  children: ReactNode
  /** Descrição da ação, para leitor de tela e tooltip. */
  label: string
  /** Recebe o evento porque menus precisam ancorar no elemento clicado. */
  onClick?: (event: MouseEvent<HTMLElement>) => void
  /** Padrão: `default`. */
  tone?: Tone
  /** `sm`/`md`/`lg` mapeiam os três tamanhos que as telas já usam. */
  size?: 'sm' | 'md' | 'lg'
  disabled?: boolean
  /** A ação está correndo: um spinner no lugar do ícone, e o clique recusado.
   *  Não passa por `disabled`, que pintaria o spinner com a cor de
   *  desabilitado e, num fundo escuro, o apagaria. */
  loading?: boolean
  /** Mostra `label` como tooltip no hover. */
  tooltip?: boolean
  /** Compensa o padding do ícone nas bordas: `start` quando ele abre uma
   *  barra, `end` quando fica colado na moldura de um campo. */
  edge?: 'start' | 'end' | false
  /** Desenha a moldura, para o botão se ler como botão ao lado de outros.
   *  Sem ela, um ícone solto na mesma linha de dois botões parece
   *  decoração. */
  bordered?: boolean
  /** Apagado até o cursor chegar: a ação rara ao lado do que importa. */
  quiet?: boolean
}

export default function AppIconButton({
  children,
  label,
  onClick,
  tone = 'default',
  size = 'md',
  disabled,
  loading = false,
  tooltip = false,
  edge = false,
  bordered = false,
  quiet = false,
}: AppIconButtonProps) {
  const sx = {
    ...(bordered ? { border: '1px solid', borderColor: 'divider', borderRadius: 1 } : null),
    ...(quiet ? { opacity: 0.5, '&:hover, &:focus-visible': { opacity: 1 } } : null),
  }

  const button = (
    <IconButton
      aria-label={label}
      onClick={loading ? undefined : onClick}
      aria-busy={loading || undefined}
      color={tone === 'default' ? undefined : tone === 'inherit' ? 'inherit' : INTENT_COLOR[tone]}
      size={SIZE[size]}
      disabled={disabled}
      edge={edge}
      sx={sx}
    >
      {loading ? <CircularProgress size={SPINNER_SIZE[size]} color="inherit" /> : children}
    </IconButton>
  )

  return tooltip ? <Tooltip title={label}>{button}</Tooltip> : button
}
