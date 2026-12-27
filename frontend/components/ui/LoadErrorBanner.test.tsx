import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { OfflineError } from '@/lib/api/offline'

const NOW = Date.UTC(2026, 11, 27)
const HOUR = 60 * 60 * 1000
let feed: { error: unknown; savedAt: number; dismissError: () => void }
vi.mock('@/hooks/useTransactionFeed', () => ({ useTransactionFeed: () => feed }))
vi.mock('react-native', () => ({ View: 'View', Text: 'Text', Pressable: 'Pressable' }))
vi.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }))
vi.mock('@/lib/ui/haptics', () => ({ haptics: { error: vi.fn() } }))
const { LoadErrorBanner } = await import('./LoadErrorBanner')

let tree: TestRenderer.ReactTestRenderer
function render(message?: string) {
  act(() => {
    tree = TestRenderer.create(createElement(LoadErrorBanner, { message }))
  })
}
const text = () => tree.root.findAll((node) => (node.type as unknown) === 'Text').map((node) => node.children.join('')).join()

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  feed = { error: null, savedAt: NOW - 2 * HOUR, dismissError: vi.fn() }
})
afterEach(() => {
  act(() => tree.unmount())
  vi.useRealTimers()
})

it('says nothing when everything loaded', () => {
  render('Something went wrong.')
  expect(tree.toJSON()).toBeNull()
})

it('says how old the data is when offline, and keeps that true', () => {
  feed.error = new OfflineError()
  render('Something went wrong.')
  expect(text()).toBe("You're offline. Showing data from 2 hr ago.")
  act(() => void vi.advanceTimersByTime(HOUR))
  expect(text()).toBe("You're offline. Showing data from 3 hr ago.")
})

it('gives no age until there is one worth giving', () => {
  feed = { ...feed, error: new OfflineError(), savedAt: NOW }
  render()
  expect(text()).toBe("You're offline.")
  act(() => void vi.advanceTimersByTime(60_000))
  expect(text()).toBe("You're offline. Showing data from 1 min ago.")
})

it('claims no age for data that never arrived', () => {
  feed = { ...feed, error: new OfflineError(), savedAt: 0 }
  render()
  expect(text()).toBe("You're offline.")
})

it('gives any other failure the screen’s own message, if it has one', () => {
  feed.error = new Error('Broken')
  render('Something went wrong.')
  expect(text()).toBe('Something went wrong.')
  act(() => tree.unmount())
  render()
  expect(tree.toJSON()).toBeNull()
})
