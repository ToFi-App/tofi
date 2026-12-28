/** How wide characters come out, as shares of their font size: Bricolage's in figures, then Inter's in words. */
const figureCharacter = (c: string) => (c === '%' || c === '—' ? 1 : c === ',' || c === '.' ? 0.35 : 0.6)
const WORD_CHARACTER = 0.58

/** About how wide an amount is drawn at a size. Judged from its characters, so it's known before anything is laid out. */
export function figureWidth(figure: string, size: number): number {
  return [...figure].reduce((sum, c) => sum + figureCharacter(c), 0) * size
}

interface Line {
  figure: string
  figureSize: number
  word: string
  wordSize: number
  gap: number
}

/**
 * How far to scale a figure and the word beside it down so both fit `room` on one line, never up. Judged from the
 * characters rather than measured, a little on the wide side, so the line is right from its first frame.
 */
export function fitScale({ figure, figureSize, word, wordSize, gap }: Line, room: number): number {
  const wanted = figureWidth(figure, figureSize) + word.length * WORD_CHARACTER * wordSize
  return Math.min(1, Math.max(0, room - gap) / wanted)
}
