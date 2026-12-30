// Single source of truth for design tokens — see docs/design.md.
// No hex values, spacing numbers, or font names should appear outside this file.
//
// Light-mode-first (pivoted 2026-08 from the original dark-mode spec — see design.md's
// changelog note). Every color here doubles as text/icon color in this codebase (see
// SecretInput, TextField, ErrorBanner, SettingsRow), so each is chosen to meet WCAG AA
// contrast against `background`/`surface`, not just to "look like" its dark-mode counterpart.
// Category card pastel fills derive from `categoryColors` via `hexToRgba`, not from these
// semantic tokens — those hues don't need the same text-contrast treatment.

export const colors = {
  background: '#FAFAF8',
  surface: '#FFFFFF',
  surfaceRaised: '#F3F3EF',
  border: '#E8E8E2',
  borderStrong: '#D3D3CA',

  primary: '#0F766E',
  primaryDim: '#0B5C56',
  primaryMuted: 'rgba(15,118,110,0.10)',
  // Rules on glass surfaces, where `border` is too close to the glass to show.
  primaryHairline: 'rgba(15,118,110,0.16)',

  income: '#059669',
  expense: '#E11D48',
  warning: '#B45309',
  reimbursed: '#7C3AED',
  transfer: '#0E7490',

  // How something did on the Net Worth tab — the change of net worth, an account or a position over
  // a window: a market green and Robinhood's red, the colours a market chart is read in. The green is
  // the midpoint of Robinhood's #00C805 and the app's emerald `income` (#059669): still a pure market
  // green, a step calmer than the neon. Kept apart from `income`/`expense`, which mean money in and
  // out of the household, not performance. Bright by design, so below AA as small text on white
  // (about 2.9:1 and 3.3:1): a sign, arrow or caret always carries the direction too, so the colour
  // is never the only cue.
  gain: '#03AF37',
  loss: '#FF5000',

  textPrimary: '#1C1C18',
  textSecondary: '#6E6E64',
  textMuted: '#A8A89C',
  textInverse: '#FFFFFF',
  // A white card's own edge on a white page: lighter than `border`, which reads as a rule, not a rim.
  borderCard: '#E6E6DF',
  // The Net Worth tab's list rows: a breath off white inside their `borderCard` rim, so a row reads
  // as a tile on the page without the weight of a shadow.
  surfaceRow: '#FCFCFA',
  // A control's fill on a plain white page: iOS's own neutral fill (the light grey of its segmented
  // controls and search fields) — cool and quiet, where a warm grey or a brand tint read as off.
  controlFill: 'rgba(118,118,128,0.12)',
  // Dims the page behind a popup.
  scrim: 'rgba(0,0,0,0.4)',

  // Controls on Home's mint top section where Liquid Glass isn't available (before iOS 26): a light
  // white veil with a soft rim — enough to read as buttons, quiet enough that the net figure stays
  // the loudest thing on the section.
  glass: 'rgba(255,255,255,0.3)',
  glassBorder: 'rgba(255,255,255,0.5)',
  // The comparison pill under the net: information, not a control, so quieter still — a faint veil,
  // no rim.
  glassQuiet: 'rgba(255,255,255,0.22)',
  // Frosted white for the Cash flow pill on Home's mint sheet, and the bright rim catching the light
  // along its edge and the cards' (Card).
  frostCard: 'rgba(255,255,255,0.55)',
  frostCardBorder: 'rgba(255,255,255,0.9)',
} as const

/**
 * The app's page backdrop (PageBackdrop), for any screen that wants more than flat off-white: Home's
 * sheet and its Charts view use it. Stops run top to bottom; the first is also the colour to give
 * the status-bar area above a page that uses it, the last what shows past the bottom.
 */
export const pageBackdrop = {
  // Every page but Home's sheet: plain white, no pools. (The faint mint it had was
  // ['#F6FAF8', '#F8FBF9', '#FAFCFB'] with pools at 0.13 — set those back to bring it to every page.)
  stops: ['#FFFFFF', '#FFFFFF', '#FFFFFF'],
  // Soft pools of other colours drifting through it (PageBackdrop), faint and wide, so the near-white
  // reads as a gentle mesh of light rather than a flat wash: lemon on the right, sky down the left, a
  // lilac haze lower on the right.
  blooms: { lemon: '#FFF1A8', sky: '#BFE2FF', lilac: '#E6D9FF' },
  bloomStrength: 0,
  // Home's sheet: plain white too now. (Its faint mint was ['#F9FCFB', '#FBFDFC', '#FCFEFD'] with
  // pools at 0.08.)
  sheet: { stops: ['#FFFFFF', '#FFFFFF', '#FFFFFF'], bloomStrength: 0 },
  // Home's cards, and its Cash flow pill: iOS's standard frosted material (true) or solid white
  // (false).
  frostedCards: false,
} as const

