import type { RefObject } from 'react'
import { Share } from 'react-native'
import type Svg from 'react-native-svg'

/** Long enough for a slow phone to draw the picture; past it, the caller shares text instead. */
const CAPTURE_TIMEOUT_MS = 3000

/**
 * Turns the share picture's Svg into a PNG and opens the share sheet with it. Resolves false when
 * the picture couldn't be made, so the caller can fall back to sharing text.
 *
 * Uses only what's already in the app's native build: react-native-svg's `toDataURL` renders the
 * PNG (at the screen's scale, so 360×640 points comes out 1080×1920 on a 3× phone), and React
 * Native's own Share accepts a `data:` URL on iOS and hands the image to the sheet.
 */
export async function shareSvgAsImage(ref: RefObject<Svg | null>): Promise<boolean> {
  const svg = ref.current
  if (!svg) return false
  const base64 = await new Promise<string | null>((resolve) => {
    const timer = setTimeout(() => resolve(null), CAPTURE_TIMEOUT_MS)
    try {
      svg.toDataURL((data) => {
        clearTimeout(timer)
        resolve(data || null)
      })
    } catch {
      clearTimeout(timer)
      resolve(null)
    }
  })
  if (!base64) return false
  // The native side wraps its base64 with line feeds, which a data: URL can't carry.
  try {
    await Share.share({ url: `data:image/png;base64,${base64.replace(/\s/g, '')}` })
    return true
  } catch {
    return false
  }
}
