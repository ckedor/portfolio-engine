import CheckIcon from '@mui/icons-material/Check'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import { Box, Typography } from '@mui/material'
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import AppButton from './AppButton'
import AppIconButton from './AppIconButton'
import { useAppTheme } from './useAppTheme'

/* Carrossel em cilindro: os itens ficam num anel em 3D, de frente para fora, e
 * o da frente é o item em foco. Ele ocupa todo o espaço que o contêiner der. O
 * anel só gira quando a pessoa manda — setas, ← →, arrastar, ou um clique num
 * item — e nunca sozinho.
 *
 * Girar e escolher são coisas separadas. Girar só gira; escolher é o botão,
 * Enter ou o clique no item, e é o único que chama `onChoose`. Quem escolhe
 * algo caro — um tema repinta a tela inteira — não paga isso a cada seta.
 *
 * O anel gira inteiro (`rotateY` no contêiner), e cada item fica num ângulo
 * fixo. O cursor é um inteiro que cresce sem fim, e a transição de CSS vai de
 * um ângulo ao outro pelo caminho curto: não há salto quando o último vira o
 * primeiro. As costas dos itens ficam escondidas, então só a metade da frente
 * do anel aparece.
 *
 * Enter ou duplo clique no item que já está em uso chamam `onDismiss`: quem
 * abriu o carrossel por cima da tela fecha sem procurar o X.
 *
 * O preview é desenhado num tamanho fixo (`previewWidth` × `previewHeight`) e
 * escalado por `transform`, como no `AppSliceCarousel`. */

const mod = (value: number, size: number) => ((value % size) + size) % size
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

const VISUALLY_HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
  border: 0,
} as const

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
const SWIPE_PX = 40
/* Folga entre itens vizinhos, como fração da largura do item. */
const SPACING = 1.12

export interface AppCircularCarouselItem {
  id: string
  label: string
  /** O desenho do item, no tamanho `previewWidth` × `previewHeight`. */
  preview: ReactNode
}

export interface AppCircularCarouselProps {
  items: readonly AppCircularCarouselItem[]
  /** O item em uso: abre na frente e leva a marca. */
  chosenId: string
  onChoose: (id: string) => void
  /** Descrição do carrossel, para leitor de tela. */
  label: string
  /** Rótulo do botão que escolhe o item da frente. */
  chooseLabel: string
  /** Texto que marca o item em uso. */
  chosenLabel: string
  /** Tamanho em que o `preview` é desenhado. Padrão: 320 × 200. */
  previewWidth?: number
  previewHeight?: number
  /** Enter ou duplo clique no item em uso: nada a escolher, quem usa fecha. */
  onDismiss?: () => void
}

