import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import TestRenderer, { act } from 'react-test-renderer'

let session: object | null
let flag: boolean
vi.mock('@/lib/supabase/auth', () => ({ useSession: () => ({ session, isLoading: false }) }))
vi.mock('@/lib/featureFlags/useFeatureFlag', () => ({ useFeatureFlag: () => flag }))
vi.mock('react-native', () => ({
  View: 'View',
  StyleSheet: { absoluteFill: {} },
  useWindowDimensions: () => ({ width: 390, height: 844 }),
}))
vi.mock('react-native-reanimated', () => ({
  default: { View: 'AnimatedView' },
  interpolate: () => 0,
  useAnimatedStyle: () => ({}),
  useFrameCallback: () => {},
  useSharedValue: (value: number) => ({ value }),
}))
vi.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }))
vi.mock('@/components/yearWrap/motion', () => ({
  Backdrop: ({ children }: { children: unknown }) => children,
  spread: () => 0.5,
}))
const { Snowfall } = await import('./Snowfall')

function flakes() {
  let tree!: TestRenderer.ReactTestRenderer
  act(() => {
    tree = TestRenderer.create(createElement(Snowfall))
  })
  return tree.root.findAll((node) => (node.type as unknown) === 'Ionicons').length
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 27) })
  session = { user: { id: 'me' } }
  flag = true
})
afterEach(() => vi.useRealTimers())

it('snows once signed in', () => {
  expect(flakes()).toBeGreaterThan(0)
})

it('does not snow on the login page', () => {
  session = null
  expect(flakes()).toBe(0)
})

it('does not snow with the flag off, or out of season', () => {
  flag = false
  expect(flakes()).toBe(0)
  flag = true
  vi.setSystemTime(new Date(2027, 6, 1))
  expect(flakes()).toBe(0)
})
