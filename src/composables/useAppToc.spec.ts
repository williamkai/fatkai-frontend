import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAppToc, type BaseTocItem, type UseAppTocReturn } from './useAppToc'

interface MountedAppToc {
  state: UseAppTocReturn
  wrapper: VueWrapper
}

function mountAppToc(toc: BaseTocItem[]): MountedAppToc {
  let captured: UseAppTocReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useAppToc(() => toc, { selector: '.vditor-reset h1, .vditor-reset h2' })
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('App TOC was not created')
  return { state: captured, wrapper }
}

describe('useAppToc', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    document.body.innerHTML = ''
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((callback: FrameRequestCallback): number => {
        callback(0)
        return 1
      }),
    )
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('建立階層 parentId／hasChildren 並支援單節點與全部收合', () => {
    const { state, wrapper } = mountAppToc([
      { level: 1, text: '章一' },
      { level: 2, text: '第一節' },
      { level: 3, text: '細節' },
      { level: 1, text: '章二' },
    ])

    expect(state.processedToc.value).toEqual([
      { id: 0, level: 1, text: '章一', hasChildren: true, parentId: null },
      { id: 1, level: 2, text: '第一節', hasChildren: true, parentId: 0 },
      { id: 2, level: 3, text: '細節', hasChildren: false, parentId: 1 },
      { id: 3, level: 1, text: '章二', hasChildren: false, parentId: null },
    ])

    state.toggleCollapse(0)
    expect(state.isVisible(2)).toBe(false)
    state.toggleCollapse(0)
    expect(state.isVisible(2)).toBe(true)

    state.toggleAllCollapse()
    expect(state.collapsedNodes.value).toEqual(new Set([0, 1]))
    expect(state.isAllExpanded.value).toBe(false)
    state.toggleAllCollapse()
    expect(state.collapsedNodes.value.size).toBe(0)
    wrapper.unmount()
  })

  it('scroll 依 offset 更新 active heading 並只展開目前路徑', async () => {
    document.body.innerHTML =
      '<div class="vditor-reset"><h1>章一</h1><h2>第一節</h2><h1>章二</h1></div>'
    const headings = document.querySelectorAll('h1, h2')
    const tops = [20, 100, 300]
    headings.forEach((heading, index) => {
      vi.spyOn(heading, 'getBoundingClientRect').mockReturnValue({
        bottom: 0,
        height: 0,
        left: 0,
        right: 0,
        top: tops[index]!,
        width: 0,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      })
    })
    const { state, wrapper } = mountAppToc([
      { level: 1, text: '章一' },
      { level: 2, text: '第一節' },
      { level: 1, text: '章二' },
    ])

    window.dispatchEvent(new Event('scroll'))
    await nextTick()

    expect(state.activeIndex.value).toBe(1)
    expect(state.collapsedNodes.value.has(0)).toBe(false)
    wrapper.unmount()
  })

  it('unmount 移除 scroll listener 並清除初始化 timer', () => {
    const removeSpy = vi.spyOn(window, 'removeEventListener')
    const { wrapper } = mountAppToc([])
    expect(vi.getTimerCount()).toBe(1)

    wrapper.unmount()

    expect(removeSpy).toHaveBeenCalledWith('scroll', expect.any(Function))
    expect(vi.getTimerCount()).toBe(0)
  })
})
