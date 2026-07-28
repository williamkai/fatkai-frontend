import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { computed, defineComponent, h, nextTick, reactive, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { TocNode, UseAppTocReturn } from '@/composables/useAppToc'
import type { UseGuidePageFlowReturn } from './useGuidePageFlow'
import { useGuidePageFlow } from './useGuidePageFlow'

const mocks = vi.hoisted(() => ({
  push: vi.fn(() => Promise.resolve()),
  useAppToc: vi.fn(),
}))

const routeState = reactive({
  hash: '',
  path: '/guide',
})
const processedToc = computed<TocNode[]>(() => [
  {
    hash: '',
    id: 0,
    hasChildren: false,
    level: 1,
    parentId: null,
    path: '/guide',
    text: '新手上路與規範',
  },
])
const collapsedNodes = ref<Set<number>>(new Set())
const activeIndex = ref(3)
const toggleCollapse = vi.fn()
const toggleAllCollapse = vi.fn()
const isVisible = vi.fn(() => true)

vi.mock('vue-router', () => ({
  useRoute: () => routeState,
  useRouter: () => ({ push: mocks.push }),
}))

vi.mock('@/composables/useAppToc', () => ({
  useAppToc: mocks.useAppToc,
}))

function createTocState(): UseAppTocReturn {
  return {
    activeIndex,
    collapsedNodes,
    isAllExpanded: computed(() => collapsedNodes.value.size === 0),
    isVisible,
    processedToc,
    toggleAllCollapse,
    toggleCollapse,
  }
}

function mountFlow(): {
  state: UseGuidePageFlowReturn
  wrapper: VueWrapper
} {
  let state: UseGuidePageFlowReturn | null = null
  const Host = defineComponent({
    setup() {
      state = useGuidePageFlow()
      return () => h('div')
    },
  })
  const wrapper = mount(Host)
  if (!state) throw new Error('Guide page flow should initialize')
  return { state, wrapper }
}

describe('useGuidePageFlow', () => {
  const scrollTo = vi.fn()
  const scrollIntoView = vi.fn()
  const requestAnimationFrame = vi.fn((callback: FrameRequestCallback): number => {
    callback(0)
    return 1
  })

  beforeEach(() => {
    vi.clearAllMocks()
    routeState.path = '/guide'
    routeState.hash = ''
    activeIndex.value = 3
    collapsedNodes.value = new Set()
    mocks.useAppToc.mockReturnValue(createTocState())
    vi.stubGlobal('requestAnimationFrame', requestAnimationFrame)
    Object.defineProperty(window, 'scrollTo', {
      configurable: true,
      value: scrollTo,
    })
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    })
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  it('掛載時以解碼後的 id 安全定位 hash，並設定 TOC selector', async () => {
    const target = document.createElement('section')
    target.id = 'account profile'
    document.body.appendChild(target)
    routeState.hash = '#account%20profile'
    const replaceState = vi.spyOn(history, 'replaceState')
    const { wrapper } = mountFlow()

    await flushPromises()

    expect(mocks.useAppToc).toHaveBeenCalledWith(expect.any(Function), {
      offsetTop: 150,
      selector: 'main h1, main h2, main h3',
    })
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth' })
    expect(replaceState).toHaveBeenCalledWith(null, '', '#account%20profile')
    expect(scrollTo).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('非法 percent encoding 不拋錯，記錄警告後安全回到頂部', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    routeState.hash = '#%'
    const { wrapper } = mountFlow()

    await flushPromises()

    expect(warnSpy).toHaveBeenCalledWith('[guide] 無法解析頁面錨點', '#%', expect.any(URIError))
    expect(scrollTo).toHaveBeenCalledWith({
      behavior: 'instant',
      left: 0,
      top: 0,
    })
    wrapper.unmount()
    warnSpy.mockRestore()
  })

  it('跨篇、同篇 hash 與同篇頂端跳轉各使用正確 navigation owner', async () => {
    const target = document.createElement('section')
    target.id = 'rules'
    document.body.appendChild(target)
    const replaceState = vi.spyOn(history, 'replaceState')
    const { state, wrapper } = mountFlow()

    await state.handleJump({
      hash: '#diet-start',
      id: 1,
      hasChildren: false,
      level: 2,
      parentId: 0,
      path: '/guide/diet',
      text: '飲食',
    })
    await state.handleJump({
      hash: '#rules',
      id: 2,
      hasChildren: false,
      level: 2,
      parentId: 0,
      path: '/guide',
      text: '規範',
    })
    await state.handleJump({
      hash: '',
      id: 0,
      hasChildren: true,
      level: 1,
      parentId: null,
      path: '/guide',
      text: '首頁',
    })
    await state.handleJump({
      hash: '#ignored',
      id: 4,
      hasChildren: false,
      level: 2,
      parentId: 0,
      text: '缺少 path',
    })

    expect(mocks.push).toHaveBeenCalledWith({
      hash: '#diet-start',
      path: '/guide/diet',
    })
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth' })
    expect(replaceState).toHaveBeenCalledWith(null, '', '#rules')
    expect(scrollTo).toHaveBeenCalledWith({ behavior: 'smooth', top: 0 })
    wrapper.unmount()
  })

  it('換篇重設 active index、捲動並派發 scroll，且提供頁面快捷操作', async () => {
    const dispatchEvent = vi.spyOn(window, 'dispatchEvent')
    const { state, wrapper } = mountFlow()
    await flushPromises()
    vi.clearAllMocks()

    routeState.path = '/guide/file'
    await nextTick()
    await flushPromises()

    expect(activeIndex.value).toBe(-1)
    expect(scrollTo).toHaveBeenCalledWith({
      behavior: 'instant',
      left: 0,
      top: 0,
    })
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1)
    expect(dispatchEvent).toHaveBeenCalledWith(expect.objectContaining({ type: 'scroll' }))

    state.scrollToTop()
    state.scrollToBottom()
    state.goHome()
    expect(scrollTo).toHaveBeenCalledWith({ behavior: 'smooth', top: 0 })
    expect(scrollTo).toHaveBeenCalledWith({
      behavior: 'smooth',
      top: document.body.scrollHeight,
    })
    expect(mocks.push).toHaveBeenCalledWith('/')
    wrapper.unmount()
  })
})
