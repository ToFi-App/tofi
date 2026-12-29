import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { newTabs, pageBackdrop } from '@/constants/theme'

let session: object | null
let flag: boolean
vi.mock('@/lib/supabase/auth', () => ({ useSession: () => ({ session, isLoading: false }) }))
vi.mock('@/lib/featureFlags/useFeatureFlag', () => ({ useFeatureFlag: () => flag }))
const { useTopColor } = await import('@/components/widgets/PageTint')

function topColor(tint: Parameters<typeof useTopColor>[0]) {
  let color = ''
  function Probe() {
    color = useTopColor(tint)
    return null
  }
  act(() => {
    TestRenderer.create(createElement(Probe))
  })
  return color
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 27) })
  session = { user: { id: 'me' } }
  flag = true
})
afterEach(() => vi.useRealTimers())

it("matches Calendar's top bar to its winter sky", () => {
  expect(topColor('calendar')).toBe(newTabs.winter.ridge.sky[0])
  expect(topColor('settings')).toBe(newTabs.tints.settings)
  expect(topColor(null)).toBe(pageBackdrop.stops[0])
})

it('keeps the usual look signed out, with the flag off, or out of season', () => {
  const usual = newTabs.ridge.sky[0]
  session = null
  expect(topColor('calendar')).toBe(usual)
  session = {}
  flag = false
  expect(topColor('calendar')).toBe(usual)
  flag = true
  vi.setSystemTime(new Date(2027, 6, 1))
  expect(topColor('calendar')).toBe(usual)
})
