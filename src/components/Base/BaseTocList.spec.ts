import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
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
  it('摺疊按鈕具動態名稱並 emit toggle', async () => {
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

    const toggle = wrapper.get('button[aria-label="收合父標題"]')
    await toggle.trigger('click')

    expect(wrapper.emitted('toggle')?.[0]).toEqual([0])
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
})