/**
 * Home's top section: a near-white mint, a breath of colour at the top fading paler still — just enough mint
 * left there that the white sheet's edge, rim and shadow still read where it rides up over it. The
 * section reads as a light wash of brand colour rather than a block, and moving from
 * Home to the other, white tabs doesn't jolt the eye. The brand teal lives on in the data instead
 * (the In/Out pills, the budget bar, the charts, the selected tab). Vertical, so the status bar, the
 * header and the collapsed bar all sit on the same colour across their width. Stops run top to bottom.
 *
 * `pools` are faint pools of other colour washed in from its bottom corners — sky from the
 * bottom-left, lemon from the bottom-right — gone well before the top edge (HeroBackground).
 *
 * `ink` — the text and icons on it — is chosen by contrast rather than by hand: white or the app's
 * near-black, whichever reads better against every stop (readableInk). Here that's the near-black.
 */
export const heroGradient = {
  stops: ['#EEF8F3', '#F3FAF6', '#F7FCF9'],
  pools: { sky: '#BFE2FF', lemon: '#FFF1A8' },
  ink: readableInk(['#EEF8F3', '#F3FAF6', '#F7FCF9']),
} as const

/** The sky photo behind the paywall and the tour (SkyBackdrop). */
export const skyBackdrop = {
  /** Shows for the moment before the photo draws. */
  base: '#ECEAE6',
} as const

/** The paywall's glass over its photo (GlassPane). */
export const glassPane = {
  /** Light falling across a pane from its top left. White enough that the photo never muddies small text. */
  sheen: ['rgba(255,255,255,0.8)', 'rgba(255,255,255,0.6)'],
  rim: 'rgba(255,255,255,0.9)',
  /** The same white cast in Liquid Glass. */
  liquidTint: 'rgba(255,255,255,0.6)',
} as const

/** The artwork of the plan badges (PlanBadge): the gift of a free trial, the gem of a paid plan. */
export const planBadge = {
  gift: { box: '#0F766E', lid: '#17958A', ribbon: '#F5B83D', ribbonShade: '#E09E1F' },
  gem: { bright: '#C9F5EA', light: '#86DFCE', sky: '#4FB8D9', mid: '#1FA192', deep: '#0F766E' },
} as const

/** The winter snowfall (Snowfall): an icy blue, since white flakes wouldn't show on the app's white pages. */
export const snowfall = { flake: '#6DB3E0' } as const

export const categoryColors = {
  foodAndDrink: '#F97316',
  transport: '#3B82F6',
  travel: '#8B5CF6',
  entertainment: '#EC4899',
  shopping: '#EAB308',
  bills: '#6B7280',
  health: '#10B981',
  personalCare: '#F43F5E',
  home: '#84CC16',
  services: '#06B6D4',
  income: '#34D399',
  transfersIn: '#2DD4BF',
  transfersOut: '#9CA3AF',
  loans: '#F87171',
  fees: '#6B7280',
  other: '#71717A',
} as const

/**
 * Asset-class scale for the holdings allocation map. Two tokens per class, following the
 * same split as the semantic colors: `fill` is the brighter shade for tile backgrounds and
 * legend swatches, `text` the deep AA-safe shade for labels sitting on those tiles.
 *
 * Generated as one OKLCH ramp at near-constant lightness — hue does the separating, so no
 * class reads as heavier or more urgent than another. Allocation is a neutral fact and the
 * map must not imply health or motion.
 *
 * The hue band (195°-305°, plus one warm neutral for cash) deliberately avoids every
 * semantic hue: rose (~15°), amber (~70°) and emerald (~155°) sit outside it entirely, and
 * crypto's violet is far less saturated than `reimbursed`. The previous palette used amber,
 * violet and near-rose directly, which had the map speaking the budget-health language while
 * meaning something else.
 *
 * Every `text` clears 6.3:1 against its own tile at 20% fill over `background`.
 */
export const assetClassColors = {
  etf: { fill: '#2A9898', text: '#00585A' },
  fixedIncome: { fill: '#638E99', text: '#1B4F5B' },
  equity: { fill: '#3286C5', text: '#004A8E' },
  mutualFund: { fill: '#657DBF', text: '#2C4188' },
  derivative: { fill: '#7B79B1', text: '#433E7A' },
  cryptocurrency: { fill: '#906DB7', text: '#592F7F' },
  cash: { fill: '#8E8C84', text: '#4A483F' },
  other: { fill: '#828E98', text: '#3E4954' },
} as const

