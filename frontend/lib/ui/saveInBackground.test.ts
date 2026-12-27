import { beforeEach, expect, it, vi } from 'vitest'

const alert = vi.fn()
vi.mock('react-native', () => ({ Alert: { alert } }))
vi.mock('@/lib/ui/haptics', () => ({ haptics: { error: vi.fn() } }))
vi.mock('@/lib/observability/log', () => ({ reportError: vi.fn() }))
const { saveInBackground } = await import('./saveInBackground')

beforeEach(() => alert.mockReset())

it('says nothing when everything saves', async () => {
  await saveInBackground("Couldn't save", [async () => {}])
  expect(alert).not.toHaveBeenCalled()
})

it('says why it failed, and retries only what failed', async () => {
  const saved = vi.fn(async () => {})
  const flaky = vi.fn(async () => {}).mockRejectedValueOnce(new Error('No connection'))
  await saveInBackground("Couldn't save", [saved, flaky])

  expect(alert).toHaveBeenCalledTimes(1)
  const [title, message, buttons] = alert.mock.calls[0]
  expect([title, message]).toEqual(["Couldn't save", 'No connection'])

  buttons.find((b: { text: string }) => b.text === 'Try Again').onPress()
  await vi.waitFor(() => expect(flaky).toHaveBeenCalledTimes(2))
  expect(saved).toHaveBeenCalledTimes(1)
  expect(alert).toHaveBeenCalledTimes(1)
})
