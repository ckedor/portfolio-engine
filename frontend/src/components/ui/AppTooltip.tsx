import { Tooltip } from '@mui/material'
import type { ReactNode } from 'react'

/* Texto que aparece ao passar o mouse.
 *
 * Serve para o detalhe que não cabe na tela mas não pode sumir — o JSON de
 * parâmetros de uma tentativa de importação, truncado na célula e inteiro
 * aqui. `whiteSpace: pre-wrap` porque esse conteúdo costuma vir com quebra
 * de linha própria, e sem isso o tooltip a engoliria. */

export interface AppTooltipProps {
  /** Conteúdo do balão. */
  title: string
  children: ReactNode
  /** O balão está sobre um controle — um botão, uma opção de um grupo, um
   *  interruptor. Ali o cursor é o do controle: a mão diz que se clica, e
   *  trocá-la pela interrogação faria o botão parecer só um texto. */
  onControl?: boolean
}

export default function AppTooltip({ title, children, onControl = false }: AppTooltipProps) {
  return (
    <Tooltip title={title} slotProps={{ tooltip: { sx: { whiteSpace: 'pre-wrap' } } }}>
      {/* Num texto, o cursor é o que avisa que há explicação aqui: sem ele,
          só quem já parou o mouse por cima descobre. */}
      <span style={onControl ? undefined : { cursor: 'help' }}>{children}</span>
    </Tooltip>
  )
}
