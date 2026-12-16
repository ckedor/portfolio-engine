import { Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material'
import type { ReactNode } from 'react'
import AppButton from './AppButton'
import { POPUP_BACKDROP_SX, POPUP_PAPER_SX, POPUP_TITLE_FONT } from './popupFrame'

/* Diálogo que avisa, e não pergunta: um título, o conteúdo e um botão só
 * para fechar. Para uma escolha destrutiva, `AppConfirmDialog`. */

export interface AppDialogProps {
  open: boolean
  title: string
  children: ReactNode
  /** Padrão: `Fechar`. */
  closeLabel?: string
  /** Padrão: `xs`. Mais largo para o diálogo que mostra uma grade de cards. */
  width?: 'xs' | 'md'
  /** À direita do botão de fechar, que com ela fica discreto. */
  actions?: ReactNode
  onClose: () => void
}

export default function AppDialog({
  open,
  title,
  children,
  closeLabel = 'Close',
  width = 'xs',
  actions,
  onClose,
}: AppDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth={width}
      slotProps={{ paper: { sx: POPUP_PAPER_SX }, backdrop: { sx: POPUP_BACKDROP_SX } }}
    >
      <DialogTitle sx={{ fontFamily: POPUP_TITLE_FONT, fontWeight: 600 }}>{title}</DialogTitle>
      <DialogContent>{children}</DialogContent>
      <DialogActions>
        {/* With an action of its own, closing is the quiet way out. */}
        <AppButton emphasis={actions ? 'ghost' : 'solid'} onClick={onClose}>
          {closeLabel}
        </AppButton>
        {actions}
      </DialogActions>
    </Dialog>
  )
}
