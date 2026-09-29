import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useReactiveToday } from './useReactiveToday'

function mountReactiveToday(refreshIntervalMs?: number): {
  today: () => string
  unmount: () => void
} {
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
    vi.setSystemTime(new Date('2026-07-25T15:59:00Z')) // 台北 07-25 23:59
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('初始值為當下台北曆日，計時器刷新後反映新日期', () => {
    const { today, unmount } = mountReactiveToday(60_000)
    expect(today()).toBe('2026-07-25')

    vi.setSystemTime(new Date('2026-07-25T16:00:30Z')) // 台北 07-26 00:00:30
    vi.advanceTimersByTime(60_000)
    expect(today()).toBe('2026-07-26')

    unmount()
  })

  it('卸載後清除計時器，不再刷新', () => {
    const { today, unmount } = mountReactiveToday(60_000)
    unmount()

    vi.setSystemTime(new Date('2026-07-25T16:00:30Z')) // 台北 07-26 00:00:30
    vi.advanceTimersByTime(120_000)
    expect(today()).toBe('2026-07-25')
  })

  it('L-066：以台北曆日為準，不受裝置時區影響（與後端 target_date 同語意）', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles')
    vi.setSystemTime(new Date('2026-09-01T02:00:00Z')) // 台北 09-01；洛杉磯 08-31
    const { today, unmount } = mountReactiveToday(60_000)

    expect(today()).toBe('2026-09-01')

    unmount()
    vi.unstubAllEnvs()
  })
})