/**
 * Debt in the net-worth composition map. Same fill/text split as the asset classes, but drawn
 * from the rose family so a liability block reads as a liability rather than as another kind
 * of asset — this is the one place that map's neutral "allocation" stance gives way, because
 * owing money genuinely is a different thing from owning it.
 *
 * `text` clears 5.9:1 against its own tile at the deepest tint used.
 */
export const liabilityColors = { fill: '#C2676C', text: '#841428' } as const

/**
 * Cash-flow hub: one color per kind of money movement, used for the headline chips, account-node
 * bars and the ribbons between accounts. Spending ribbons take their category's own color instead.
 * Invested is indigo rather than violet so it can't be read as `reimbursed`.
 */
export const flowColors = {
  income: colors.income,
  saved: colors.primary,
  invested: '#4F46E5',
  debtPaid: colors.warning,
  moved: colors.textSecondary,
  unlinked: colors.textMuted,
  spending: colors.expense,
} as const

// Fallback channels for malformed input. category.color is a free-text DB column (validated
// only as a non-empty string), so a value like 'red' or '#f00' would otherwise parse to NaN
// channels and crash React Native at render time. Falls back to `textMuted` (#A8A89C).
const FALLBACK_RGB = [168, 168, 156] as const

export function hexToRgba(hex: string, alpha: number): string {
  const normalized = hex.replace('#', '')
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) {
    const [r, g, b] = FALLBACK_RGB
    return `rgba(${r}, ${g}, ${b}, ${alpha})`
  }
  const r = parseInt(normalized.slice(0, 2), 16)
  const g = parseInt(normalized.slice(2, 4), 16)
  const b = parseInt(normalized.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/** Behind form fields and the choices not picked: a pale wash of teal. */
export const fieldFill = hexToRgba(colors.primary, 0.08)

/**
 * The solid colour `hex` at `alpha` produces when laid over `baseHex` — what a translucent tint
 * actually looks like on screen. For overlays that must match a tinted background exactly, such as
 * an edge fade over a selected row, where a second translucent layer would stack instead.
 */
export function blendOver(hex: string, alpha: number, baseHex: string): string {
  const channels = (value: string) => {
    const normalized = value.replace('#', '')
    if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return [...FALLBACK_RGB]
    return [0, 2, 4].map((i) => parseInt(normalized.slice(i, i + 2), 16))
  }
  const top = channels(hex)
  const base = channels(baseHex)
  return `#${top
    .map((c, i) => Math.round(c * alpha + base[i] * (1 - alpha)).toString(16).padStart(2, '0'))
    .join('')}`
}

/**
 * Two typefaces: `display` for titles and headline figures, Inter for everything else, amounts in lists included
 * (tabular figures keep their digits in line). `mono` is only for strings checked a character at a time (credentials)
 * and the recap's drawn receipt and bank card. typography.test.ts holds the app to this.
 */
export const fontFamily = {
  display: 'BricolageGrotesque_600SemiBold',
  sans: 'Inter_400Regular',
  sansMed: 'Inter_500Medium',
  sansSemi: 'Inter_600SemiBold',
  mono: 'JetBrainsMono_400Regular',
} as const

/** The paywall's and the tour's large type, on 8pt line heights. Set tight, as type reads looser the bigger it gets. */
export const paywallType = {
  display: { fontFamily: fontFamily.display, fontSize: 40, lineHeight: 48, letterSpacing: -1 },
  tourTitle: { fontFamily: fontFamily.display, fontSize: 32, lineHeight: 40, letterSpacing: -0.8 },
  price: { fontFamily: fontFamily.display, fontSize: 24, lineHeight: 32, letterSpacing: -0.5 },
} as const

export const fontSize = {
  xs: 11,
  sm: 13,
  // Account balances: a step under the 15pt section totals they sit beneath.
  amount: 14,
  base: 15,
  md: 17,
  lg: 22,
  xl: 28,
  '2xl': 36,
  '3xl': 48,
} as const

export const spacing = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
} as const

export const borderRadius = {
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  full: 9999,
} as const

export const shadow = {
  // The everyday card shadow. Tuned for white pages: deep and soft enough that a white card still
  // stands clear of a white background, with no border to help it.
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.09,
    shadowRadius: 12,
    elevation: 3,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 4,
  },
  // Small controls and pills on Home's near-white top section: a soft, short drop that lifts a white
  // chip just clear of the wash, without the weight of a card's shadow.
  chip: {
    shadowColor: '#1C1C18',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  // Home's cards (Card) and the floating tab bar: a soft, neutral drop that lifts them clear of a white page.
  lift: {
    shadowColor: '#1C1C18',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3,
  },
  card: {
    shadowColor: '#0F766E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 3,
  },
} as const

