import { mount } from '@vue/test-utils'
import { defineComponent, h, type Ref } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useMediaQuery } from './useMediaQuery'

function mountMediaQuery(query: string): { matches: Ref<boolean>; unmount: () => void } {
  let captured: Ref<boolean> | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useMediaQuery(query)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('media query was not created')
  return { matches: captured, unmount: () => wrapper.unmount() }
}

describe('useMediaQuery', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('初始值同步讀取，change 事件更新，卸載後移除監聽', () => {
    let listener: ((event: MediaQueryListEvent) => void) | undefined
    const mediaQueryList = {
      matches: true,
      addEventListener: vi.fn((_type: string, handler: (event: MediaQueryListEvent) => void) => {
        listener = handler
      }),
      removeEventListener: vi.fn(),
    }
    const matchMedia = vi.fn(() => mediaQueryList)
    vi.stubGlobal('matchMedia', matchMedia)

    const { matches, unmount } = mountMediaQuery('(pointer: coarse)')

    expect(matchMedia).toHaveBeenCalledWith('(pointer: coarse)')
    expect(matches.value).toBe(true)
    listener?.({ matches: false } as MediaQueryListEvent)
    expect(matches.value).toBe(false)

    unmount()
    expect(mediaQueryList.removeEventListener).toHaveBeenCalledWith('change', listener)
  })

  it('不支援 matchMedia 的環境回傳 false', () => {
    vi.stubGlobal('matchMedia', undefined)

    const { matches } = mountMediaQuery('(max-width: 767px)')

    expect(matches.value).toBe(false)
  })
})
