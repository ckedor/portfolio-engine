import { fontStacks } from '@/theme/tokens'

/* A moldura de toda janela sobre a tela: o lançador (`AppQuickMenu`), o
 * formulário (`AppModal`), o aviso (`AppDialog`) e a confirmação
 * (`AppConfirmDialog`).
 *
 * É o desenho de um lançador de desktop tiling (o do Omarchy): caixa reta,
 * sem sombra, e o fundo só escurece — sem desfoque. A borda é a divisória do
 * tema, não o destaque: um contorno laranja em toda janela gritava. O título vai em letra mono, como a barra de uma janela; o corpo
 * fica na fonte do tema, que é onde se lê número. Cada janela tinha a sua
 * moldura — canto, sombra e fundo diferentes — e cada uma parecia de um app.
 * Não depende do raio do tema de propósito: é a identidade da janela, não da
 * forma do preset. */

export const POPUP_PAPER_SX = {
  borderRadius: 0,
  border: 1,
  borderColor: 'divider',
  boxShadow: 'none',
  bgcolor: 'background.paper',
  backgroundImage: 'none',
} as const

export const POPUP_BACKDROP_SX = { bgcolor: 'rgba(0, 0, 0, 0.35)' } as const

export const POPUP_TITLE_FONT = fontStacks.jetbrainsMono