/** WCAG relative luminance of a #RRGGBB colour, 0 (black) to 1 (white). Unparseable input counts as black. */
function relativeLuminance(hex: string): number {
  const normalized = hex.replace('#', '')
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return 0
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(normalized.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio between two #RRGGBB colours, from 1 (none) to 21 (black on white). */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

/**
 * Text colour for a background — white (`textInverse`) or the app's near-black (`textPrimary`),
 * whichever has the higher contrast. Given a gradient's stops, it judges each candidate by its worst
 * stop, so the text holds up wherever it sits on the gradient. Accessibility decides, not taste:
 * WCAG AA asks 4.5:1 for body text and 3:1 for large text.
 */
export function readableInk(backgrounds: string | readonly string[]): string {
  const stops = typeof backgrounds === 'string' ? [backgrounds] : backgrounds
  const candidates = [colors.textInverse, colors.textPrimary]
  const worst = (ink: string) => Math.min(...stops.map((bg) => contrastRatio(ink, bg)))
  return candidates.reduce((best, ink) => (worst(ink) > worst(best) ? ink : best))
}

/**
 * The year-end recap's cards (components/yearWrap). Four colour families take turns through the
 * story — deep green, warm orange and pink, blue, and a light cream or mint — so it reads as one
 * designed set rather than a different colour on every card. Dark cards are soft top-to-bottom
 * gradients; `ink` is the text on each, chosen for contrast with its background: every card's text
 * clears 4.5:1 against the stop it sits on (checked when the recap's colours were reviewed), and its
 * labels and notes, drawn fainter, stay clear of 4.5:1 on all but the mid-tone gradients.
 */
export const yearWrapColors = {
  intro: { stops: ['#0F4C45', '#0B3B37', '#072A27'], ink: '#ECFDF5', accent: '#5EEAD4' },
  total: { stops: ['#FDBA74', '#FB923C'], ink: '#1C1C18' },
  lastYear: { stops: ['#FFF7E8', '#FFEFD2'], ink: '#1C1C18', down: '#047857', up: '#B91C1C', tower: ['#1C1C18', '#3F3F37'], pill: '#FFFFFF' },
  heatmap: {
    bg: '#ECFDF5',
    ink: '#1C1C18',
    noData: '#F1F3F2',
    scale: ['#DCE7E2', '#99F6E4', '#2DD4BF', '#0D9488', '#134E4A'],
    streak: '#F59E0B',
    biggest: '#E11D48',
  },
  categories: { stops: ['#1E3A8A', '#172554'], ink: '#FFFFFF' },
  /** Graphite, like a wallet, so the coloured cards in it stand out and it breaks up the blues either side. */
  goTo: {
    stops: ['#27272A', '#09090B'],
    ink: '#FFFFFF',
    faces: [['#FB923C', '#C2410C'], ['#0EA5E9', '#1D4ED8'], ['#E5E7EB', '#9CA3AF']],
    faceInk: '#FFFFFF',
    chip: ['#F7E7A1', '#C9A64A'],
    bars: ['#FB923C', '#60A5FA', '#D1D5DB'],
  },
  favourite: { bg: '#E0F2FE', ink: '#0C1E3A', accent: '#2563EB' },
  receipt: { stops: ['#BE185D', '#831843', '#500724'], ink: '#FFF1F5', sparkle: '#FFF7D6', paper: '#FFFDF8', paperInk: '#1C1C18', slot: '#2A0414' },
  trips: { bg: '#FFF4E0', ink: '#1C1C18', card: 'rgba(255,255,255,0.75)', bars: ['#F97316', '#3B82F6', '#EC4899'] },
  investments: { stops: ['#0F4C45', '#065F46', '#064E3B'], ink: '#ECFDF5', accent: '#6EE7B7', up: '#4ADE80', down: '#FB923C' },
  personality: { stops: ['#C2410C', '#BE185D'], ink: '#FFFFFF' },
  share: { bg: '#FAFAF8', ink: '#1C1C18', button: '#EFEFEA', sparkle: '#F59E0B' },
  banner: { stops: ['#F97316', '#EC4899'], ink: '#FFFFFF' },
  confetti: ['#FDE047', '#FFFFFF', '#5EEAD4', '#FB923C', '#F9A8D4', '#86EFAC'],
} as const

/**
 * The redesigned tabs (the new-tabs flag): white widgets on a tinted page, each with its own colour and
 * one clear picture. Home keeps its sheet, under hills drawn from the month's spending.
 */
export const newTabs = {
  /** A card headed by a band of colour (GroupCard), tighter so a folded one isn't a pill. */
  groupRadius: 20,
  widgetRadius: 26,
  /** Home's sheet, a shade off white so its cards stand out on it. */
  sheet: '#F1F6F4',
  hills: { sky: [heroGradient.stops[0], '#F4F8F1', '#FDF3E4'], far: '#D5E8E3', middle: '#B5D8D1', near: '#7DBBB1', foot: '#7DBBB1', mist: '#FDF3E4' },
  /**
   * Calendar's: Home's land at midday, where Home is early morning. A clearer, bluer mint overhead with no warmth at
   * the horizon, and the same teal hills in full light, running out into Home's sheet colour.
   */
  ridge: {
    sky: ['#CBE8EA', '#E2F3F1', '#F6FBF8'],
    far: '#B4DDD5',
    haze: '#DDF0EB',
    near: '#6FBCAF',
    ground: '#F1F6F4',
  },
  /** Net Worth, by which way its chart went: white behind the chart, easing into the page under it (ChartPageFade). */
  chartPage: {
    up: { top: '#FFFFFF', page: '#F1F6F4' },
    down: { top: '#FFFFFF', page: '#FAF3ED' },
  },
  /** The same land in green, behind Income. */
  incomeHills: { far: '#D3EFDC', middle: '#AFE0C2', near: '#6CC797', foot: '#6CC797' },
  /**
   * All of that land under snow, while snow falls over the app (useWinterUi): white along the nearest crest and blue in
   * the shade below it, with what's behind bluer than the crest so its edge shows. Each sky starts and each page ends on
   * the colour it does the rest of the year, except Calendar's sky, which has its own tint.
   */
  winter: {
    hills: { sky: [heroGradient.stops[0], '#E9F1F9', '#F5EFF6'], far: '#D3E2F0', middle: '#B3CCE3', near: '#FAFDFF', foot: '#8FB6D6', mist: '#BCD2E6' },
    incomeHills: { far: '#D6E8E4', middle: '#B7D8D0', near: '#FAFFFD', foot: '#84C5AA', mist: '#BFDDD3' },
    ridge: { sky: ['#CBDFF0', '#E0ECF6', '#F4F8FC'], far: '#AFCAE2', haze: '#C6DAEA', near: '#F4F9FD', ground: '#F1F6F4' },
    calendar: '#CBDFF0',
  },
  /** The colour at the top of each page, for the status bar and what's pinned under it. Net Worth's follows its chart. */
  tints: {
    // The top of its sky: RidgeBackdrop draws the page.
    calendar: '#CBE8EA',
    // Plain, so the chart is all the colour there is on its half of the page: ChartPageFade draws the rest.
    up: '#FFFFFF',
    down: '#FFFFFF',
    // The whole page, as Home's sheet.
    settings: '#F1F6F4',
  },
  rule: '#ECEEEA',
  /**
   * Calendar's cards, the month's too: white, with a little of the hills coming through and a bright edge. No blur: there
   * can be thirty of them, sliding.
   */
  frost: { backgroundColor: 'rgba(255,255,255,0.9)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.85)' },
  /** Those cards' shadow, drawn by FrostShadow. */
  frostShadow: '0px 6px 18px rgba(20,60,54,0.08)',
  /** The way into the year in review: the year in a lighter shade of its flat card. */
  year: { card: '#0F5F58', numeral: '#1B7A71' },
} as const

export type PageTintName = keyof typeof newTabs.tints

/** The redesigned tabs' figures and titles, in the display face, on 4pt line heights. */
export const newTabsType = {
  // The face's own line height, 1.2: with less, iOS sets the figures higher in the line than Android or the web.
  numeral: { fontFamily: fontFamily.display, fontSize: 132, lineHeight: 158, letterSpacing: -5 },
  hero: { fontFamily: fontFamily.display, fontSize: 52, lineHeight: 60, letterSpacing: -1.6 },
  balance: { fontFamily: fontFamily.display, fontSize: 44, lineHeight: 52, letterSpacing: -1.3 },
  title: { fontFamily: fontFamily.display, fontSize: 34, lineHeight: 40, letterSpacing: -1 },
  figure: { fontFamily: fontFamily.display, fontSize: 28, lineHeight: 36, letterSpacing: -0.8 },
  small: { fontFamily: fontFamily.display, fontSize: 20, lineHeight: 24, letterSpacing: -0.5 },
} as const
