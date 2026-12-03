import { forwardRef, useMemo } from 'react'
import Svg, { Defs, Line, LinearGradient, Rect, Stop, TSpan, Text } from 'react-native-svg'
import { yearWrapColors as C } from '@/constants/theme'
import type { YearWrap } from '@/hooks/useYearWrap'
import { SHARE_IMAGE_HEIGHT, SHARE_IMAGE_WIDTH, layoutShareImage, type ShareFont, type ShareRow } from '@/lib/yearWrap/shareImageLayout'
import { ToFiMarkShapes } from './ToFiMark'

const FONT_FAMILY: Record<ShareFont, string> = { display: 'DMSans_700Bold', sans: 'Inter_400Regular', sansSemi: 'Inter_600SemiBold' }

/**
 * The share card redrawn as a 9:16 SVG, for the share sheet. It's mounted off-screen and turned
 * into a PNG with the Svg's own `toDataURL`. `rows` arrive already masked when amounts are hidden,
 * so the picture hides exactly what the card does.
 */
export const ShareImage = forwardRef<Svg, { wrap: YearWrap; rows: ShareRow[] }>(function ShareImage({ wrap, rows }, ref) {
  const ink = C.personality.ink
  const [from, to] = C.personality.stops
  const layout = useMemo(
    () => layoutShareImage({ year: wrap.year, emoji: `${wrap.personality.emoji}${wrap.personality.badge ?? ''}`, title: wrap.personality.title, blurb: wrap.personality.blurb, rows }),
    [wrap, rows],
  )
  return (
    <Svg ref={ref} width={SHARE_IMAGE_WIDTH} height={SHARE_IMAGE_HEIGHT} viewBox={`0 0 ${SHARE_IMAGE_WIDTH} ${SHARE_IMAGE_HEIGHT}`}>
      <Defs>
        <LinearGradient id="bg" x1="0.1" y1="0" x2="0.9" y2="1">
          <Stop offset="0" stopColor={from} />
          <Stop offset="1" stopColor={to} />
        </LinearGradient>
      </Defs>
      <Rect width={SHARE_IMAGE_WIDTH} height={SHARE_IMAGE_HEIGHT} fill="url(#bg)" />
      {layout.rules.map((y) => (
        <Line key={`rule-${y}`} x1={layout.x1} x2={layout.x2} y1={y} y2={y} stroke={ink} strokeOpacity={0.3} strokeWidth={1} />
      ))}
      <ToFiMarkShapes id="share-logo" x={layout.logo.x} y={layout.logo.y} height={layout.logo.height} />
      {layout.texts.map((t, i) => (
        <Text
          key={i}
          x={t.x}
          y={t.y}
          fill={ink}
          fillOpacity={t.opacity}
          fontSize={t.size}
          fontFamily={FONT_FAMILY[t.font]}
          textAnchor={t.anchor}
          letterSpacing={t.letterSpacing}
        >
          {t.lead ? <TSpan fillOpacity={0.6}>{t.lead}</TSpan> : null}
          {t.lead ? <TSpan>{t.text}</TSpan> : t.text}
        </Text>
      ))}
    </Svg>
  )
})