export default function AppCircularCarousel({
  items,
  chosenId,
  onChoose,
  label,
  chooseLabel,
  chosenLabel,
  previewWidth = 320,
  previewHeight = 200,
  onDismiss,
}: AppCircularCarouselProps) {
  const theme = useAppTheme()
  const count = items.length
  const [cursor, setCursor] = useState(() =>
    Math.max(
      0,
      items.findIndex((item) => item.id === chosenId)
    )
  )
  const [size, setSize] = useState({ width: 0, height: 0 })
  const hostRef = useRef<HTMLDivElement>(null)
  const swipeStart = useRef<number | null>(null)
  /* Um arrasto termina num `click` no item sob o dedo; esse não deve escolher. */
  const dragged = useRef(false)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    const rect = host.getBoundingClientRect()
    setSize({ width: rect.width, height: rect.height })
    const observer = new ResizeObserver(([entry]) =>
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height })
    )
    observer.observe(host)
    /* Em foco desde o começo, para ← → e Enter valerem sem clicar antes. */
    host.focus({ preventScroll: true })
    return () => observer.disconnect()
  }, [])

  const front = mod(cursor, count)
  const active = items[front]
  const isChosen = active.id === chosenId

  const go = (delta: number) => setCursor((current) => current + delta)
  /* O caminho mais curto até um item. */
  const goTo = (index: number) => {
    const forward = mod(index - front, count)
    go(forward > count / 2 ? forward - count : forward)
  }

  const { width, height } = size
  const compact = width < 560
  /* O cartão ocupa o que o palco dá: o menor entre a largura e a altura. */
  const aspect = previewWidth / previewHeight
  const cardWidth = clamp(
    Math.round(Math.min(width * (compact ? 0.78 : 0.68), (height - 24) * aspect)),
    160,
    1100
  )
  const scale = cardWidth / previewWidth
  const cardHeight = Math.round(previewHeight * scale)
  const step = 360 / count
  /* O raio em que `count` itens lado a lado, com folga, fecham o anel. */
  const radius = count > 1 ? Math.round((cardWidth * SPACING) / 2 / Math.tan(Math.PI / count)) : 0

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowLeft') go(-1)
    else if (event.key === 'ArrowRight') go(1)
    else if (event.key === 'Enter') {
      if (isChosen) onDismiss?.()
      else onChoose(active.id)
    } else return
    event.preventDefault()
  }

  const onPointerUp = (event: PointerEvent) => {
    if (swipeStart.current === null) return
    const delta = event.clientX - swipeStart.current
    swipeStart.current = null
    if (Math.abs(delta) >= SWIPE_PX) {
      dragged.current = true
      go(delta < 0 ? 1 : -1)
    }
  }

  const choose = (index: number) => {
    if (dragged.current) {
      dragged.current = false
      return
    }
    goTo(index)
    if (items[index].id !== chosenId) onChoose(items[index].id)
  }

  const previousButton = (
    <AppIconButton label="Previous" tooltip onClick={() => go(-1)}>
      <ChevronLeftIcon />
    </AppIconButton>
  )
  const nextButton = (
    <AppIconButton label="Next" tooltip onClick={() => go(1)}>
      <ChevronRightIcon />
    </AppIconButton>
  )

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 2,
        width: '100%',
        height: `calc(100vh - 280px)`,
        minHeight: 380,
      }}
    >
      <Box
        ref={hostRef}
        role="group"
        aria-roledescription="carousel"
        aria-label={label}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          swipeStart.current = event.clientX
          dragged.current = false
        }}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          swipeStart.current = null
        }}
        sx={{
          position: 'relative',
          flex: 1,
          minHeight: 0,
          width: '100%',
          touchAction: 'pan-y',
          userSelect: 'none',
          outline: 'none',
        }}
      >
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            perspective: `${Math.round(cardWidth * 3)}px`,
            overflow: 'hidden',
          }}
        >
          <Box
            sx={{
              position: 'relative',
              width: cardWidth,
              height: cardHeight,
              mx: 'auto',
              transformStyle: 'preserve-3d',
              /* O anel recua `radius`, para o item da frente ficar no plano da
               * tela: nítido e do tamanho de `cardWidth`. */
              transform: `translateZ(${-radius}px) rotateY(${-cursor * step}deg)`,
              transition: `transform 0.7s ${EASE}`,
              '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
            }}
          >
            {items.map((item, index) => {
              const selected = index === front
              return (
                <Box
                  key={item.id}
                  aria-hidden={selected ? undefined : true}
                  onClick={() => choose(index)}
                  onDoubleClick={() => {
                    if (items[index].id === chosenId) onDismiss?.()
                  }}
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    boxSizing: 'border-box',
                    transform: `rotateY(${index * step}deg) translateZ(${radius}px)`,
                    backfaceVisibility: 'hidden',
                    cursor: 'pointer',
                    overflow: 'hidden',
                    borderRadius: `${theme.radius.md}px`,
                    border: selected ? `3px solid ${theme.palette.primary.main}` : 'none',
                    bgcolor: theme.palette.background.paper,
                    opacity: selected ? 1 : 0.5,
                    transition: `opacity 0.7s ${EASE}, border-color 0.3s ${EASE}`,
                    '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
                  }}
                >
                  <Box
                    inert
                    sx={{
                      position: 'absolute',
                      left: '50%',
                      top: '50%',
                      width: previewWidth,
                      height: previewHeight,
                      transform: `translate(-50%, -50%) scale(${scale})`,
                    }}
                  >
                    {item.preview}
                  </Box>
                </Box>
              )
            })}
          </Box>
        </Box>
      </Box>

      <Box aria-live="polite" sx={VISUALLY_HIDDEN}>
        {active.label}
      </Box>

      {/* O nome, entre as setas, numa faixa de largura fixa: as setas não
          saltam quando o nome muda de tamanho. Embaixo, numa linha de altura
          fixa, a marca de em uso ou a ação discreta de escolher. */}
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {count > 1 && previousButton}
          <Typography variant="h5" component="h3" sx={{ minWidth: 240, textAlign: 'center' }}>
            {active.label}
          </Typography>
          {count > 1 && nextButton}
        </Box>
        <Box sx={{ height: 32, display: 'flex', alignItems: 'center' }}>
          {isChosen ? (
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.5,
                color: 'text.secondary',
              }}
            >
              <CheckIcon sx={{ fontSize: 16 }} />
              <Typography variant="body2">{chosenLabel}</Typography>
            </Box>
          ) : (
            <AppButton emphasis="ghost" size="sm" onClick={() => onChoose(active.id)}>
              {chooseLabel}
            </AppButton>
          )}
        </Box>
      </Box>
    </Box>
  )
}
