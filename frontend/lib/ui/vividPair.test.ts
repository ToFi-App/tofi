import { describe, expect, it } from 'vitest'
import { categoryColors } from '@/constants/theme'
import { vividPair } from './vividPair'

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const spread = (hex: string) => Math.max(...channels(hex)) - Math.min(...channels(hex))

describe('vividPair', () => {
  it('keeps a bright colour as it is at the deep end', () => {
    expect(vividPair('#8B5CF6')[0]).not.toBe(vividPair('#8B5CF6')[1])
    expect(channels(vividPair('#EC4899')[1])[0]).toBeGreaterThan(200)
  })
  it('brings a slate up, and leaves a true grey grey', () => {
    expect(spread(vividPair(categoryColors.bills)[1])).toBeGreaterThan(spread(categoryColors.bills) * 3)
    expect(spread(vividPair('#808080')[1])).toBe(0)
  })
  it('gives every category two valid colours, the first lighter', () => {
    const sum = (hex: string) => channels(hex).reduce((a, b) => a + b, 0)
    for (const color of Object.values(categoryColors)) {
      const [light, deep] = vividPair(color)
      expect(light).toMatch(/^#[0-9A-F]{6}$/)
      expect(sum(light)).toBeGreaterThan(sum(deep))
    }
  })
})
