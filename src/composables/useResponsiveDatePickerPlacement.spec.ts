import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  useResponsiveDatePickerPlacement,
  type UseResponsiveDatePickerPlacementReturn,
} from './useResponsiveDatePickerPlacement'

interface MatchMediaController {
  listeners: Set<(event: MediaQueryListEvent) => void>
  mediaQueryList: MediaQueryList
  setMatches: (matches: boolean) => void
}

function installMatchMedia(initialMatches: boolean): MatchMediaController {
  let matches = initialMatches
  const listeners = new Set<(event: MediaQueryListEvent) => void>()
  const mediaQueryList = {
    get matches() {
      return matches
    },
    media: '(max-width: 767px)',
    onchange: null,
    addEventListener: vi.fn((_type: string, listener: EventListenerOrEventListenerObject) => {
      if (typeof listener === 'function')
        listeners.add(listener as (event: MediaQueryListEvent) => void)
    }),
    removeEventListener: vi.fn((_type: string, listener: EventListenerOrEventListenerObject) => {
      if (typeof listener === 'function')
        listeners.delete(listener as (event: MediaQueryListEvent) => void)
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

interface MountedPlacement {
  state: UseResponsiveDatePickerPlacementReturn
  unmount: () => void
}

function mountPlacement(): MountedPlacement {
  let captured: UseResponsiveDatePickerPlacementReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useResponsiveDatePickerPlacement()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Responsive placement composable was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('useResponsiveDatePickerPlacement', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('桌面使用 bottom-start，手機使用 bottom', async () => {
    const media = installMatchMedia(false)
    const { state, unmount } = mountPlacement()

    expect(state.pickerPlacement.value).toBe('bottom-start')
    media.setMatches(true)
    await Promise.resolve()
    expect(state.pickerPlacement.value).toBe('bottom')
    unmount()
  })

  it('提供固定 offset 與 preventOverflow options', () => {
    installMatchMedia(false)
    const { state, unmount } = mountPlacement()

    expect(state.pickerPopperOptions).toEqual({
      modifiers: [
        { name: 'offset', options: { offset: [0, 8] } },
        { name: 'preventOverflow', options: { padding: 8 } },
      ],
    })
    unmount()
  })

  it('unmount 移除同一個 media query listener', () => {
    const media = installMatchMedia(false)
    const { unmount } = mountPlacement()
    expect(media.listeners.size).toBe(1)

    unmount()

    expect(media.listeners.size).toBe(0)
    expect(media.mediaQueryList.removeEventListener).toHaveBeenCalledTimes(1)
  })
})
