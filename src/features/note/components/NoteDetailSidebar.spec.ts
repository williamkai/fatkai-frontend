import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TocNode } from '@/composables/useAppToc'
import NoteDetailSidebar from './NoteDetailSidebar.vue'

const toc: TocNode[] = [
  {
    id: 0,
    level: 1,
    text: '第一節',
    hasChildren: false,
    parentId: null,
  },
]

const BaseTocListStub = defineComponent({
  props: {
    processedToc: { type: Array, required: true },
    collapsedNodes: { type: Set, required: true },
    isVisible: { type: Function, required: true },
  },
  emits: ['jump', 'toggle'],
  template:
    '<button class="toc-jump" type="button" @click="$emit(\'jump\', processedToc[0])">jump</button>',
})

function mountSidebar(showEditActions = true): VueWrapper {
  return mount(NoteDetailSidebar, {
    props: {
      toc,
      showEditActions,
    },
    global: {
      stubs: {
        BaseTocList: BaseTocListStub,
        ElIcon: defineComponent({ template: '<span><slot /></span>' }),
        NoteFontSizeControl: true,
        Transition: false,
        IEpBack: true,
        IEpBottom: true,
        IEpClose: true,
        IEpDelete: true,
        IEpEdit: true,
        IEpExpand: true,
        IEpFold: true,
        IEpMenu: true,
        IEpReading: true,
        IEpTop: true,
      },
    },
  })
}

describe('NoteDetailSidebar', () => {
  const originalScrollHeight = Object.getOwnPropertyDescriptor(document.body, 'scrollHeight')
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('scrollTo', vi.fn())
    Object.defineProperty(document.body, 'scrollHeight', {
      configurable: true,
      value: 2400,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    if (originalScrollHeight)
      Object.defineProperty(document.body, 'scrollHeight', originalScrollHeight)
    else Reflect.deleteProperty(document.body, 'scrollHeight')
  })

  it('所有 icon actions 使用 button type 與可理解名稱', () => {
    const wrapper = mountSidebar()

    for (const label of [
      '回到頂部',
      '滾到底部',
      '全部收合',
      '回上一頁',
      '編輯筆記',
      '刪除筆記',
      '開啟筆記目錄',
    ]) {
      const button = wrapper.find(`button[aria-label="${label}"]`)
      expect(button.exists()).toBe(true)
      expect(button.attributes('type')).toBe('button')
    }
    wrapper.unmount()
  })

  it('頂部／底部 actions 使用平滑捲動', async () => {
    const wrapper = mountSidebar()

    await wrapper.find('button[aria-label="回到頂部"]').trigger('click')
    await wrapper.find('button[aria-label="滾到底部"]').trigger('click')

    expect(window.scrollTo).toHaveBeenNthCalledWith(1, {
      top: 0,
      behavior: 'smooth',
    })
    expect(window.scrollTo).toHaveBeenNthCalledWith(2, {
      top: 2400,
      behavior: 'smooth',
    })
    wrapper.unmount()
  })

  it('導覽與 TOC jump 向父層 emit，公開模式隱藏 edit／delete', async () => {
    const wrapper = mountSidebar(false)

    await wrapper.find('button[aria-label="回上一頁"]').trigger('click')
    await wrapper.findComponent(BaseTocListStub).get('.toc-jump').trigger('click')

    expect(wrapper.emitted('goback')).toHaveLength(1)
    expect(wrapper.emitted('jump')?.[0]).toEqual([toc[0]])
    expect(wrapper.find('button[aria-label="編輯筆記"]').exists()).toBe(false)
    expect(wrapper.find('button[aria-label="刪除筆記"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('手機目錄按鈕同步 aria-expanded 與動態名稱', async () => {
    const wrapper = mountSidebar()
    const menuButton = wrapper.get('button[aria-label="開啟筆記目錄"]')

    expect(menuButton.attributes('aria-expanded')).toBe('false')
    await menuButton.trigger('click')

    const closeButton = wrapper.get('button[aria-label="關閉筆記目錄"]')
    expect(closeButton.attributes('aria-expanded')).toBe('true')
    wrapper.unmount()
  })

  it('手機選章節跳轉後自動關閉目錄面板（仍向父層 emit jump）', async () => {
    const wrapper = mountSidebar()
    await wrapper.get('button[aria-label="開啟筆記目錄"]').trigger('click')
    expect(wrapper.find('button[aria-label="關閉筆記目錄"]').exists()).toBe(true)

    await wrapper.findComponent(BaseTocListStub).get('.toc-jump').trigger('click')

    expect(wrapper.emitted('jump')).toHaveLength(1)
    expect(wrapper.find('button[aria-label="開啟筆記目錄"]').exists()).toBe(true)
    expect(wrapper.find('button[aria-label="關閉筆記目錄"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('桌面與手機編輯／刪除各自送出事件，手機返回與章節跳轉送出正確資料', async () => {
    const wrapper = mountSidebar()
    for (const button of wrapper.findAll('button[aria-label="編輯筆記"]'))
      await button.trigger('click')
    for (const button of wrapper.findAll('button[aria-label="刪除筆記"]'))
      await button.trigger('click')
    expect(wrapper.emitted('edit')).toEqual([[], []])
    expect(wrapper.emitted('delete')).toEqual([[], []])
    await wrapper.get('button[aria-label="返回上一頁"]').trigger('click')
    expect(wrapper.emitted('goback')).toEqual([[]])
    await wrapper.get('button[aria-label="開啟筆記目錄"]').trigger('click')
    await wrapper.findAllComponents(BaseTocListStub)[1]!.get('.toc-jump').trigger('click')
    expect(wrapper.emitted('jump')).toEqual([[toc[0]]])
    expect(wrapper.get('button[aria-label="開啟筆記目錄"]').attributes('aria-expanded')).toBe(
      'false',
    )
    wrapper.unmount()
  })

  it('收合與展開同步到桌面及手機目錄，個別章節 toggle 也會更新可見狀態', async () => {
    const wrapper = mountSidebar()
    await wrapper.setProps({ toc: [toc[0]!, { level: 2, text: '子節' }] })
    const lists = wrapper.findAllComponents(BaseTocListStub)
    await wrapper.findAll('button[aria-label="全部收合"]')[1]!.trigger('click')
    for (const list of lists) {
      expect(list.props('collapsedNodes')).toEqual(new Set([0]))
      const isVisible = list.props('isVisible') as (id: number) => boolean
      expect(isVisible(1)).toBe(false)
    }
    expect(wrapper.findAll('button[aria-label="全部展開"]')).toHaveLength(2)
    await wrapper.findAll('button[aria-label="全部展開"]')[0]!.trigger('click')
    expect(lists[0]!.props('collapsedNodes')).toEqual(new Set())
    lists[0]!.vm.$emit('toggle', 0)
    await wrapper.vm.$nextTick()
    expect(lists[1]!.props('collapsedNodes')).toEqual(new Set([0]))
    lists[1]!.vm.$emit('toggle', 0)
    await wrapper.vm.$nextTick()
    expect(lists[0]!.props('collapsedNodes')).toEqual(new Set())
    await wrapper.setProps({ toc: [] })
    expect(wrapper.find('button[aria-label="全部收合"]').exists()).toBe(false)
    expect(wrapper.find('button[aria-label="全部展開"]').exists()).toBe(false)
    wrapper.unmount()
  })
})
