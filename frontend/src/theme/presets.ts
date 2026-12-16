import { fontStacks } from './tokens'
import type { ThemePaletteConfig, ThemeShapeConfig } from './themes'

/* ──────────────────────────────────────────────
   Presets — todo tema do app, escrito por extenso
   ──────────────────────────────────────────────

   Um preset é paleta mais forma: as cores, as duas fontes, a escala de raio
   e se as superfícies são quietas (borda em vez de sombra). Todos estão
   aqui. Criar ou ajustar um tema é editar este arquivo, e o commit é o que
   publica.

   `themes.test.ts` e `topbar-contrast.test.ts` rodam sobre esta lista
   inteira: texto e sinal legíveis sobre o card, e a aba da barra legível
   sobre a barra.

   Duas regras que os testes não pegam e que valem para todo preset:

   - `secondary` é a linha do benchmark no gráfico de rentabilidade, ao lado
     da linha da carteira em `primary`. As duas precisam ser matizes
     distintos.
   - As cores de série (`chart.colors`) não repetem `primary` nem
     `secondary`: o gráfico de rentabilidade usa essas duas fixas, e o resto
     das séries vem daqui por índice. São vinte por tema. */

export interface ThemePreset {
  /** Fica no localStorage de quem escolheu o tema: mudar um id troca, em
   *  silêncio, o tema dessa pessoa pelo padrão. */
  id: string
  name: string
  description: string
  palette: ThemePaletteConfig
  shape: ThemeShapeConfig
}

/* ══════════════════════════════════════════════
   Pinguim Coral (Tinta) — preto e marfim, no escuro
   ══════════════════════════════════════════════

   O preto e o marfim são o palco, e o coral é quem entra nele. O claro saiu
   da lista; sobrou o escuro, e o `tintaShape` é só dele.

   A primeira versão tinha uma terracota escura (#AC573C) de acento, e a tela
   lia como preto e branco mesmo assim: escura daquele jeito, sobre marfim,
   ela chega ao olho como mais uma tinta. E o lugar onde o olho mais bate — a
   aba selecionada da barra — não usava o acento nenhum, porque `activeText`
   repetia a tinta do resto da barra. Cor de destaque que não aparece onde se
   olha não é destaque, é uma entrada na paleta.

   Agora o coral é o mesmo em toda parte: preenche o botão, desenha a linha
   da Carteira nos gráficos e acende a aba ativa.

   O sinal é verde e vermelho de verdade, em par: um verde com croma e um
   vermelho apagado ao lado dele leem como duas linguagens na mesma tabela.
   As séries são próprias porque, com um acento quente, uma série de terras
   vizinhas vira quase a mesma cor da linha da Carteira. */
const tintaShape: ThemeShapeConfig = {
  radius: { sm: 2, md: 3, lg: 3, pill: 9999 },
  fontFamily: fontStacks.figtree,
  headingFontFamily: fontStacks.sourceSerif,
  quiet: true,
}

const tintaDark: ThemePreset = {
  id: 'earth-tinta-dark',
  name: 'Coral Penguin',
  description: 'Preto e marfim com um coral quente de destaque e títulos em serifa.',
  palette: {
    mode: 'dark',
    background: { default: '#10100F', paper: '#191918' },
    text: { primary: '#EAE7DF', secondary: '#ABA79F' },
    primary: '#E08659',
    secondary: '#BA9276',
    error: '#E8736A',
    warning: '#C6AB75',
    success: '#57C88E',
    info: '#ABA79F',
    golden: '#C6AB75',
    dark: '#171614',
    topbar: { background: '#10100F', text: '#BCB6AB', activeText: '#E8956B', activeBg: '#2D2A25' },
    divider: '#33322E',
    chart: {
      grid: '#33322E',
      label: '#ABA79F',
      colors: ['#CFC3B9', '#C46E6E', '#D2A679', '#CD7651', '#DFCA81', '#BDB18A', '#8698B8', '#99BCF5', '#8EB086', '#9C6F97', '#8CC1D2', '#9A4F53', '#7C8E5C', '#AB9BCB', '#72ABA7', '#D69FB3', '#5A7EA3', '#906B52', '#A3C8B3', '#A7948D'],
    },
  },
  shape: tintaShape,
}

