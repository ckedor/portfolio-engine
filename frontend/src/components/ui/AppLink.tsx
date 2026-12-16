import { Link as MuiLink } from '@mui/material'
import type { MouseEvent } from 'react'
import { Link } from 'react-router-dom'

/* Texto que leva a outro lugar.
 *
 * `to` navega dentro do app; `href` sai dele. São coisas diferentes — uma
 * troca a tela sem recarregar, a outra abandona a sessão — e a prop diz
 * qual é sem que quem lê precise adivinhar. */

export interface AppLinkProps {
  children: string
  /** Rota interna. */
  to?: string
  /** Endereço externo. */
  href?: string
  /** Abre `href` numa aba nova, sem tirar a pessoa da tela em que está. */
  newTab?: boolean
  /** Sem destino: um link que abre algo ali mesmo — o menu com as fontes que
   *  não couberam na linha. Recebe o próprio link, para ancorar o que abrir. */
  onClick?: (anchor: HTMLElement) => void
}

export default function AppLink({ children, to, href, newTab, onClick }: AppLinkProps) {
  if (onClick) {
    return (
      <MuiLink
        component="button"
        type="button"
        variant="body2"
        underline="hover"
        color="primary"
        onClick={(event: MouseEvent<HTMLElement>) => onClick(event.currentTarget)}
      >
        {children}
      </MuiLink>
    )
  }

  if (to) {
    return (
      <MuiLink component={Link} to={to} variant="body2" underline="hover" color="primary">
        {children}
      </MuiLink>
    )
  }

  return (
    <MuiLink
      href={href}
      variant="body2"
      underline="hover"
      color="primary"
      {...(newTab && { target: '_blank', rel: 'noopener noreferrer' })}
    >
      {children}
    </MuiLink>
  )
}
