import { Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material'
import type { ReactNode } from 'react'
import AppButton, { type AppButtonProps } from './AppButton'
import { POPUP_BACKDROP_SX, POPUP_PAPER_SX, POPUP_TITLE_FONT } from './popupFrame'

/* Diálogo de confirmação para ação destrutiva.
 *
 * Oito telas montavam esse mesmo diálogo à mão, cada uma escolhendo os
 * rótulos e a ordem dos botões. Aqui a ordem — cancelar à esquerda,
 * confirmar à direita — é decisão única do design system. */

export interface AppConfirmDialogProps {
  open: boolean
  title: string
  /** Corpo da mensagem. */
  children: ReactNode
  /** Padrão: `Confirmar`. */
  confirmLabel?: string
  /** Padrão: `Cancelar`. */
  cancelLabel?: string
  /** `danger` para exclusões, `caution` para o que é caro mas reversível,
   *  `primary` para o resto. Padrão: `danger`. */
  tone?: AppButtonProps['tone']
  /** Bloqueia o confirmar enquanto a ação anterior ainda está no ar — sem
   *  isso um duplo clique dispara a mesma requisição duas vezes. */
  confirmDisabled?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export default function AppConfirmDialog({
  open,
  title,
  children,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  confirmDisabled = false,
  onConfirm,
  onCancel,
}: AppConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      slotProps={{ paper: { sx: POPUP_PAPER_SX }, backdrop: { sx: POPUP_BACKDROP_SX } }}
    >
      <DialogTitle sx={{ fontFamily: POPUP_TITLE_FONT, fontWeight: 600 }}>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{children}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <AppButton emphasis="ghost" onClick={onCancel}>
          {cancelLabel}
        </AppButton>
        <AppButton tone={tone} onClick={onConfirm} disabled={confirmDisabled}>
          {confirmLabel}
        </AppButton>
      </DialogActions>
    </Dialog>
  )
}
