import { Box } from '@mui/material'
import type { ReactNode } from 'react'

/* Moldura de toda tela: barra superior, coluna de navegação, o conteúdo e,
 * quando a tela pede, um painel à direita.
 *
 * É a única moldura do app — a carteira e o admin abrem dentro dela. A página rola inteira, com a barra superior grudada no
 * topo; a coluna de navegação e o painel ficam parados por
 * `position: sticky`.
 *
 * A coluna encosta na borda esquerda da janela, e quem se centraliza é só o
 * conteúdo, no espaço que sobra. Foi o contrário por um tempo — coluna e
 * conteúdo dentro da mesma faixa central — e o resultado era uma barra
 * lateral flutuando com uma margem à esquerda, que não se lia como moldura
 * de nada. Sem a coluna (tela estreita), a faixa se centraliza na janela
 * inteira, que é o respiro que ela sempre teve.
 */

/** O conteúdo para de crescer aqui: numa tela ultralarga, uma tabela que vai
 *  de borda a borda obriga o olho a percorrer a linha inteira. */
const CONTENT_MAX_WIDTH = 1600

/** A faixa de uma tela que é um só formulário, como a contratação: esticada,
 *  o resumo fica longe do que ele resume. */
const NARROW_CONTENT_MAX_WIDTH = 1040

export interface AppPageShellProps {
  /** Ausente numa tela cheia, em que a página toma a janela inteira. */
  topbar?: ReactNode
  /** Coluna de navegação à esquerda do conteúdo. Ausente na tela estreita,
   *  onde a navegação vira o drawer da barra superior. */
  sidebar?: ReactNode
  /** Painel à direita, ao lado do conteúdo e não por cima dele: o conteúdo
   *  estreita. Quem o desenha decide a largura e gruda sob a barra. */
  aside?: ReactNode
  /** Padrão: `full`. */
  width?: 'full' | 'narrow'
  /** `compact` é para a tela de trabalho que precisa da janela inteira — o
   *  gráfico do Trading: respiro mínimo em volta e sem a largura máxima, que
   *  numa tela de leitura poupa o olho e num gráfico só tira velas. `bare` é
   *  a tela cheia dele: nenhum respiro. Padrão: `standard`. */
  density?: 'standard' | 'compact' | 'bare'
  children: ReactNode
}

export default function AppPageShell({
  topbar,
  sidebar,
  aside,
  width = 'full',
  density = 'standard',
  children,
}: AppPageShellProps) {
  const compact = density !== 'standard'
  const gutter = density === 'bare' ? 0 : 1
  return (
    <Box
      sx={(theme) => ({
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        bgcolor: 'background.default',
        color: 'text.primary',
        fontFamily: theme.typography.fontFamily,
      })}
    >
      {topbar}

      <Box sx={{ display: 'flex', flexGrow: 1 }}>
        {sidebar}

        {/* Respiro maior no topo que embaixo: o conteúdo colado na barra a
            fazia parecer parte da primeira linha da página em vez de
            moldura dela. */}
        <Box
          px={compact ? gutter : 4}
          pt={compact ? gutter : 3}
          pb={compact ? gutter : 2}
          sx={{
            flexGrow: 1,
            minWidth: 0,
            maxWidth: compact
              ? 'none'
              : width === 'narrow'
                ? NARROW_CONTENT_MAX_WIDTH
                : CONTENT_MAX_WIDTH,
            mx: 'auto',
          }}
        >
          {children}
        </Box>

        {aside}
      </Box>
    </Box>
  )
}