/* ══════════════════════════════════════════════
   Corvo de Ouro (Principal escuro) — o padrão escuro, o mesmo da página pública
   ══════════════════════════════════════════════

   Chamava-se Noturno; o id ficou (`noturno-dark`), porque é o que está
   guardado como escolha de quem já o usa.

   É o escuro principal do app. Ardósia azulada quase preta, card
   um degrau acima, títulos em serifa como o Tinta.

   O dourado é o acento: a aba ativa, o item da coluna, o botão e a linha da
   Carteira. O azul-claro é o `secondary` — o benchmark ao lado da Carteira
   no gráfico de rentabilidade sai em azul contra ouro, dois matizes que não
   se confundem.
   A primeira versão tinha o azul de acento e o ouro só no benchmark, e o
   dourado da página pública sumia dentro do app. */
const noturno: ThemePreset = {
  id: 'noturno-dark',
  name: 'Golden Raven',
  description: 'Ardósia azulada quase preta, títulos em serifa e o dourado de detalhe.',
  palette: {
    mode: 'dark',
    background: { default: '#0C1016', paper: '#131A23' },
    text: { primary: '#E7ECF3', secondary: '#93A0B3' },
    primary: '#E3C47E',
    secondary: '#9DBBDF',
    error: '#EF7B7B',
    warning: '#E7B65E',
    success: '#7FCB98',
    info: '#8FB3E0',
    golden: '#E3C47E',
    dark: '#080B0F',
    topbar: { background: '#0C1016', text: '#B6C0CE', activeText: '#E3C47E', activeBg: '#1D2632' },
    divider: '#1E2733',
    chart: {
      grid: 'rgba(231,236,243,0.06)',
      label: '#8592A5',
      colors: ['#AC745C', '#254141', '#888D90', '#D9CFD0', '#8F5942', '#8DA4A4', '#5B696A', '#B9977B', '#365D5D', '#E59878', '#66503F', '#9CB7B7', '#833F20', '#B9B291', '#668080', '#CDA392', '#817B5C', '#CE8363', '#897D7E', '#A19596'],
    },
  },
  shape: {
    radius: { sm: 2, md: 4, lg: 6, pill: 9999 },
    fontFamily: fontStacks.figtree,
    headingFontFamily: fontStacks.sourceSerif,
    quiet: true,
  },
}

/* ══════════════════════════════════════════════
   Polvo do Fundo (Petróleo) — o escuro que não é preto
   ══════════════════════════════════════════════

   O Tinta escuro é um quase-preto. Este é um azul-petróleo profundo, na linha
   de painéis de dado de mercado: fundo que se lê como cor e não como apagão,
   e texto quase branco em vez do branco puro, que ofusca sobre fundo escuro.

   O acento é o coral do antigo Tinta claro. Na tinta exata (#BB5630) ele dá 2,5:1
   sobre o card — ilegível em aba e link —, então entra clareado no mesmo
   matiz (#EA9670, 4,6:1), como o próprio Tinta escuro faz; na barra, a aba
   ativa usa o pêssego que o antigo Tinta claro usava ali (#EDA37C). A tipografia
   também é a do Tinta: trocar entre o claro e o escuro troca a luz, não a
   voz da tela.

   Azul-petróleo, e não verde-petróleo: a primeira versão (#16323D) puxava
   para o verde. Mesma claridade no fundo; o card sobe um degrau para se
   destacar dele (1,28:1). */
