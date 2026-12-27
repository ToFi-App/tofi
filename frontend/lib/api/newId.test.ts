import { afterEach, expect, it, vi } from 'vitest'
import { newId } from './newId'

afterEach(() => vi.unstubAllGlobals())

it('makes a different UUID each time', () => {
  expect(newId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  expect(newId()).not.toBe(newId())
})

it('uses the native one on a phone, where there is no crypto', () => {
  vi.stubGlobal('crypto', undefined)
  vi.stubGlobal('expo', { uuidv4: () => 'native' })
  expect(newId()).toBe('native')
})
