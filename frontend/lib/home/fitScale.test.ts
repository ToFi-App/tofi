import { expect, it } from 'vitest'
import { figureWidth, fitScale } from './fitScale'

const line = (figure: string, word: string) => ({ figure, word, figureSize: 28, wordSize: 15, gap: 6 })

it('leaves a line that fits alone', () => {
  expect(fitScale(line('$305', 'less'), 138)).toBe(1)
})

it('scales a long one to the room it has, and more the less there is', () => {
  const wide = fitScale(line('$12,400', 'over'), 138)
  expect(wide).toBeLessThan(1)
  expect(fitScale(line('$12,400', 'over'), 102)).toBeLessThan(wide)
})

it('gives a percent sign and a dash the room they take', () => {
  expect(fitScale(line('100%', 'kept'), 102)).toBeLessThan(fitScale(line('1000', 'kept'), 102))
  expect(fitScale(line('—', 'No income'), 102)).toBeLessThan(1)
})

it('knows a short amount from a long one before it is drawn', () => {
  expect(figureWidth('$12.4k', 20)).toBeLessThan(figureWidth('$12,400', 20))
  expect(figureWidth('$2,435', 9)).toBeLessThan(figureWidth('$2435.00', 9))
})
