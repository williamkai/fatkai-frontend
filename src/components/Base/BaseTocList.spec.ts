import { mount } from '@vue/test-utils'
import { defineComponent, nextTick } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import type { TocNode } from '@/composables/useAppToc'
import BaseTocList from './BaseTocList.vue'

function createToc(): TocNode[] {
  return [
    {
      id: 0,
      level: 1,
      text: '父標題',
      hasChildren: true,
      parentId: null,
    },
    {
      id: 1,
      level: 2,
      text: '子標題',
      hasChildren: false,
      parentId: 0,
    },
  ]
}

describe('BaseTocList', () => {
  it('摺疊按鈕具含標題的名稱並 emit toggle', async () => {
    const wrapper = mount(BaseTocList, {
      props: {
        processedToc: createToc(),
        collapsedNodes: new Set<number>(),
        activeIndex: 0,
        isVisible: vi.fn(() => true),
      },
      global: {
        stubs: {
          ElIcon: defineComponent({ template: '<span><slot /></span>' }),
          IEpArrowDown: true,
        },
      },
    })

    const toggle = wrapper.get('button[aria-label="摺疊或展開父標題"]')
    await toggle.trigger('click')

    expect(wrapper.emitted('toggle')?.[0]).toEqual([0])
  })

  it('L-050：摺疊按鈕以 aria-expanded 表達狀態（名稱維持固定的「摺疊」動作）', async () => {
    const wrapper = mount(BaseTocList, {
      props: {
        processedToc: createToc(),
        collapsedNodes: new Set<number>([0]),
        activeIndex: 0,
        isVisible: vi.fn(() => true),
      },
      global: {
        stubs: {
          ElIcon: defineComponent({ template: '<span><slot /></span>' }),
          IEpArrowDown: true,
        },
      },
    })

    const toggle = wrapper.get('button[aria-expanded]')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    await wrapper.setProps({ collapsedNodes: new Set<number>() })
    expect(wrapper.get('button[aria-expanded]').attributes('aria-expanded')).toBe('true')
  })

  it('標題使用原生 button，可鍵盤聚焦並 emit 完整項目', async () => {
    const toc = createToc()
    const wrapper = mount(BaseTocList, {
      props: {
        processedToc: toc,
        collapsedNodes: new Set<number>(),
        activeIndex: 1,
        isVisible: () => true,
      },
      global: {
        stubs: {
          ElIcon: true,
          IEpArrowDown: true,
        },
      },
    })

    const headingButton = wrapper.findAll('button').find((button) => button.text() === '子標題')
    if (!headingButton) throw new Error('TOC heading button was not rendered')
    await headingButton.trigger('click')

    expect(headingButton.attributes('type')).toBe('button')
    expect(wrapper.emitted('jump')?.[0]).toEqual([toc[1]])
  })

  it('空 TOC 顯示明確空狀態', () => {
    const wrapper = mount(BaseTocList, {
      props: {
        processedToc: [],
        collapsedNodes: new Set<number>(),
        activeIndex: -1,
        isVisible: () => true,
      },
    })

    expect(wrapper.text()).toContain('尚無目錄結構')
  })

  it('目前章節變動時，把該項目捲到外層可捲動容器的中間', async () => {
    const container = document.createElement('div')
    container.style.overflowY = 'auto'
    Object.defineProperty(container, 'clientHeight', { value: 200 })
    const scrollTo = vi.fn()
    container.scrollTo = scrollTo as unknown as typeof container.scrollTo
    document.body.appendChild(container)

    const wrapper = mount(BaseTocList, {
      attachTo: container,
      props: {
        processedToc: createToc(),
        collapsedNodes: new Set<number>(),
        activeIndex: 0,
        isVisible: () => true,
      },
    })
    const activeItem = (): HTMLElement =>
      (wrapper.element as HTMLElement).querySelectorAll('li')[1] as HTMLElement
    Object.defineProperty(activeItem(), 'offsetTop', { value: 300 })

    await wrapper.setProps({ activeIndex: 1 })
    await nextTick()

    expect(scrollTo).toHaveBeenCalledWith({ top: 220, behavior: 'smooth' })
    wrapper.unmount()
    container.remove()
  })
})
