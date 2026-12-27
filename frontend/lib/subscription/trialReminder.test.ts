import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const notifications = { scheduleNotificationAsync: vi.fn(), cancelScheduledNotificationAsync: vi.fn() }
vi.mock('expo-notifications', () => ({ ...notifications, SchedulableTriggerInputTypes: { DATE: 'date' } }))
const ensureNotificationPermission = vi.fn()
vi.mock('@/lib/notifications/permission', () => ({ ensureNotificationPermission }))

const { cancelTrialReminder, syncTrialReminder } = await import('./trialReminder')

const trial = { period: 'trial' as const, active: true, willRenew: true, expiresAt: '2027-01-10T12:00:00Z', connectionsRemovedAt: null }

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-27T12:00:00Z') })
  vi.resetAllMocks()
  ensureNotificationPermission.mockResolvedValue(true)
})
afterEach(() => vi.useRealTimers())

describe('syncTrialReminder', () => {
  it('reminds two days before the first charge, with a day left to cancel', async () => {
    await syncTrialReminder(trial, { canPrompt: true })
    expect(ensureNotificationPermission).toHaveBeenCalledWith({ canPrompt: true })
    expect(notifications.scheduleNotificationAsync).toHaveBeenCalledWith({
      // The same id every time, so asking again replaces it.
      identifier: 'trial-ending',
      content: {
        title: 'Your free trial ends January 10',
        body: 'Your plan starts then. To avoid being charged, cancel by January 9.',
      },
      trigger: { type: 'date', date: new Date('2027-01-08T12:00:00Z') },
    })
  })

  it('schedules nothing without permission', async () => {
    ensureNotificationPermission.mockResolvedValue(false)
    await syncTrialReminder(trial, { canPrompt: false })
    expect(notifications.scheduleNotificationAsync).not.toHaveBeenCalled()
  })

  it.each([
    ['cancelled', { ...trial, willRenew: false }],
    ['already paid', { ...trial, period: 'paid' as const }],
    ['over', { ...trial, active: false }],
    ['no plan', null],
  ])('takes the reminder back once the trial is %s, without asking for permission', async (_, plan) => {
    await syncTrialReminder(plan, { canPrompt: true })
    expect(notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('trial-ending')
    expect(notifications.scheduleNotificationAsync).not.toHaveBeenCalled()
    expect(ensureNotificationPermission).not.toHaveBeenCalled()
  })

  it('leaves alone a reminder whose time has come', async () => {
    vi.setSystemTime(new Date('2027-01-09T12:00:00Z'))
    await syncTrialReminder(trial, { canPrompt: true })
    expect(notifications.scheduleNotificationAsync).not.toHaveBeenCalled()
    expect(ensureNotificationPermission).not.toHaveBeenCalled()
  })

  it('never throws: a missing reminder must not look like a failed purchase', async () => {
    notifications.scheduleNotificationAsync.mockRejectedValue(new Error('no'))
    await expect(syncTrialReminder(trial, { canPrompt: true })).resolves.toBeUndefined()
    notifications.cancelScheduledNotificationAsync.mockRejectedValue(new Error('no'))
    await expect(cancelTrialReminder()).resolves.toBeUndefined()
  })
})
