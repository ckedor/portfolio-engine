import CloseIcon from '@mui/icons-material/Close'
import { Box, Fade, IconButton, Modal } from '@mui/material'
import { alpha } from '@mui/material/styles'
import type { ReactNode } from 'react'
import { useAppTheme } from './useAppTheme'

/* Uma escolha por cima da página, sem janela: o fundo desfoca e escurece no
 * tom do tema, e o conteúdo fica solto no meio. A página continua visível
 * atrás — é ela que mostra o que a escolha muda. Fecha no Esc, no X do canto
 * ou num clique fora do conteúdo. */

export interface AppSpotlightProps {
  open: boolean
  /** O nome da escolha, para leitor de tela ("Tema"). */
  label: string
  closeLabel: string
  onClose: () => void
  children: ReactNode
}

export default function AppSpotlight({ open, label, closeLabel, onClose, children }: AppSpotlightProps) {
  const { palette } = useAppTheme()
  return (
    <Modal
      open={open}
      onClose={onClose}
      closeAfterTransition
      aria-label={label}
      slotProps={{
        backdrop: {
          sx: { bgcolor: alpha(palette.background.default, 0.5), backdropFilter: 'blur(6px)' },
          transitionDuration: 200,
        },
      }}
    >
      <Fade in={open} timeout={200}>
        <Box
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose()
          }}
          sx={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', px: { xs: 2, md: 6 }, outline: 'none' }}
        >
          <IconButton
            aria-label={closeLabel}
            onClick={onClose}
            sx={{ position: 'absolute', top: 16, right: 16, color: 'text.secondary', '&:hover': { color: 'text.primary' } }}
          >
            <CloseIcon />
          </IconButton>
          {children}
        </Box>
      </Fade>
    </Modal>
  )
}
