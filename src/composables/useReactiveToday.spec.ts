import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useReactiveToday } from './useReactiveToday'

function mountReactiveToday(
  refreshIntervalMs?: number,
): { today: () => string; unmount: () => void } {
  let captured: { today: { value: string } } | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useReactiveToday(refreshIntervalMs)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useReactiveToday did not initialize')
  const state = captured as { today: { value: string } }
  return {
    today: () => state.today.value,
    unmount: () => wrapper.unmount(),
  }
}

describe('useReactiveToday', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 6, 25, 23, 59, 0))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('初始值為當下本地日期，計時器刷新後反映新日期', () => {
    const { today, unmount } = mountReactiveToday(60_000)
    expect(today()).toBe('2026-07-25')

    vi.setSystemTime(new Date(2026, 6, 26, 0, 0, 30))
    vi.advanceTimersByTime(60_000)
    expect(today()).toBe('2026-07-26')

    unmount()
  })

  it('卸載後清除計時器，不再刷新', () => {
    const { today, unmount } = mountReactiveToday(60_000)
    unmount()

    vi.setSystemTime(new Date(2026, 6, 26, 0, 0, 30))
    vi.advanceTimersByTime(120_000)
    expect(today()).toBe('2026-07-25')
  })
})