const petroleo: ThemePreset = {
  id: 'petroleo',
  name: 'Deep Octopus',
  description: 'Azul-petróleo profundo, texto marfim e coral de destaque.',
  palette: {
    mode: 'dark',
    background: { default: '#182F42', paper: '#24405A' },
    text: { primary: '#E3EAEE', secondary: '#A6B7C4' },
    primary: '#EA9670',
    secondary: '#7CC0D1',
    error: '#F59488',
    warning: '#E2B25C',
    success: '#66CE9B',
    info: '#7CC0D1',
    golden: '#D2A85F',
    dark: '#10253A',
    topbar: { background: '#10253A', text: '#C3D1DC', activeText: '#EDA37C', activeBg: '#223F58' },
    divider: 'rgba(227,234,238,0.12)',
    chart: {
      grid: 'rgba(227,234,238,0.08)',
      label: '#C3D1DC',
      colors: ['#CFC3B9', '#C46E6E', '#D2A679', '#CD7651', '#DFCA81', '#BDB18A', '#8698B8', '#99BCF5', '#8EB086', '#9C6F97', '#8CC1D2', '#9A4F53', '#7C8E5C', '#AB9BCB', '#72ABA7', '#D69FB3', '#5A7EA3', '#906B52', '#A3C8B3', '#A7948D'],
    },
  },
  shape: {
    radius: { sm: 2, md: 0, lg: 0, pill: 9999 },
    fontFamily: fontStacks.figtree,
    headingFontFamily: fontStacks.sourceSerif,
    quiet: true,
  },
}

/* ══════════════════════════════════════════════
   Yeti Azulado (Penumbra) — o Nord, com o azul do Omarchy
   ══════════════════════════════════════════════

   A paleta Nord (a do site do Omarchy): azul-acinzentado frio e texto
   cinza-gelo (#D8DEE9). Página #2F343F e card #353B48, valores medidos no
   site; a barra do topo fica um degrau abaixo da página (#262A33).

   O acento é o azul do título do site com um pouco mais de croma (#84AEE6):
   na tinta exata (#8DAFD6) ele apagava sobre o card, e com croma demais
   (#78B0FA) passava do ponto. A aba ativa da barra vai um tom acima
   (#A5C4EE). Verde e vermelho de sinal vivos (#8CE39A, #FF8C8C).

   Acento azul sobre fundo azul pede o resto longe do azul: o apoio
   (`secondary`) é o branco-gelo (#EEF2F8), que desenha o benchmark no
   gráfico de rentabilidade e a barra do ano atual em Proventos: azul e
   branco, como no gráfico do site. O `warning` (#F2A27E) fica só como
   sinal de atenção.

   Corpo em JetBrains Mono e títulos em Figtree, como no site: a mono alinha
   toda coluna de número, e o título em sans quebra a monotonia dela. */
const penumbra: ThemePreset = {
  id: 'penumbra-dark',
  name: 'Blue Yeti',
  description: 'Nord: azul-acinzentado escuro, corpo em mono e azul-claro de destaque.',
  palette: {
    mode: 'dark',
    background: { default: '#2F343F', paper: '#353B48' },
    text: { primary: '#D8DEE9', secondary: '#A0AABC' },
    primary: '#84AEE6',
    secondary: '#EEF2F8',
    error: '#FF8C8C',
    warning: '#F2A27E',
    success: '#8CE39A',
    info: '#7FD3EA',
    golden: '#EBCB8B',
    dark: '#22262E',
    topbar: { background: '#262A33', text: '#B7C1D2', activeText: '#A5C4EE', activeBg: '#353B48' },
    divider: 'rgba(216,222,233,0.12)',
    chart: {
      grid: 'rgba(216,222,233,0.08)',
      label: '#B7C1D2',
      colors: ['#9D737B', '#A4BCC7', '#656464', '#B68B93', '#845C64', '#95A1A6', '#5C5C7C', '#828BA4', '#76444F', '#A8A9D7', '#565555', '#D0A3AC', '#3D5A67', '#AFADAD', '#6E565F', '#9393C0', '#516E7B', '#7B7BA7', '#717C82', '#8B708B'],
    },
  },
  shape: {
    radius: { sm: 6, md: 12, lg: 16, pill: 9999 },
    fontFamily: fontStacks.jetbrainsMono,
    headingFontFamily: fontStacks.figtree,
    quiet: true,
  },
}

