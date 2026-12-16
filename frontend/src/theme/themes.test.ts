import { describe, expect, it } from 'vitest'
const CATEGORY_COLOR_COUNT = 20
import { contrastRatio, paletteContrastChecks } from './contrast'
import { THEME_PRESETS } from './presets'
import { fontStacks } from './tokens'
import {
  allThemes,
  buildMuiTheme,
  DEFAULT_THEME_ID,
  defaultShape,
  getPresetById,
  getThemeById,
  type ThemePaletteConfig,
} from './themes'

/* Um preset claro qualquer, para os casos que precisam de uma paleta clara. */
const LIGHT_ID = 'papel-light'

/* Os três primeiros casos são sobre a lista de temas; o último é sobre o
   caminho que leva a fonte de título até o MUI. Sem ele, trocar `h1`–`h6`
   por engano passaria despercebido: nenhum outro teste olha tipografia. */

describe('catálogo de temas', () => {
  it('não repete id', () => {
    const ids = allThemes.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  /* A categoria guarda a posição da cor (0 a 19), e a cor é a dessa posição
     no tema ativo: um tema com menos séries repetiria cores entre categorias,
     e uma cor repetida faria o seletor do formulário marcar a posição errada. */
  it('tem uma série distinta para cada cor de categoria', () => {
    for (const preset of THEME_PRESETS) {
      const colors = preset.palette.chart.colors
      expect(colors, preset.id).toHaveLength(CATEGORY_COLOR_COUNT)
      expect(colors.every((color) => /^#[0-9a-f]{6}$/i.test(color)), preset.id).toBe(true)
      expect(new Set(colors.map((color) => color.toUpperCase())).size, preset.id).toBe(CATEGORY_COLOR_COUNT)
    }
  })

  it('usa só as pilhas de fonte declaradas em fontStacks', () => {
    const stacks = Object.values(fontStacks) as string[]
    for (const t of allThemes) {
      expect(stacks).toContain(t.theme.typography.fontFamily)
      expect(stacks).toContain(t.theme.typography.h6.fontFamily)
    }
  })

  it('mantém o preview coerente com o modo do tema', () => {
    for (const t of allThemes) {
      expect(t.theme.palette.mode).toBe(t.mode)
    }
  })
})

describe('buildMuiTheme', () => {
  it('aplica tokens editados mantendo fontes e propriedades não sobrescritas', () => {
    const palette = getPresetById(LIGHT_ID)!.palette
    const baseline = buildMuiTheme(palette)
    const theme = buildMuiTheme(palette, {
      ...defaultShape,
      radius: { sm: 0, md: 12, lg: 24, pill: 100 },
      spacing: 6,
      typography: {
        body1: { fontSize: 18, fontWeight: 450, lineHeight: 1.8, letterSpacing: 0 },
        h5: { fontSize: 30, letterSpacing: -0.02 },
      },
    })
    expect(theme.typography.body1).toMatchObject({
      fontFamily: defaultShape.fontFamily,
      fontSize: '1.125rem', fontWeight: 450, lineHeight: 1.8, letterSpacing: '0em',
    })
    expect(theme.typography.h5).toMatchObject({
      fontFamily: defaultShape.headingFontFamily,
      fontSize: '1.875rem', fontWeight: 600, letterSpacing: '-0.02em',
    })
    expect(theme.typography.caption).toEqual(baseline.typography.caption)
    expect(theme.spacing(theme.space.md)).toBe('12px')
    expect(theme.radius).toEqual({ sm: 0, md: 12, lg: 24, pill: 100 })
  })

  /* Os três tokens de cor e a espessura são opcionais: um preset que não os
     escreve precisa continuar com a borda do divisor, 1 px e o título na cor
     do texto. Sem o caso do fallback, um preset antigo mudaria de cara sem
     ninguém tocar nele. */
  it('usa os tokens de borda, título e seleção, e cai no divisor e no texto sem eles', () => {
    const base = getPresetById('penumbra-dark')!
    const quiet = { ...base.shape, quiet: true }

    const fallback = buildMuiTheme(base.palette, quiet)
    const paperRoot = (t: typeof fallback) => (t.components?.MuiPaper?.styleOverrides?.root as { border: string })
    expect(paperRoot(fallback).border).toBe(`1px solid ${base.palette.divider}`)
    expect(fallback.palette.sectionTitle).toBe(base.palette.text.primary)

    const custom = buildMuiTheme(
      { ...base.palette, border: '#112233', sectionTitle: '#445566', selection: '#778899' },
      { ...quiet, borderWidth: 2 },
    )
    expect(paperRoot(custom).border).toBe('2px solid #112233')
    expect(custom.palette.sectionTitle).toBe('#445566')
    const baseline = custom.components?.MuiCssBaseline?.styleOverrides as Record<string, unknown>
    expect(baseline['::selection']).toEqual({ backgroundColor: '#778899' })
  })

  it('aplica headingFontFamily em h1–h6 e mantém o corpo em fontFamily', () => {
    const theme = buildMuiTheme(getPresetById(LIGHT_ID)!.palette, {
      ...defaultShape,
      fontFamily: fontStacks.figtree,
      headingFontFamily: fontStacks.sourceSerif,
    })

    expect(theme.typography.fontFamily).toBe(fontStacks.figtree)
    expect(theme.typography.body1.fontFamily).toBe(fontStacks.figtree)
    for (const variant of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const) {
      expect(theme.typography[variant].fontFamily).toBe(fontStacks.sourceSerif)
    }
  })
})

/* O app escolhe o tema de abertura por id, e um `DEFAULT_THEME_ID` apontando
   para nada não quebra build nem lint: a tela abre no tema errado, ou em
   nenhum. É o tipo de erro que só aparece rodando. */
describe('tema padrão e catálogo', () => {
  it('o padrão existe no catálogo', () => {
    expect(getThemeById(DEFAULT_THEME_ID), DEFAULT_THEME_ID).toBeDefined()
  })

  /* Não há modo claro e escuro: o seletor mostra tudo numa lista só. Se o
     catálogo perdesse todos os claros (ou os escuros), quem usa deixaria de ter
     a escolha, e nada reclamaria. */
  it('claros e escuros convivem no mesmo catálogo', () => {
    expect(new Set(allThemes.map((theme) => theme.mode))).toEqual(new Set(['light', 'dark']))
    expect(getThemeById(LIGHT_ID), LIGHT_ID).toBeDefined()
  })
})

/* Contraste de cada preset: texto e sinal sobre o card, e a aba ativa sobre a
   barra. As réguas são as de `paletteContrastChecks` marcadas como
   `enforced`. */
describe('contraste de cada preset', () => {
  /* Prova que a régua reprova de verdade: sem este caso, um erro no cálculo
     aprovaria todo tema e o teste viraria enfeite. */
  it('reprova cinza claro sobre papel branco', () => {
    expect(contrastRatio('#BBBBBB', '#FFFFFF')).toBeLessThan(3)
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 0)
  })

  it('reprova a paleta com a aba ativa da mesma cor da barra', () => {
    const preset = getPresetById(LIGHT_ID)!
    const muted = {
      ...preset.palette,
      topbar: { ...preset.palette.topbar, activeText: preset.palette.topbar.background, activeBg: preset.palette.topbar.background },
    }
    expect(failingChecks(muted)).toContain('Aba ativa sobre a barra: 1.00')
  })

  for (const preset of THEME_PRESETS) {
    it(preset.id, () => {
      expect(failingChecks(preset.palette)).toEqual([])
    })
  }
})

function failingChecks(palette: ThemePaletteConfig): string[] {
  return paletteContrastChecks(palette)
    .filter((check) => check.enforced && !(check.ratio != null && check.ratio >= check.min))
    .map((check) => `${check.label}: ${check.ratio?.toFixed(2) ?? 'não medido'}`)
}
