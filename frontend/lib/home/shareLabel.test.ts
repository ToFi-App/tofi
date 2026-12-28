import { expect, it } from 'vitest'
import { shareLabel } from './shareLabel'

it('never calls a real share nothing', () => {
  expect([0, 0.004, 0.146, 1].map(shareLabel)).toEqual(['0%', '<1%', '15%', '100%'])
})
