import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  isPwaStandaloneNow,
  useIsPwaStandalone,
  type UseIsPwaStandaloneReturn,
} from '@/core/device/useIsPwaStandalone'

interface MatchMediaController {
  listeners: Set<(e: MediaQueryListEvent) => void>
  mediaQueryList: MediaQueryList
  setMatches: (matches: boolean) => void
}

function installMatchMedia(initialMatches: boolean): MatchMediaController {
  let matches = initialMatches
  const listeners = new Set<(e: MediaQueryListEvent) => void>()
  const mediaQueryList = {
    get matches() {
      return matches
    },
    media: '(display-mode: standalone)',
    onchange: null,
    addEventListener: vi.fn((_type: string, listener: EventListenerOrEventListenerObject) => {
      if (typeof listener === 'function')
        listeners.add(listener as (e: MediaQueryListEvent) => void)
    }),
    removeEventListener: vi.fn((_type: string, listener: EventListenerOrEventListenerObject) => {
      if (typeof listener === 'function')
        listeners.delete(listener as (e: MediaQueryListEvent) => void)
    }),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => true),
  } as unknown as MediaQueryList
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => mediaQueryList),
  )
  return {
    listeners,
    mediaQueryList,
    setMatches: (nextMatches: boolean): void => {
      matches = nextMatches
      for (const listener of listeners) listener({ matches: nextMatches } as MediaQueryListEvent)
    },
  }
}

interface MountedIsPwaStandalone {
  state: UseIsPwaStandaloneReturn
  unmount: () => void
}

function mountIsPwaStandalone(): MountedIsPwaStandalone {
  let captured: UseIsPwaStandaloneReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useIsPwaStandalone()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useIsPwaStandalone did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useIsPwaStandalone', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('初始值反映 matchMedia(display-mode: standalone) 的當下結果', () => {
    installMatchMedia(true)
    const { state, unmount } = mountIsPwaStandalone()

    expect(state.isPwaStandalone.value).toBe(true)
    unmount()
  })

  it('監聽 change 事件並更新狀態（例如安裝/解除安裝 PWA 後 display-mode 改變）', () => {
    const media = installMatchMedia(false)
    const { state, unmount } = mountIsPwaStandalone()
    expect(state.isPwaStandalone.value).toBe(false)

    media.setMatches(true)
    expect(state.isPwaStandalone.value).toBe(true)

    media.setMatches(false)
    expect(state.isPwaStandalone.value).toBe(false)
    unmount()
  })

  it('unmount 後移除監聽', () => {
    const media = installMatchMedia(false)
    const { unmount } = mountIsPwaStandalone()
    expect(media.listeners.size).toBe(1)

    unmount()

    expect(media.listeners.size).toBe(0)
    expect(media.mediaQueryList.removeEventListener).toHaveBeenCalledTimes(1)
  })
})

describe('isPwaStandaloneNow', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('非 hook 版本：不需要元件情境，直接讀 matchMedia 當下結果', () => {
    installMatchMedia(true)
    expect(isPwaStandaloneNow()).toBe(true)

    installMatchMedia(false)
    expect(isPwaStandaloneNow()).toBe(false)
  })
})
