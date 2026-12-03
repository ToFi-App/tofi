import Svg, { Defs, G, Line, LinearGradient, Rect, Stop } from 'react-native-svg'

/** The app icon's wallet, as wide as it is tall times this. */
export const TOFI_MARK_ASPECT = 751 / 559

/**
 * The app icon's open wallet drawn as shapes, so it's sharp at any size and can go inside the
 * share picture's SVG, which can't wait on an image to load before it's captured. `id` keeps its
 * gradients apart from any others in the same SVG.
 */
export function ToFiMarkShapes({ id, x = 0, y = 0, height }: { id: string; x?: number; y?: number; height: number }) {
  const s = height / 559
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Defs>
        <LinearGradient id={`${id}-body`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#4FB6F5" />
          <Stop offset="0.4" stopColor="#2089DC" />
          <Stop offset="0.484" stopColor="#1271C0" />
          <Stop offset="0.485" stopColor="#0B5FA8" />
          <Stop offset="0.516" stopColor="#0B5FA8" />
          <Stop offset="0.517" stopColor="#1271C0" />
          <Stop offset="0.62" stopColor="#2A91DD" />
          <Stop offset="1" stopColor="#4AB4F4" />
        </LinearGradient>
        <LinearGradient id={`${id}-green`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#4DD594" />
          <Stop offset="1" stopColor="#2AB979" />
        </LinearGradient>
        <LinearGradient id={`${id}-yellow`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFC95C" />
          <Stop offset="1" stopColor="#F5AF40" />
        </LinearGradient>
        <LinearGradient id={`${id}-white`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FEFEFF" />
          <Stop offset="1" stopColor="#E9ECF1" />
        </LinearGradient>
      </Defs>
      <Rect width={751} height={559} rx={44} fill={`url(#${id}-body)`} />
      <Line x1={29} y1={320} x2={334} y2={530} stroke="#1F80D2" strokeWidth={6} />
      {[{ top: 92, fill: 'green' }, { top: 180, fill: 'yellow' }, { top: 272, fill: 'white' }].map(({ top, fill }) => (
        <G key={fill}>
          <Rect x={407} y={top + 71} width={315} height={6} rx={3} fill="#1062A6" />
          <Rect x={430} y={top} width={269} height={70} rx={14} fill={`url(#${id}-${fill})`} />
        </G>
      ))}
    </G>
  )
}

/** The wallet on its own, `size` points tall. */
export function ToFiMark({ size }: { size: number }) {
  const width = size * TOFI_MARK_ASPECT
  return (
    <Svg width={width} height={size} viewBox={`0 0 ${width} ${size}`}>
      <ToFiMarkShapes id="tofi-mark" height={size} />
    </Svg>
  )
}
