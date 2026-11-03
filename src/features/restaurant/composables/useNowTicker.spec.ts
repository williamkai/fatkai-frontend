import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useNowTicker, type UseNowTickerReturn } from './useNowTicker'

afterEach(() => vi.useRealTimers())
describe('useNowTicker', () => {
  it('每秒更新並在卸載時清除計時器（M12、M13）', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-04T02:00:00Z'))
    let ticker!: UseNowTickerReturn
    const wrapper = mount(
      defineComponent({
        setup() {
          ticker = useNowTicker()
          return () => h('div')
        },
      }),
    )
    await vi.advanceTimersByTimeAsync(1000)
    expect(ticker.now.value).toBe(Date.parse('2026-11-04T02:00:01Z'))
    wrapper.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
