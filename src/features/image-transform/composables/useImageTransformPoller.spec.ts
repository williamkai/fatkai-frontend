import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { POLL_BACKOFF_AFTER_MS, POLL_BACKOFF_INTERVAL_MS, POLL_INTERVAL_MS } from '../constants'
import {
  useImageTransformPoller,
  type UseImageTransformPollerReturn,
} from './useImageTransformPoller'

function mountPoller(tick: () => Promise<boolean>): {
  state: UseImageTransformPollerReturn
  unmount: () => void
} {
  let captured: UseImageTransformPollerReturn | undefined
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useImageTransformPoller(tick)
        return () => null
      },
    }),
  )
  if (!captured) throw new Error('poller did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

function setHidden(hidden: boolean): void {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('useImageTransformPoller', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setHidden(false)
  })

  afterEach(() => {
    vi.useRealTimers()
    setHidden(false)
  })

  it('tick 回傳 false 就停止', async () => {
    const tick = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false)
    const { state, unmount } = mountPoller(tick)
    state.start()

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS)
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS)
    expect(tick).toHaveBeenCalledTimes(2)
    expect(state.isPolling.value).toBe(false)

    await vi.advanceTimersByTimeAsync(POLL_BACKOFF_INTERVAL_MS * 3)
    expect(tick).toHaveBeenCalledTimes(2)
    unmount()
  })

  it('超過 1 分鐘後退避到較長間隔', async () => {
    const tick = vi.fn().mockResolvedValue(true)
    const { state, unmount } = mountPoller(tick)
    state.start()

    await vi.advanceTimersByTimeAsync(POLL_BACKOFF_AFTER_MS + POLL_INTERVAL_MS)
    const callsBeforeBackoff = tick.mock.calls.length
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS)
    expect(tick.mock.calls.length).toBe(callsBeforeBackoff)
    await vi.advanceTimersByTimeAsync(POLL_BACKOFF_INTERVAL_MS)
    expect(tick.mock.calls.length).toBeGreaterThan(callsBeforeBackoff)
    unmount()
  })

  it('頁面隱藏時暫停，回到頁面立即補跑', async () => {
    const tick = vi.fn().mockResolvedValue(true)
    const { state, unmount } = mountPoller(tick)
    state.start()

    setHidden(true)
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 5)
    expect(tick).not.toHaveBeenCalled()

    setHidden(false)
    await flushPromises()
    expect(tick).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('元件卸載後不再輪詢', async () => {
    const tick = vi.fn().mockResolvedValue(true)
    const { state, unmount } = mountPoller(tick)
    state.start()
    unmount()

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 5)
    expect(tick).not.toHaveBeenCalled()
    expect(state.isPolling.value).toBe(false)
  })
})

describe('useImageTransformPoller runNow', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setHidden(false)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('立刻補跑一次並重新排程，不重設退避計時', async () => {
    const tick = vi.fn().mockResolvedValue(true)
    const { state, unmount } = mountPoller(tick)
    state.start()

    await vi.advanceTimersByTimeAsync(POLL_BACKOFF_AFTER_MS + 1)
    const calls = tick.mock.calls.length
    await state.runNow()
    expect(tick.mock.calls.length).toBe(calls + 1)

    // 已過退避時間點：下一次仍是長間隔
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS)
    expect(tick.mock.calls.length).toBe(calls + 1)
    await vi.advanceTimersByTimeAsync(POLL_BACKOFF_INTERVAL_MS)
    expect(tick.mock.calls.length).toBe(calls + 2)
    unmount()
  })

  it('未在輪詢時不做事', async () => {
    const tick = vi.fn().mockResolvedValue(true)
    const { state, unmount } = mountPoller(tick)
    await state.runNow()
    expect(tick).not.toHaveBeenCalled()
    unmount()
  })
})
