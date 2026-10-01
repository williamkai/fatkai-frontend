import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useDebouncedCallback, type UseDebouncedCallbackReturn } from './useDebouncedCallback'

function mountDebounced(callback: () => void, delayMs?: number): UseDebouncedCallbackReturn {
  let captured: UseDebouncedCallbackReturn | null = null
  mount(
    defineComponent({
      setup() {
        captured = useDebouncedCallback(callback, { delayMs })
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useDebouncedCallback was not created')
  return captured
}

describe('useDebouncedCallback', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('schedule 連續呼叫只在最後一次之後延遲執行一次', () => {
    vi.useFakeTimers()
    const callback = vi.fn()
    const { schedule } = mountDebounced(callback, 300)

    schedule()
    vi.advanceTimersByTime(200)
    schedule()
    vi.advanceTimersByTime(299)
    expect(callback).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)

    expect(callback).toHaveBeenCalledTimes(1)
  })

  it('flush 取消等待中的 schedule，並在同步回合結束時執行一次', async () => {
    vi.useFakeTimers()
    const callback = vi.fn()
    const { schedule, flush } = mountDebounced(callback, 300)

    schedule()
    flush()
    await vi.advanceTimersByTimeAsync(300)

    expect(callback).toHaveBeenCalledTimes(1)
  })

  it('L-005：同一個同步回合內多次 flush（例如清除手勢同時觸發兩個事件）只執行一次', async () => {
    const callback = vi.fn()
    const { flush } = mountDebounced(callback)

    flush()
    flush()
    flush()
    await nextTick()

    expect(callback).toHaveBeenCalledTimes(1)
  })

  it('不同回合的 flush 各自執行（兩個獨立的使用者操作不會被吞掉）', async () => {
    const callback = vi.fn()
    const { flush } = mountDebounced(callback)

    flush()
    await nextTick()
    flush()
    await nextTick()

    expect(callback).toHaveBeenCalledTimes(2)
  })

  it('cancel 只取消等待中的 schedule，不執行', () => {
    vi.useFakeTimers()
    const callback = vi.fn()
    const { schedule, cancel } = mountDebounced(callback, 300)

    schedule()
    cancel()
    vi.advanceTimersByTime(1000)

    expect(callback).not.toHaveBeenCalled()
  })
})