/* ══════════════════════════════════════════════
   Tia Nanquim (Principal claro) — tinta azul sobre papel de caderno
   ══════════════════════════════════════════════

   Chamava-se Papel; o id ficou (`papel-light`), pelo mesmo motivo do
   Corvo de Ouro.

   Fundo de papel quente, azul-tinteiro de destaque e bordô de apoio, títulos
   em serifa. Os cantos quase retos e a superfície sem sombra são o que faz a
   tela parecer impressa. */
const papel: ThemePreset = {
  id: 'papel-light',
  name: 'Ink & Paper',
  description: 'Papel quente, azul-tinteiro e bordô, títulos em serifa.',
  palette: {
    mode: 'light',
    background: { default: '#F5F1E8', paper: '#FFFDF8' },
    text: { primary: '#22201B', secondary: '#6B655A' },
    primary: '#2B4C7E',
    secondary: '#8C3B4A',
    error: '#B23A35',
    warning: '#9A6B1F',
    success: '#2E7D4F',
    info: '#4A6A8C',
    golden: '#9A6B1F',
    dark: '#22201B',
    topbar: { background: '#2B2823', text: '#D8D1C4', activeText: '#E9C88A', activeBg: '#3D3830' },
    divider: '#E3DCCD',
    chart: {
      grid: '#E8E2D5',
      label: '#6B655A',
      colors: ['#CFC3B9', '#C46E6E', '#D2A679', '#CD7651', '#DFCA81', '#BDB18A', '#8698B8', '#99BCF5', '#8EB086', '#9C6F97', '#8CC1D2', '#9A4F53', '#7C8E5C', '#AB9BCB', '#72ABA7', '#D69FB3', '#5A7EA3', '#906B52', '#A3C8B3', '#A7948D'],
    },
  },
  shape: {
    radius: { sm: 2, md: 4, lg: 4, pill: 9999 },
    fontFamily: fontStacks.figtree,
    headingFontFamily: fontStacks.sourceSerif,
    quiet: true,
  },
}

/* ══════════════════════════════════════════════
   Peixe-Palhaço (Yipit) — o claro da identidade do YipitData
   ══════════════════════════════════════════════

   Cores lidas do site: a barra é o azul-petróleo quase preto do topo
   (#02272F), o título de seção é o verde-azulado dos cards (#0D4753) e o
   laranja do botão "Book a demo" (#E3713B) é a primária. A página é clara e
   o card é branco: no site os cards de destaque são o verde-azulado cheio, mas
   num painel de dados o número precisa de fundo claro, então a cor de marca
   fica na barra, no título e na linha da Carteira.

   O benchmark sai no verde-azulado, o outro matiz da marca, para não
   encostar no laranja da carteira. O laranja não chega a 4,5:1 com texto
   branco, então o botão leva texto escuro — as superfícies quietas escolhem
   sozinhas. Fonte geométrica, como o site; os cantos não: quase retos, que
   o arredondado do site num painel de dados parecia brinquedo. */
