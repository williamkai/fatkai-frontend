import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useOnlineStatus, type UseOnlineStatusReturn } from '@/core/device/useOnlineStatus'

interface MountedOnlineStatus {
  state: UseOnlineStatusReturn
  unmount: () => void
}

function mountOnlineStatus(): MountedOnlineStatus {
  let captured: UseOnlineStatusReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useOnlineStatus()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useOnlineStatus did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useOnlineStatus', () => {
  let originalOnLine: boolean

  beforeEach(() => {
    originalOnLine = navigator.onLine
  })

  afterEach(() => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: originalOnLine })
  })

  it('初始值反映 navigator.onLine', () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
    const { state, unmount } = mountOnlineStatus()

    expect(state.isOnline.value).toBe(false)
    unmount()
  })

  it('監聽 window online/offline 事件並更新狀態', () => {
    const { state, unmount } = mountOnlineStatus()
    expect(state.isOnline.value).toBe(true)

    window.dispatchEvent(new Event('offline'))
    expect(state.isOnline.value).toBe(false)

    window.dispatchEvent(new Event('online'))
    expect(state.isOnline.value).toBe(true)
    unmount()
  })

  it('unmount 後移除監聽，事件不再更新狀態', () => {
    const removeSpy = vi.spyOn(window, 'removeEventListener')
    const { state, unmount } = mountOnlineStatus()

    unmount()

    expect(removeSpy).toHaveBeenCalledWith('online', expect.any(Function))
    expect(removeSpy).toHaveBeenCalledWith('offline', expect.any(Function))
    window.dispatchEvent(new Event('offline'))
    expect(state.isOnline.value).toBe(true)
    removeSpy.mockRestore()
  })
})
