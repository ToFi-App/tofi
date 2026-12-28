/** How wide characters come out, as shares of their font size: Bricolage's in figures, then Inter's in words. */
const figureCharacter = (c: string) => (c === '%' || c === '—' ? 1 : c === ',' ? 0.35 : 0.62)
const WORD_CHARACTER = 0.58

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
  const wanted = [...figure].reduce((sum, c) => sum + figureCharacter(c), 0) * figureSize + word.length * WORD_CHARACTER * wordSize
  return Math.min(1, Math.max(0, room - gap) / wanted)
}
