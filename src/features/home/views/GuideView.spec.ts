import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { TocNode } from '@/composables/useAppToc'
import GuideView from './GuideView.vue'

const mocks = vi.hoisted(() => ({
  goHome: vi.fn(),
  handleJump: vi.fn(),
  isVisible: vi.fn(() => true),
  scrollToBottom: vi.fn(),
  scrollToTop: vi.fn(),
  toggleAllCollapse: vi.fn(),
  toggleCollapse: vi.fn(),
  useGuidePageFlow: vi.fn(),
}))

const toc = computed<TocNode[]>(() => [
  {
    hash: '',
    hasChildren: true,
    id: 0,
    level: 1,
    parentId: null,
    path: '/guide',
    text: '新手上路與規範',
  },
])
const isMenuOpen = ref(false)
const collapsedNodes = ref<Set<number>>(new Set())
const activeIndex = ref(0)
const isAllExpanded = computed(() => collapsedNodes.value.size === 0)

vi.mock('../composables/useGuidePageFlow', () => ({
  useGuidePageFlow: mocks.useGuidePageFlow,
}))

const BaseTocListStub = defineComponent({
  name: 'BaseTocList',
  props: {
    activeIndex: { type: Number, required: true },
    isMobile: { type: Boolean, required: true },
    processedToc: { type: Array, required: true },
  },
  emits: ['jump', 'toggle'],
  setup() {
    return () => h('nav', { 'data-test': 'toc' })
  },
})

const RouterViewStub = defineComponent({
  name: 'RouterView',
  setup(_, { slots }) {
    const Article = defineComponent({
      setup() {
        return () => h('article', 'Guide article')
      },
    })
    return () => slots.default?.({ Component: Article })
  },
})

describe('GuideView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isMenuOpen.value = false
    collapsedNodes.value = new Set()
    mocks.useGuidePageFlow.mockReturnValue({
      activeIndex,
      collapsedNodes,
      goHome: mocks.goHome,
      handleJump: mocks.handleJump,
      isAllExpanded,
      isMenuOpen,
      isVisible: mocks.isVisible,
      processedToc: toc,
      route: { path: '/guide' },
      scrollToBottom: mocks.scrollToBottom,
      scrollToTop: mocks.scrollToTop,
      toggleAllCollapse: mocks.toggleAllCollapse,
      toggleCollapse: mocks.toggleCollapse,
    })
  })

  it('桌面與行動目錄共用同一份 TOC、jump 與 collapse consumer wiring', () => {
    const wrapper = mount(GuideView, {
      global: {
        stubs: {
          BaseTocList: BaseTocListStub,
          ElIcon: true,
          GuideHubPanel: true,
          RouterView: RouterViewStub,
          Transition: false,
        },
      },
    })
    const tocLists = wrapper.findAllComponents(BaseTocListStub)

    expect(tocLists).toHaveLength(2)
    expect(tocLists.map((tocList) => tocList.props('isMobile'))).toEqual([false, true])
    tocLists[0]!.vm.$emit('jump', toc.value[0])
    tocLists[1]!.vm.$emit('toggle', 0)
    expect(mocks.handleJump).toHaveBeenCalledWith(toc.value[0])
    expect(mocks.toggleCollapse).toHaveBeenCalledWith(0)
    expect(wrapper.text()).toContain('Guide article')
  })

  it('所有 icon controls 有用途名稱，FAB 正確維護 expanded/control 關聯', async () => {
    const wrapper = mount(GuideView, {
      global: {
        stubs: {
          BaseTocList: BaseTocListStub,
          ElIcon: true,
          GuideHubPanel: true,
          RouterView: RouterViewStub,
          Transition: false,
        },
      },
    })
    const topButtons = wrapper.findAll('button[aria-label="回到指南頂部"]')
    const fab = wrapper.get('button[aria-controls="guide-mobile-menu"]')

    expect(topButtons).toHaveLength(2)
    expect(
      wrapper.findAll('button').every((button) => button.attributes('type') === 'button'),
    ).toBe(true)
    expect(fab.attributes()).toMatchObject({
      'aria-expanded': 'false',
      'aria-label': '開啟指南目錄',
    })

    await topButtons[0]!.trigger('click')
    await fab.trigger('click')

    expect(mocks.scrollToTop).toHaveBeenCalledTimes(1)
    expect(fab.attributes()).toMatchObject({
      'aria-expanded': 'true',
      'aria-label': '關閉指南目錄',
    })
    expect(wrapper.get('#guide-mobile-menu').attributes('aria-label')).toBe('指南目錄')
  })
})
