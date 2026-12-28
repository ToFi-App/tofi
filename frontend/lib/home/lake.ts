import { blendOver } from '@/constants/theme'

export interface WaterBand {
  path: string
  /** Its top edge alone. */
  crest: string
  /** 0 at the far shore, 1 at the last band, which is the page. */
  nearness: number
}

/** The first band's depth, and how much deeper each nearer one is: water spreads out as it comes towards you. */
const FIRST = 14
const GROWTH = 1.3
const STEP = 6

/**
 * A lake from its far shore down to the bottom of the page, as bands with rippled top edges, each lying over the one
 * before. The ripples are small and close far off, and long and slow near to.
 */
export function waterBands(width: number, shoreY: number, bottomY: number): WaterBand[] {
  if (width <= 0 || bottomY <= shoreY) return []
  const starts: number[] = []
  for (let y = shoreY, depth = FIRST; y < bottomY; y += depth, depth *= GROWTH) starts.push(y)
  const span = Math.max(1, starts[starts.length - 1] - shoreY)
  return starts.map((y, i) => {
    const swell = i === 0 ? 0 : Math.min(10, 1.8 + i)
    const length = 64 + i * 26
    const points: string[] = []
    for (let x = 0; x < width + STEP; x += STEP) {
      const at = Math.min(x, width)
      const lift = Math.sin((at / length) * Math.PI * 2 + i * 1.9) * 0.7 + Math.sin((at / length) * Math.PI * 4.6 + i) * 0.3
      points.push(`${at.toFixed(1)} ${(y - swell * lift).toFixed(1)}`)
    }
    const crest = `M ${points.join(' L ')}`
    return { path: `${crest} L ${width} ${bottomY} L 0 ${bottomY} Z`, crest, nearness: (y - shoreY) / span }
  })
}

/** The water's colour `nearness` of the way from the far shore to the page it runs out into. */
export function waterColor(far: string, page: string, nearness: number): string {
  return blendOver(far, Math.max(0, 1 - nearness) ** 1.15, page)
}
