/**
 * The decision behind swiping the Calendar's month card to the month before or after, kept out of
 * the gesture handler so it can be tested on its own (as sheetDrag does for the sheets).
 *
 * A worklet: it is called from the UI thread by the card's pan gesture.
 */

/** Past this share of the card's travel, letting go turns the month however slowly the finger moved. */
const TURN_SHARE = 0.25
/** Below the distance, a flick this fast (pt/s) turns it anyway. */
const TURN_VELOCITY = 500

/**
 * Which month letting go lands on: 1 for the next (the card dragged left, as a page turns), -1 for
 * the previous, 0 to spring back. A flick only counts in the direction the card was dragged, so
 * dragging out and flicking back reads as changing one's mind, not as a swipe the other way.
 */
export function monthSwipeStep(gesture: { translationX: number; velocityX: number; width: number }): -1 | 0 | 1 {
  'worklet'
  const { translationX, velocityX, width } = gesture
  if (translationX === 0) return 0
  const toward = translationX < 0 ? 1 : -1
  const farEnough = Math.abs(translationX) > width * TURN_SHARE
  const flicked = Math.abs(velocityX) > TURN_VELOCITY && Math.sign(velocityX) === Math.sign(translationX)
  return farEnough || flicked ? toward : 0
}
