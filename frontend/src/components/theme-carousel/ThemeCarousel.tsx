import { AppCircularCarousel, AppSpotlight, type AppCircularCarouselItem } from '@/components/ui'
import { allThemes } from '@/theme/themes'
import ThemeMiniScreen, { MINI_HEIGHT, MINI_WIDTH } from './ThemeMiniScreen'

/* A escolha de tema: o carrossel de miniaturas solto sobre a tela desfocada,
 * sem janela, aberto pelo Estilo do menu da conta. Quem guarda a escolha é o
 * servidor; na conta de demonstração, o navegador.
 *
 * Só escolha: os temas são os presets de `src/theme/presets.ts`. Criar um tema
 * é editar esse arquivo.
 *
 * Girar não repinta a tela atrás: repintar o app inteiro com outro tema leva
 * meio segundo, e a cada seta o giro engasgava. A miniatura já mostra o tema
 * (`ThemeMiniScreen`, um SVG só por tema). Escolher — botão, Enter ou clique
 * num tema — guarda e fecha; Enter ou duplo clique no tema em uso só fecha. */

const ITEMS: AppCircularCarouselItem[] = allThemes.map((def) => ({
  id: def.id,
  label: def.name,
  preview: <ThemeMiniScreen theme={def.theme} />,
}))

export interface ThemeCarouselProps {
  open: boolean
  onClose: () => void
  chosenId: string
  /** O tema escolhido, já com a escolha fechada. */
  onChoose: (themeId: string) => void
}

export default function ThemeCarousel({ open, onClose, chosenId, onChoose }: ThemeCarouselProps) {
  return (
    <AppSpotlight open={open} label="Themes" closeLabel="Close" onClose={onClose}>
      <AppCircularCarousel
        label="Themes"
        items={ITEMS}
        chosenId={chosenId}
        onChoose={(id) => {
          onClose()
          // A tela repinta depois de a cortina começar a sair, não antes.
          requestAnimationFrame(() => setTimeout(() => onChoose(id)))
        }}
        onDismiss={onClose}
        chooseLabel="Use this theme"
        chosenLabel="In use"
        previewWidth={MINI_WIDTH}
        previewHeight={MINI_HEIGHT}
      />
    </AppSpotlight>
  )
}
