import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { useFeedLoadErrors, type FeedSource } from './useFeedLoadErrors'

function mount(initial: FeedSource[]) {
  let result: ReturnType<typeof useFeedLoadErrors>
  function Harness({ sources }: { sources: FeedSource[] }) {
    result = useFeedLoadErrors(sources)
    return null
  }
  let renderer: TestRenderer.ReactTestRenderer
  act(() => {
    renderer = TestRenderer.create(createElement(Harness, { sources: initial }))
  })
  return {
    current: () => result,
    update: (sources: FeedSource[]) => act(() => renderer.update(createElement(Harness, { sources }))),
  }
}

const loaded = (retry = vi.fn(async () => {})): FeedSource => ({ error: null, retry })
const failed = (retry = vi.fn(async () => {}), error = new Error('offline')): FeedSource => ({ error, retry })

describe('useFeedLoadErrors', () => {
  it('retries only the sources that failed', async () => {
    const good = loaded()
    const bad = failed()
    const hook = mount([good, bad])

    await hook.current().retryFailed()

    expect(bad.retry).toHaveBeenCalledTimes(1)
    expect(good.retry).not.toHaveBeenCalled()
  })

  it('retries a failure that was dismissed', async () => {
    const bad = failed()
    const hook = mount([bad])
    act(() => hook.current().dismiss())

    await hook.current().retryFailed()

    expect(bad.retry).toHaveBeenCalledTimes(1)
  })

  it('hides every current failure at once when dismissed', () => {
    const sources = [failed(), failed()]
    const hook = mount(sources)
    expect(hook.current().error).toBe(sources[0].error)

    act(() => hook.current().dismiss())

    expect(hook.current().error).toBeNull()
  })

  it('shows a new failure after an earlier one was dismissed', () => {
    const hook = mount([failed()])
    act(() => hook.current().dismiss())

    const again = failed()
    hook.update([again])

    expect(hook.current().error).toBe(again.error)
  })

  it('keeps retryFailed and dismiss stable across renders', () => {
    const hook = mount([failed()])
    const { retryFailed, dismiss } = hook.current()
    hook.update([loaded()])

    expect(hook.current().retryFailed).toBe(retryFailed)
    expect(hook.current().dismiss).toBe(dismiss)
  })
})
