import { expect, it } from 'vitest'
import { isAwaitingFirstSync } from './feedLoading'

const idle = { isSyncing: false, completedAt: 0, error: null }
const empty = { bankCount: 2, bankTransactionCount: 0 }

it('waits from the moment the accounts arrive, before the sync has begun', () => {
  expect(isAwaitingFirstSync({ ...empty, sync: idle })).toBe(true)
  expect(isAwaitingFirstSync({ ...empty, sync: { ...idle, isSyncing: true } })).toBe(true)
})

it('stops once the sync has finished, whether it found anything or failed', () => {
  expect(isAwaitingFirstSync({ ...empty, sync: { ...idle, completedAt: 1 } })).toBe(false)
  expect(isAwaitingFirstSync({ ...empty, sync: { ...idle, error: new Error('offline') } })).toBe(false)
})

it('never waits with transactions already on the phone, or with no bank to sync', () => {
  expect(isAwaitingFirstSync({ bankCount: 2, bankTransactionCount: 5, sync: { ...idle, isSyncing: true } })).toBe(false)
  expect(isAwaitingFirstSync({ bankCount: 0, bankTransactionCount: 0, sync: idle })).toBe(false)
})