const yipit: ThemePreset = {
  id: 'yipit-light',
  name: 'Clownfish',
  description: 'Barra azul-petróleo, títulos em verde-azulado e o laranja do YipitData.',
  palette: {
    mode: 'light',
    background: { default: '#F2F5F6', paper: '#FFFFFF' },
    text: { primary: '#2B3B40', secondary: '#66767B' },
    primary: '#E3713B',
    secondary: '#0D4753',
    error: '#C8402F',
    warning: '#B8761A',
    success: '#1B7F53',
    info: '#2F7FA3',
    golden: '#D9A03A',
    dark: '#02272F',
    topbar: { background: '#02272F', text: '#B9D3D8', activeText: '#F48D5C', activeBg: '#0D4753' },
    divider: '#E1E8EA',
    border: '#D7E1E4',
    sectionTitle: '#0D4753',
    selection: '#F8D9CB',
    chart: {
      grid: 'rgba(13,71,83,0.08)',
      label: '#66767B',
      colors: ['#CFC3B9', '#C46E6E', '#D2A679', '#CD7651', '#DFCA81', '#BDB18A', '#8698B8', '#99BCF5', '#8EB086', '#9C6F97', '#8CC1D2', '#9A4F53', '#7C8E5C', '#AB9BCB', '#72ABA7', '#D69FB3', '#5A7EA3', '#906B52', '#A3C8B3', '#A7948D'],
    },
  },
  shape: {
    radius: { sm: 2, md: 3, lg: 4, pill: 9999 },
    fontFamily: fontStacks.figtree,
    headingFontFamily: fontStacks.figtree,
    quiet: true,
  },
}

/* ══════════════════════════════════════════════
   Tamanduá 82 (Retro 82) — escuro de terminal dos anos 80
   ══════════════════════════════════════════════

   A paleta do tema `retro-82` do Omarchy: azul-petróleo profundo, creme
   quente no texto e um laranja de destaque. O laranja é a primária, e o
   ciano claro é a linha do benchmark, para que as duas não se confundam no
   gráfico de rentabilidade.

   O que dá harmonia é derivar o resto do fundo e do creme, como o painel de
   projetos faz: o texto de apoio é 55% do creme sobre o fundo (#8A8473), a
   borda e o divisor são 14% do creme sobre o fundo (#273340), e o positivo
   é um verde-sálvia (#8FB58A) em vez do ciano. Assim a tela fala quatro
   cores — creme, apagado, laranja e sálvia — e o laranja só aparece onde há
   foco ou dado. O teal saturado do tema fica de fora dos textos e das
   bordas: ele brigava com o resto. */
const retro82: ThemePreset = {
  id: 'retro-82-dark',
  name: 'Anteater 82',
  description: 'Azul-petróleo profundo, creme quente e laranja de destaque.',
  palette: {
    mode: 'dark',
    background: { default: '#05182E', paper: '#0A2540' },
    text: { primary: '#F6DCAC', secondary: '#8A8473' },
    primary: '#FAA968',
    secondary: '#8CBFB8',
    error: '#F85525',
    warning: '#E97B3C',
    success: '#8FB58A',
    info: '#3F8F8A',
    golden: '#F6DCAC',
    dark: '#020C17',
    topbar: { background: '#031222', text: '#8A8473', activeText: '#FAA968', activeBg: '#134E5A' },
    divider: '#273340',
    border: '#273340',
    selection: '#134E5A',
    chart: {
      grid: 'rgba(246,220,172,0.08)',
      label: '#8A8473',
      colors: ['#AC745C', '#254141', '#888D90', '#D9CFD0', '#8F5942', '#8DA4A4', '#5B696A', '#B9977B', '#365D5D', '#E59878', '#66503F', '#9CB7B7', '#833F20', '#B9B291', '#668080', '#CDA392', '#817B5C', '#CE8363', '#897D7E', '#A19596'],
    },
  },
  shape: {
    radius: { sm: 4, md: 8, lg: 8, pill: 9999 },
    fontFamily: fontStacks.figtree,
    headingFontFamily: fontStacks.sourceSerif,
    quiet: true,
  },
}

/** Na ordem em que aparecem para o usuário, claros e escuros misturados — não há
 *  modo claro nem escuro, só temas. O Corvo de Ouro abre a lista, e a
 *  Tia Nanquim vem logo depois. */
export const THEME_PRESETS: ThemePreset[] = [
  noturno,
  papel,
  petroleo,
  yipit,
  tintaDark,
  penumbra,
  retro82,
]
